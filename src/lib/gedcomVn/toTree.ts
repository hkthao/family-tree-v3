/**
 * Chuyển dữ liệu gia phả của app sang mô hình GEDCOM-VN (SDK `gedcom-vn`).
 * Hàm thuần, không đụng DB. UID của người / gia đình / chi chính là `id` (uuid) trong DB,
 * nên xuất nhiều lần luôn ra cùng UID và nhập lại nhận ra được bản ghi cũ.
 * Ánh xạ cột ↔ tag: docs/gedcom-vn-mapping.md.
 */
import type {
  Branch,
  DateValue,
  EventData,
  Family,
  GedcomVnTree,
  Lunar,
  Person,
} from "gedcom-vn";

import { bioToPlainText } from "@/lib/bio";
import type { ClanBookData } from "@/lib/queries/clan-book";
import type { ClanDetail } from "@/lib/queries/clan-detail";

type PersonRow = ClanBookData["persons"][number];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * UID trong tệp: nếu bản ghi từng được nhập từ tệp GEDCOM-VN thì giữ UID gốc (external_key),
 * để danh tính không đổi khi chuyển qua lại giữa các app; còn lại dùng id. external_key không phải
 * UUID (dòng họ lịch sử nhập bằng script) thì bỏ qua vì chuẩn bắt buộc UUID.
 */
export function uidOf(row: { id: string; external_key?: string | null }): string {
  const k = row.external_key;
  return k && UUID_RE.test(k) ? k.toLowerCase() : row.id;
}

const QUALIFIER: Record<string, DateValue["qualifier"]> = {
  circa: "ABT",
  before: "BEF",
  after: "AFT",
};

export interface ToTreeWarning {
  code: "pre-1582-date" | "unknown-reference";
  message: string;
  personId?: string;
}

/** "2024-06-15" + độ chính xác → DateValue; trả undefined nếu không có năm hợp lệ. */
export function isoToDateValue(
  iso: string | null | undefined,
  precision: "day" | "month" | "year" | null | undefined,
  qualifier?: string | null,
): DateValue | undefined {
  if (!iso) return undefined;
  const [y, m, d] = iso.split("-").map(Number);
  if (!Number.isInteger(y) || y <= 0) return undefined;
  const v: DateValue = { year: y };
  if (precision === "month" || precision === "day") {
    if (Number.isInteger(m) && m >= 1 && m <= 12) {
      v.month = m;
      if (precision === "day" && Number.isInteger(d) && d >= 1 && d <= 31) v.day = d;
    }
  }
  const q = qualifier ? QUALIFIER[qualifier] : undefined;
  if (q) v.qualifier = q;
  return v;
}

function lunar(
  y: number | null | undefined,
  m: number | null | undefined,
  d: number | null | undefined,
  leap: boolean | null | undefined,
): Lunar | undefined {
  const l: Lunar = {};
  if (y) l.year = y;
  if (m) {
    l.month = m;
    if (leap) l.leap = true; // chỉ hợp lệ khi có tháng (SPEC §6.2)
    if (d) l.day = d;
  }
  return Object.keys(l).length ? l : undefined;
}

/** "Nguyễn Văn A" → họ "Nguyễn", tên đệm+tên "Văn A". */
export function splitName(full: string): { surname?: string; given?: string } {
  const t = full.trim().split(/\s+/).filter(Boolean);
  if (t.length === 0) return {};
  return { surname: t[0], ...(t.length > 1 ? { given: t.slice(1).join(" ") } : {}) };
}

function toPerson(p: PersonRow, warnings: ToTreeWarning[]): Person {
  const birthDate = isoToDateValue(p.birth_date, p.birth_date_precision, p.birth_date_qualifier);
  const deathDate = isoToDateValue(p.death_date, p.death_date_precision, p.death_date_qualifier);
  for (const [label, dv] of [["sinh", birthDate], ["mất", deathDate]] as const) {
    if (dv && dv.year! < 1582 && dv.month && dv.day) {
      warnings.push({
        code: "pre-1582-date",
        personId: p.id,
        message: `Ngày ${label} của "${p.full_name}" trước 1582 đủ ngày: chưa rõ lịch Julian hay Gregorian, xuất như đã lưu.`,
      });
    }
  }

  const birthLunar = lunar(p.birth_lunar_year, p.birth_lunar_month, p.birth_lunar_day, p.birth_lunar_is_leap);
  const birth: EventData = {
    ...(birthDate ? { date: birthDate } : {}),
    ...(p.birth_place ? { place: p.birth_place } : {}),
    ...(birthLunar ? { lunar: birthLunar } : {}),
  };
  const deathLunar = lunar(p.death_lunar_year, p.death_lunar_month, p.death_lunar_day, p.death_lunar_is_leap);
  const isDead = !p.is_living || !!deathDate || !!deathLunar;
  const death: EventData = {
    ...(deathDate ? { date: deathDate } : {}),
    ...(deathLunar ? { lunar: deathLunar } : {}),
  };
  const anniversary = lunar(null, p.death_anniv_lunar_month, p.death_anniv_lunar_day, p.death_anniv_lunar_is_leap);

  const sex = p.gender === "M" || p.gender === "F" ? p.gender : undefined;
  const bio = p.bio ? bioToPlainText(p.bio).trim() : "";

  return {
    uid: uidOf(p),
    name: splitName(p.full_name),
    ...(sex ? { sex } : {}),
    ...(p.courtesy_name ? { courtesyName: p.courtesy_name } : {}),
    ...(p.nickname ? { nickname: p.nickname } : {}),
    ...(p.posthumous_name ? { posthumousName: p.posthumous_name } : {}),
    ...(p.generation != null ? { generation: p.generation } : {}),
    ...(p.is_root ? { isRoot: true } : {}),
    ...(p.branch_id ? { branchUid: p.branch_id } : {}),
    ...(p.birth_order != null ? { birthOrder: p.birth_order } : {}),
    ...(Object.keys(birth).length ? { birth } : {}),
    ...(isDead ? { death } : {}),
    ...(p.burial_place ? { burial: { place: p.burial_place } } : {}),
    ...(anniversary ? { anniversary } : {}),
    ...(bio ? { notes: bio } : {}),
  };
}

export function clanBookToTree(
  clan: Pick<ClanDetail, "name" | "description">,
  data: ClanBookData,
): { tree: GedcomVnTree; warnings: ToTreeWarning[] } {
  const warnings: ToTreeWarning[] = [];
  const personIds = new Set(data.persons.map((p) => p.id));
  const pUid = new Map(data.persons.map((p) => [p.id, uidOf(p)]));
  const fUid = new Map(data.families.map((f) => [f.id, uidOf(f)]));
  const branchIds = new Set(data.branches.map((b) => b.id));

  const persons = data.persons.map((p) => {
    const person = toPerson(p, warnings);
    if (person.branchUid && !branchIds.has(person.branchUid)) delete person.branchUid;
    return person;
  });

  const childrenByFamily = new Map<string, Family["children"]>();
  const add = (famId: string, personUid: string, pedigree: "birth" | "adopted") => {
    const arr = childrenByFamily.get(famId) ?? [];
    arr.push({ personUid, pedigree });
    childrenByFamily.set(famId, arr);
  };
  for (const [childId, famId] of Object.entries(data.childToFamily)) {
    if (personIds.has(childId)) add(famId, pUid.get(childId)!, "birth");
  }
  for (const p of data.persons) {
    if (p.adoptive_family_id) add(p.adoptive_family_id, pUid.get(p.id)!, "adopted");
  }

  const familyIds = new Set(data.families.map((f) => f.id));
  const families: Family[] = data.families.map((f) => ({
    uid: fUid.get(f.id)!,
    ...(f.husband_id && personIds.has(f.husband_id) ? { husbandUid: pUid.get(f.husband_id)! } : {}),
    ...(f.wife_id && personIds.has(f.wife_id) ? { wifeUid: pUid.get(f.wife_id)! } : {}),
    children: (childrenByFamily.get(f.id) ?? []).sort((a, b) =>
      a.personUid < b.personUid ? -1 : a.personUid > b.personUid ? 1 : 0,
    ),
    ...(f.spouse_order != null ? { spouseOrder: f.spouse_order } : {}),
    ...(f.union_type === "marriage" || f.union_type === "remarriage" || f.union_type === "other"
      ? { union: f.union_type }
      : {}),
    ...(f.notes ? { notes: f.notes } : {}),
  }));
  for (const famId of childrenByFamily.keys()) {
    if (!familyIds.has(famId)) {
      warnings.push({ code: "unknown-reference", message: `Con trỏ tới gia đình ${famId} không tồn tại, bỏ qua.` });
    }
  }

  const branches: Branch[] = data.branches.map((b) => ({
    uid: b.id,
    name: b.name,
    ...(b.ancestral_house ? { house: b.ancestral_house } : {}),
    ...(b.head_person_id && personIds.has(b.head_person_id) ? { headUid: pUid.get(b.head_person_id)! } : {}),
    ...(b.notes ? { notes: b.notes } : {}),
  }));

  return {
    tree: {
      clan: { name: clan.name, ...(clan.description ? { description: clan.description } : {}) },
      persons,
      families,
      branches,
    },
    warnings,
  };
}
