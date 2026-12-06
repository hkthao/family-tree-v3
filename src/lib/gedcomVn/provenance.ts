/**
 * Nguồn gốc dữ liệu cho GEDCOM-VN: nguồn tư liệu, trích dẫn, chức tước, trị vì (dòng họ lịch sử).
 * Phần thuần (applyProvenance) tách khỏi phần đọc DB để test không cần DB.
 *
 * Ánh xạ trích dẫn (person_citations.field → vị trí trong cây):
 *   birth / death      → birth / death .citations
 *   title:N            → titles[sort=N].citations
 *   reign:N            → sự kiện EVEN "Trị vì" thứ N
 *   union (family_id)  → family.citations (và marriage)
 *   còn lại (bio, parents, existence, full_name, lifespan, nickname, posthumous_name, burial_place…) → person.citations
 * Chuẩn chưa có chỗ nói trích dẫn này chứng cho trường nào của người, nên tên trường (`field`) và giá trị (`value`) không ra tệp.
 */
import type { Citation, Fact, GedcomVnTree, PersonFactTag, Source, Title } from "gedcom-vn";
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { supabase as defaultClient } from "@/lib/supabase";
import type { ClanBookData } from "@/lib/queries/clan-book";

import { uidOf } from "./toTree";

type Client = SupabaseClient<Database>;
const MAX_ROWS = 9999;

export interface SourceRow {
  id: string;
  code: string;
  title: string;
  author: string | null;
  edition: string | null;
  translator: string | null;
  published_year: number | null;
  tier: string;
  url: string | null;
  notes: string | null;
}
export interface TitleRow {
  person_id: string;
  title: string;
  from_year: number | null;
  to_year: number | null;
  sort: number;
}
export interface ReignRow {
  person_id: string;
  dynasty: string;
  role: string;
  ordinal: number | null;
  temple_name: string | null;
  era_names: unknown;
  reign_start_year: number | null;
  reign_end_year: number | null;
  notes: string | null;
  sort: number;
}
export interface CitationRow {
  person_id: string | null;
  family_id: string | null;
  field: string;
  source_id: string;
  locator: string;
  quote: string;
  confidence: string;
}
export interface FactRow {
  person_id: string;
  tag: string;
  fact_type: string | null;
  value: string | null;
  place: string | null;
  from_year: number | null;
  to_year: number | null;
  lunar_year?: number | null;
  lunar_month?: number | null;
  lunar_day?: number | null;
  lunar_is_leap?: boolean | null;
  note: string | null;
  sort: number;
}
export interface Provenance {
  sources: SourceRow[];
  titles: TitleRow[];
  reigns: ReignRow[];
  citations: CitationRow[];
  /** Nghề nghiệp, nơi ở, học vấn, tôn giáo… (person_facts). Không có thì bỏ trống. */
  facts?: FactRow[];
}

export const EMPTY_PROVENANCE: Provenance = { sources: [], titles: [], reigns: [], citations: [], facts: [] };

const ROLE_VI: Record<string, string> = {
  emperor: "Hoàng đế",
  retired_emperor: "Thái thượng hoàng",
  lord: "Chúa",
  regent: "Nhiếp chính",
};

export async function fetchProvenance(clanId: string, client: Client = defaultClient): Promise<Provenance> {
  const [tq, rq, cq, fq] = await Promise.all([
    client.from("person_titles").select("person_id, title, from_year, to_year, sort").eq("clan_id", clanId).order("sort").range(0, MAX_ROWS),
    client
      .from("person_reigns")
      .select("person_id, dynasty, role, ordinal, temple_name, era_names, reign_start_year, reign_end_year, notes, sort")
      .eq("clan_id", clanId).order("sort").range(0, MAX_ROWS),
    client
      .from("person_citations")
      .select("person_id, family_id, field, source_id, locator, quote, confidence")
      .eq("clan_id", clanId).range(0, MAX_ROWS),
    // person_facts chưa nằm trong database.types.ts nên đi qua client không gắn kiểu.
    (client as unknown as SupabaseClient)
      .from("person_facts")
      .select("person_id, tag, fact_type, value, place, from_year, to_year, lunar_year, lunar_month, lunar_day, lunar_is_leap, note, sort")
      .eq("clan_id", clanId).order("sort").range(0, MAX_ROWS),
  ]);
  for (const r of [tq, rq, cq, fq]) if (r.error) throw new Error(r.error.message);
  const citations = (cq.data ?? []) as CitationRow[];
  const ids = [...new Set(citations.map((c) => c.source_id))];
  let sources: SourceRow[] = [];
  if (ids.length) {
    const sq = await client
      .from("historical_sources")
      .select("id, code, title, author, edition, translator, published_year, tier, url, notes")
      .in("id", ids);
    if (sq.error) throw new Error(sq.error.message);
    sources = (sq.data ?? []) as SourceRow[];
  }
  return { sources, titles: (tq.data ?? []) as TitleRow[], reigns: (rq.data ?? []) as ReignRow[], citations, facts: (fq.data ?? []) as FactRow[] };
}

/** Khoảng năm → giá trị ngày GEDCOM: một năm, hoặc `FROM a TO b` / `FROM a` / `TO b` giữ nguyên văn. */
export function yearsToDate(from: number | null, to: number | null) {
  if (from && to) return from === to ? { year: from } : { raw: `FROM ${from} TO ${to}` };
  if (from) return { raw: `FROM ${from}` };
  if (to) return { raw: `TO ${to}` };
  return undefined;
}

export function sourceToVn(s: SourceRow): Source {
  const publication = [s.edition, s.translator ? `dịch: ${s.translator}` : null, s.published_year ? String(s.published_year) : null]
    .filter(Boolean)
    .join("; ");
  const notes = [`Hạng nguồn: ${s.tier}`, s.url, s.notes].filter(Boolean).join("\n");
  return {
    uid: s.id,
    title: s.title,
    abbreviation: s.code,
    ...(s.author ? { author: s.author } : {}),
    ...(publication ? { publication } : {}),
    notes,
  };
}

const CONF = new Set(["confirmed", "single_source", "disputed", "legendary"]);
function citationToVn(c: CitationRow): Citation {
  return {
    sourceUid: c.source_id,
    ...(c.locator ? { page: c.locator } : {}),
    ...(c.quote ? { text: c.quote } : {}),
    ...(CONF.has(c.confidence) ? { confidence: c.confidence as Citation["confidence"] } : {}),
  };
}

/**
 * Ghép dữ liệu nguồn gốc vào cây đã dựng (clanBookToTree). Không sửa đầu vào.
 * `book` dùng để đổi person_id / family_id trong DB sang UID của tệp.
 */
export function applyProvenance(tree: GedcomVnTree, book: ClanBookData, prov: Provenance): GedcomVnTree {
  const out = structuredClone(tree);
  const pUid = new Map(book.persons.map((p) => [p.id, uidOf(p)]));
  const fUid = new Map(book.families.map((f) => [f.id, uidOf(f)]));
  const byUid = new Map(out.persons.map((p) => [p.uid, p]));
  const famByUid = new Map(out.families.map((f) => [f.uid, f]));

  const cited = new Set<string>();
  const cit = (c: CitationRow): Citation => {
    cited.add(c.source_id);
    return citationToVn(c);
  };
  const push = <T extends { citations?: Citation[] }>(target: T, c: Citation) => {
    (target.citations ??= []).push(c);
  };

  // Chức tước: giữ thứ tự `sort` để ghép trích dẫn `title:N`.
  const titleBySort = new Map<string, Title>(); // `${personUid}|${sort}`
  for (const t of [...prov.titles].sort((a, b) => a.sort - b.sort)) {
    const uid = pUid.get(t.person_id);
    const person = uid ? byUid.get(uid) : undefined;
    if (!person) continue;
    const date = yearsToDate(t.from_year, t.to_year);
    const title: Title = { text: t.title, ...(date ? { date } : {}) };
    (person.titles ??= []).push(title);
    titleBySort.set(`${uid}|${t.sort}`, title);
  }

  // Trị vì → sự kiện EVEN, giữ `sort` để ghép trích dẫn `reign:N`.
  const reignBySort = new Map<string, Fact<PersonFactTag>>();
  for (const r of [...prov.reigns].sort((a, b) => a.sort - b.sort)) {
    const uid = pUid.get(r.person_id);
    const person = uid ? byUid.get(uid) : undefined;
    if (!person) continue;
    const eras = Array.isArray(r.era_names) ? (r.era_names as unknown[]).filter((x): x is string => typeof x === "string") : [];
    const notes = [ROLE_VI[r.role] ? `Vai trò: ${ROLE_VI[r.role]}` : null, eras.length ? `Niên hiệu: ${eras.join(", ")}` : null, r.notes]
      .filter(Boolean)
      .join("\n");
    const date = yearsToDate(r.reign_start_year, r.reign_end_year);
    const fact: Fact<PersonFactTag> = {
      tag: "EVEN",
      type: "Trị vì",
      value: [r.dynasty, r.temple_name].filter(Boolean).join(", "),
      ...(date ? { date } : {}),
      ...(notes ? { notes } : {}),
    };
    (person.facts ??= []).push(fact);
    reignBySort.set(`${uid}|${r.sort}`, fact);
  }

  // Nghề nghiệp, nơi ở, học vấn, tôn giáo… (person_facts) → sự kiện/thuộc tính khác.
  for (const f of [...(prov.facts ?? [])].sort((a, b) => a.sort - b.sort)) {
    const uid = pUid.get(f.person_id);
    const person = uid ? byUid.get(uid) : undefined;
    if (!person) continue;
    const date = yearsToDate(f.from_year, f.to_year);
    const lunar = {
      ...(f.lunar_year ? { year: f.lunar_year } : {}),
      ...(f.lunar_month ? { month: f.lunar_month, ...(f.lunar_is_leap ? { leap: true } : {}), ...(f.lunar_day ? { day: f.lunar_day } : {}) } : {}),
    };
    (person.facts ??= []).push({
      tag: f.tag as PersonFactTag,
      ...(f.fact_type ? { type: f.fact_type } : {}),
      ...(f.value ? { value: f.value } : {}),
      ...(f.place ? { place: f.place } : {}),
      ...(date ? { date } : {}),
      ...(Object.keys(lunar).length ? { lunar } : {}),
      ...(f.note ? { notes: f.note } : {}),
    });
  }

  for (const c of prov.citations) {
    if (c.family_id) {
      const fam = famByUid.get(fUid.get(c.family_id) ?? "");
      if (!fam) continue;
      push(fam, cit(c));
      continue;
    }
    const uid = c.person_id ? pUid.get(c.person_id) : undefined;
    const person = uid ? byUid.get(uid) : undefined;
    if (!person) continue; // trích dẫn của mộ phần / di sản / sự kiện: lớp 2 chưa mang trích dẫn
    const tm = /^title:(\d+)$/.exec(c.field);
    const rm = /^reign:(\d+)$/.exec(c.field);
    if (c.field === "birth") push((person.birth ??= {}), cit(c));
    else if (c.field === "death") push((person.death ??= {}), cit(c));
    else if (tm && titleBySort.has(`${uid}|${tm[1]}`)) push(titleBySort.get(`${uid}|${tm[1]}`)!, cit(c));
    else if (rm && reignBySort.has(`${uid}|${rm[1]}`)) push(reignBySort.get(`${uid}|${rm[1]}`)!, cit(c));
    else push(person, cit(c));
  }

  const used = prov.sources.filter((s) => cited.has(s.id)).map(sourceToVn);
  if (used.length) out.sources = used;
  return out;
}
