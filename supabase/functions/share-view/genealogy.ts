/**
 * Chỉ số gia phả học TỔNG HỢP (chỉ các con số đếm, không lộ ai) cho trang chia sẻ. BẢN SAO có chủ đích của phần đếm trong
 * src/lib/genealogy/analysis.ts (computeStats) vì function được đóng gói riêng, không import được mã của web. Test
 * src/test/lib/shareGenealogy.test.ts so hai bản trên cùng dữ liệu để không lệch nhau. Không import Deno-only.
 */

export interface RawPerson {
  id: string;
  gender: "M" | "F";
  is_living: boolean;
  birth_date: string | null;
  death_date: string | null;
  birth_lunar_year: number | null;
  death_lunar_year: number | null;
  lifespan_years: number | null;
  death_anniv_lunar_month: number | null;
  education: string | null;
  occupation: string | null;
  death_circumstance: string | null;
}

export interface RawFamily {
  husband_id: string | null;
  wife_id: string | null;
}

export interface GenealogyCounts {
  lifespan_known: number;
  lived60: number;
  lived70: number;
  lived80: number;
  remarried: number;
  multiple_wives: number;
  died_young: number;
  killed_in_action: number;
  died_in_battle: number;
  missing: number;
  educated: number;
  with_occupation: number;
  marriages: number;
  with_anniversary: number;
}

function yearOf(date: string | null): number | null {
  if (!date) return null;
  const m = /^(-?\d{1,4})/.exec(date);
  const y = m ? Number(m[1]) : NaN;
  return Number.isFinite(y) && y > 0 ? y : null;
}

const pick = (date: string | null, lunar: number | null) => yearOf(date) ?? (lunar && lunar > 0 ? lunar : null);

export function genealogyCounts(persons: RawPerson[], families: RawFamily[]): GenealogyCounts {
  const c: GenealogyCounts = {
    lifespan_known: 0, lived60: 0, lived70: 0, lived80: 0, remarried: 0, multiple_wives: 0, died_young: 0,
    killed_in_action: 0, died_in_battle: 0, missing: 0, educated: 0, with_occupation: 0, marriages: 0, with_anniversary: 0,
  };
  // Chỉ tính cặp đủ cả hai người, đếm theo vợ/chồng KHÁC NHAU (khớp computeStats của web).
  const partners = new Map<string, Set<string>>();
  const couples = new Set<string>();
  const addPartner = (a: string, b: string) => {
    const set = partners.get(a) ?? new Set<string>();
    set.add(b);
    partners.set(a, set);
  };
  const alive = new Set(persons.map((p) => p.id));
  for (const f of families) {
    // Bản ghi gia đình có thể còn trỏ tới người đã xoá: chỉ tính khi cả hai còn trong cây.
    if (!f.husband_id || !f.wife_id || !alive.has(f.husband_id) || !alive.has(f.wife_id)) continue;
    couples.add(`${f.husband_id}|${f.wife_id}`);
    addPartner(f.husband_id, f.wife_id);
    addPartner(f.wife_id, f.husband_id);
  }
  c.marriages = couples.size;
  for (const p of persons) {
    if (!p.is_living) {
      const b = pick(p.birth_date, p.birth_lunar_year);
      const d = pick(p.death_date, p.death_lunar_year);
      const age = b && d && d >= b ? d - b : p.lifespan_years;
      if (age !== null && age !== undefined) {
        c.lifespan_known++;
        if (age >= 60) c.lived60++;
        if (age >= 70) c.lived70++;
        if (age >= 80) c.lived80++;
        if (age <= 10) c.died_young++;
      }
      if (p.death_anniv_lunar_month != null) c.with_anniversary++;
    }
    if (p.death_circumstance === "hy_sinh") c.killed_in_action++;
    if (p.death_circumstance === "chet_tran") c.died_in_battle++;
    if (p.death_circumstance === "mat_tich") c.missing++;
    if (p.education?.trim()) c.educated++;
    if (p.occupation?.trim()) c.with_occupation++;
    const n = partners.get(p.id)?.size ?? 0;
    if (n >= 2) c.remarried++;
    if (p.gender === "M" && n >= 2) c.multiple_wives++;
  }
  return c;
}
