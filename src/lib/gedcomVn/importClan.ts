import { readGedcomVn, validateGedcom, type Citation, type GedcomVnTree, type ReadIssue } from "gedcom-vn";

import { FACT_TAGS } from "@/lib/queries/personFacts";
import { supabase } from "@/lib/supabase";

import { toStored } from "./calendar";
import type { Json } from "@/lib/database.types";

/**
 * Ngày trong tệp → cột DB. Ngày đủ năm-tháng-ngày được quy về quy ước lưu của app
 * (trước 15/10/1582 là chữ số Julian, sau đó Gregorian — xem calendar.ts), nên tệp ghi Gregorian
 * hay Julian đều vào đúng ngày.
 */
function dateCols(
  prefix: "birth" | "death",
  d: { year?: number; month?: number; day?: number; calendar?: "gregorian" | "julian"; qualifier?: string } | undefined,
) {
  const st = d ? toStored(d) : null;
  if (!st) return {};
  const m = st.month ? String(st.month).padStart(2, "0") : "01";
  const dd = st.month && st.day ? String(st.day).padStart(2, "0") : "01";
  const precision = st.month && st.day ? "day" : st.month ? "month" : "year";
  const q = d!.qualifier === "ABT" ? "circa" : d!.qualifier === "BEF" ? "before" : d!.qualifier === "AFT" ? "after" : null;
  return {
    [`${prefix}_date`]: `${String(st.year).padStart(4, "0")}-${m}-${dd}`,
    [`${prefix}_date_precision`]: precision,
    [`${prefix}_date_qualifier`]: q,
  };
}

export interface ImportPreview {
  tree: GedcomVnTree;
  /** Lỗi cấu trúc làm tệp không nhập được. */
  errors: string[];
  /** Cảnh báo (UID mới được sinh, tag chưa hỗ trợ…). */
  warnings: ReadIssue[];
  counts: { persons: number; families: number; branches: number };
  /** Số bản ghi đã có trong dòng họ (sẽ được bỏ qua, không ghi đè). */
  existing: { persons: number; families: number; branches: number };
  /** Chức tước và trích dẫn trong tệp (chỉ nhập cho người/gia đình mới), và mục app chưa có nơi lưu. */
  provenance: { titles: number; citations: number; facts: number; unsupportedFacts: number };
}

export function parseVnFile(text: string): Pick<ImportPreview, "tree" | "errors" | "warnings"> {
  const v = validateGedcom(text);
  const errors = v.issues.filter((i) => i.severity === "error" && i.code !== "missing-uid" && i.code !== "bad-uid")
    .map((i) => `Dòng ${i.line ?? "?"}: ${i.message}`);
  const r = readGedcomVn(text);
  return { tree: r.tree, errors, warnings: r.issues };
}

/** Đếm bản ghi trong tệp đã có sẵn trong dòng họ (cùng luật khớp với hàm SQL import_gedcom_vn). */
export async function previewImport(clanId: string, text: string): Promise<ImportPreview> {
  return withExisting(clanId, parseVnFile(text));
}

export async function withExisting(
  clanId: string,
  parsed: Pick<ImportPreview, "tree" | "errors" | "warnings">,
): Promise<ImportPreview> {
  const [pq, fq, bq] = await Promise.all([
    supabase.from("persons").select("id, external_key").eq("clan_id", clanId).is("deleted_at", null).range(0, 9999),
    supabase.from("families").select("id, external_key").eq("clan_id", clanId).is("deleted_at", null).range(0, 9999),
    supabase.from("branches").select("id, name").eq("clan_id", clanId).is("deleted_at", null).range(0, 9999),
  ]);
  if (pq.error) throw new Error(pq.error.message);
  if (fq.error) throw new Error(fq.error.message);
  if (bq.error) throw new Error(bq.error.message);
  const keys = (rows: { id: string; external_key: string | null }[]) =>
    new Set(rows.flatMap((r) => (r.external_key ? [r.id, r.external_key] : [r.id])));
  const pk = keys(pq.data ?? []);
  const fk = keys(fq.data ?? []);
  const bNames = new Set((bq.data ?? []).map((b) => b.name.toLowerCase()));
  const bIds = new Set((bq.data ?? []).map((b) => b.id));
  const { tree } = parsed;
  return {
    ...parsed,
    counts: { persons: tree.persons.length, families: tree.families.length, branches: tree.branches.length },
    provenance: provenanceCounts(tree),
    existing: {
      persons: tree.persons.filter((p) => pk.has(p.uid)).length,
      families: tree.families.filter((f) => fk.has(f.uid)).length,
      branches: tree.branches.filter((b) => bIds.has(b.uid) || bNames.has(b.name.toLowerCase())).length,
    },
  };
}

/** Chức tước trong tệp → khoảng năm của app (`FROM a TO b`, `FROM a`, `TO b`, hoặc một năm). */
export function dateToYears(d: { year?: number; raw?: string } | undefined): { from: number | null; to: number | null } {
  if (!d) return { from: null, to: null };
  if (d.year) return { from: d.year, to: d.year };
  const m = /^\s*(?:FROM\s+(?:\S+\s+)*?(\d{1,4}))?\s*(?:TO\s+(?:\S+\s+)*?(\d{1,4}))?\s*$/i.exec(d.raw ?? "");
  return { from: m?.[1] ? Number(m[1]) : null, to: m?.[2] ? Number(m[2]) : null };
}

/**
 * Trích dẫn trong tệp → dòng person_citations. `field` là trường của app mà trích dẫn gắn vào:
 * sinh/mất/an táng/chức tước/hôn nhân theo vị trí; trích dẫn cấp người không nói trường nào nên dùng "existence"
 * (người này có thật). Ngược lại của provenance.ts.
 */
export function treeToProvenancePayload(tree: GedcomVnTree) {
  const srcByUid = new Map((tree.sources ?? []).map((x) => [x.uid, x]));
  const titles: unknown[] = [];
  const citations: unknown[] = [];
  const facts: unknown[] = [];
  const stored = new Set<string>(FACT_TAGS);
  const addCit = (owner: { person_uid?: string; family_uid?: string }, field: string, cs: Citation[] | undefined) => {
    for (const c of cs ?? []) {
      const src = srcByUid.get(c.sourceUid);
      if (!src) continue;
      citations.push({
        ...owner,
        field,
        source: { uid: src.uid, code: src.abbreviation ?? "", title: src.title },
        locator: c.page ?? "",
        quote: c.text ?? "",
        confidence: c.confidence ?? "single_source",
      });
    }
  };
  for (const p of tree.persons) {
    const o = { person_uid: p.uid };
    (p.titles ?? []).forEach((t, i) => {
      const { from, to } = dateToYears(t.date);
      titles.push({ person_uid: p.uid, title: t.text, from_year: from, to_year: to, sort: i });
      addCit(o, `title:${i}`, t.citations);
    });
    (p.facts ?? []).forEach((f, i) => {
      if (!stored.has(f.tag)) return;
      const { from, to } = dateToYears(f.date);
      facts.push({
        person_uid: p.uid, tag: f.tag, fact_type: f.type ?? null, value: f.value ?? null, place: f.place ?? null,
        from_year: from, to_year: to,
        lunar_year: f.lunar?.year ?? null, lunar_month: f.lunar?.month ?? null, lunar_day: f.lunar?.day ?? null,
        lunar_is_leap: !!f.lunar?.leap, note: f.notes ?? null, sort: i,
      });
    });
    addCit(o, "birth", p.birth?.citations);
    addCit(o, "death", p.death?.citations);
    addCit(o, "burial_place", p.burial?.citations);
    addCit(o, "existence", p.citations);
  }
  for (const f of tree.families) {
    const o = { family_uid: f.uid };
    addCit(o, "union", f.citations);
    addCit(o, "union", f.marriage?.citations);
  }
  return { titles, citations, facts };
}

function provenanceCounts(tree: GedcomVnTree) {
  const { titles, citations, facts } = treeToProvenancePayload(tree);
  return { titles: titles.length, citations: citations.length, facts: facts.length, unsupportedFacts: countUnsupported(tree).facts };
}

/** Số mục trong tệp mà app chưa có nơi lưu: sự kiện của gia đình (ly hôn, đính hôn…) và `IDNO` (số định danh, cố ý không lưu). */
export function countUnsupported(tree: GedcomVnTree): { facts: number } {
  const stored = new Set<string>(FACT_TAGS);
  return {
    facts:
      tree.persons.reduce((n, p) => n + (p.facts ?? []).filter((f) => !stored.has(f.tag)).length, 0) +
      tree.families.reduce((n, f) => n + (f.facts?.length ?? 0), 0),
  };
}

/** Mô hình GEDCOM-VN → payload JSON cho RPC `import_gedcom_vn`. */
export type ImportMode = "skip" | "fill" | "update";

export function treeToPayload(tree: GedcomVnTree, mode: ImportMode = "skip"): Json {
  const birthFam = new Map<string, string>();
  const adoptFam = new Map<string, string>();
  for (const f of tree.families) {
    for (const c of f.children) {
      if (c.pedigree === "adopted") adoptFam.set(c.personUid, f.uid);
      else if (!birthFam.has(c.personUid)) birthFam.set(c.personUid, f.uid);
    }
  }
  const persons = tree.persons.map((p) => {
    const name = [p.name.surname, p.name.given].filter(Boolean).join(" ");
    return {
      uid: p.uid,
      full_name: name,
      // null khi tệp không nói: người mới mặc định nam (SQL), người đã có giữ nguyên giới tính.
      gender: p.sex === "F" ? "F" : p.sex === "M" ? "M" : null,
      is_living: !p.death,
      is_root: !!p.isRoot,
      ...dateCols("birth", p.birth?.date),
      ...dateCols("death", p.death?.date),
      birth_place: p.birth?.place ?? null,
      burial_place: p.burial?.place ?? null,
      courtesy_name: p.courtesyName ?? null,
      nickname: p.nickname ?? null,
      posthumous_name: p.posthumousName ?? null,
      bio: p.notes ?? null,
      birth_lunar_year: p.birth?.lunar?.year ?? null,
      birth_lunar_month: p.birth?.lunar?.month ?? null,
      birth_lunar_day: p.birth?.lunar?.day ?? null,
      birth_lunar_is_leap: !!p.birth?.lunar?.leap,
      death_lunar_year: p.death?.lunar?.year ?? null,
      death_lunar_month: p.death?.lunar?.month ?? null,
      death_lunar_day: p.death?.lunar?.day ?? null,
      death_lunar_is_leap: !!p.death?.lunar?.leap,
      death_anniv_lunar_month: p.anniversary?.month ?? null,
      death_anniv_lunar_day: p.anniversary?.day ?? null,
      death_anniv_lunar_is_leap: !!p.anniversary?.leap,
      birth_order: p.birthOrder ?? null,
      branch_uid: p.branchUid ?? null,
      birth_family_uid: birthFam.get(p.uid) ?? null,
      adoptive_family_uid: adoptFam.get(p.uid) ?? null,
    };
  });
  const families = tree.families.map((f) => ({
    uid: f.uid,
    husband_uid: f.husbandUid ?? null,
    wife_uid: f.wifeUid ?? null,
    spouse_order: f.spouseOrder ?? null,
    union_type: f.union ?? null,
    notes: f.notes ?? null,
  }));
  const branches = tree.branches.map((b) => ({
    uid: b.uid,
    name: b.name,
    ancestral_house: b.house ?? null,
    notes: b.notes ?? null,
    head_uid: b.headUid ?? null,
  }));
  return { mode, persons, families, branches, ...treeToProvenancePayload(tree) } as unknown as Json;
}

export interface ImportResult {
  mode: ImportMode;
  persons_updated: number;
  families_updated: number;
  branches_updated: number;
  persons_created: number;
  persons_skipped: number;
  families_created: number;
  families_skipped: number;
  branches_created: number;
  branches_matched: number;
  titles_created: number;
  facts_created: number;
  citations_created: number;
  /** Trích dẫn bị bỏ vì nguồn chưa có trong bảng nguồn của app (người dùng thường không tạo được nguồn). */
  citations_unmatched_source: number;
  unmatched_sources: string[];
}

export async function importGedcomVn(clanId: string, tree: GedcomVnTree, mode: ImportMode = "skip"): Promise<ImportResult> {
  const { data, error } = await supabase.rpc("import_gedcom_vn", {
    target_clan: clanId,
    payload: treeToPayload(tree, mode),
  });
  if (error) throw new Error(error.message);
  return data as unknown as ImportResult;
}
