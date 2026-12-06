import { readGedcomVn, validateGedcom, type GedcomVnTree, type ReadIssue } from "gedcom-vn";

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
    existing: {
      persons: tree.persons.filter((p) => pk.has(p.uid)).length,
      families: tree.families.filter((f) => fk.has(f.uid)).length,
      branches: tree.branches.filter((b) => bIds.has(b.uid) || bNames.has(b.name.toLowerCase())).length,
    },
  };
}

/** Mô hình GEDCOM-VN → payload JSON cho RPC `import_gedcom_vn`. */
export function treeToPayload(tree: GedcomVnTree): Json {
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
      gender: p.sex === "F" ? "F" : "M",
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
    union_type: f.union ?? "marriage",
    notes: f.notes ?? null,
  }));
  const branches = tree.branches.map((b) => ({
    uid: b.uid,
    name: b.name,
    ancestral_house: b.house ?? null,
    notes: b.notes ?? null,
    head_uid: b.headUid ?? null,
  }));
  return { persons, families, branches } as unknown as Json;
}

export interface ImportResult {
  persons_created: number;
  persons_skipped: number;
  families_created: number;
  families_skipped: number;
  branches_created: number;
  branches_matched: number;
}

export async function importGedcomVn(clanId: string, tree: GedcomVnTree): Promise<ImportResult> {
  const { data, error } = await supabase.rpc("import_gedcom_vn", {
    target_clan: clanId,
    payload: treeToPayload(tree),
  });
  if (error) throw new Error(error.message);
  return data as unknown as ImportResult;
}
