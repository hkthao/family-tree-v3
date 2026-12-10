/**
 * Phân tích dữ liệu gia phả theo phương pháp gia phả học (giáo trình "Gia phả học đại cương", Võ Ngọc An – Trương Đình Bạch Hồng):
 *  - ước năm sinh: lệch ~2 năm giữa hai anh em liền nhau, ~25 năm giữa cha và con trưởng (tr.68–69);
 *  - phát hiện bất thường: con sinh trước cha, cha mẹ quá trẻ / quá già, thọ quá mức… (mỗi đời 20–25 năm, tr.67–68);
 *  - thống kê 11 chỉ số cần có trong bộ gia phả (tr.84–85).
 * Hàm thuần, không đụng DB: nhận danh sách người + gia đình đã nạp.
 */

export type DeathCircumstance = "hy_sinh" | "chet_tran" | "mat_tich";

export interface GPerson {
  id: string;
  full_name: string;
  gender: "M" | "F";
  is_living: boolean;
  birth_year?: number | null;
  death_year?: number | null;
  lifespan_years?: number | null;
  birth_order?: number | null;
  birth_family_id?: string | null;
  death_circumstance?: DeathCircumstance | null;
  education?: string | null;
  occupation?: string | null;
  has_anniversary?: boolean;
}

export interface GFamily {
  id: string;
  husband_id: string | null;
  wife_id: string | null;
  union_type?: string | null;
}

/** Năm của chuỗi ngày "YYYY", "YYYY-MM" hoặc "YYYY-MM-DD" (cả năm âm). */
export function yearOfDate(date: string | null | undefined): number | null {
  if (!date) return null;
  const m = /^(-?\d{1,4})/.exec(date);
  if (!m) return null;
  const y = Number(m[1]);
  return Number.isFinite(y) && y > 0 ? y : null;
}

/** Năm sinh/mất: ưu tiên ngày dương, rồi năm âm lịch. */
export function pickYear(
  date: string | null | undefined,
  lunarYear: number | null | undefined,
): number | null {
  return yearOfDate(date) ?? (lunarYear && lunarYear > 0 ? lunarYear : null);
}

interface Index {
  byId: Map<string, GPerson>;
  famById: Map<string, GFamily>;
  /** Cha, mẹ ruột của từng người (theo gia đình sinh ra họ). */
  parents: Map<string, { father: GPerson | null; mother: GPerson | null }>;
  /** Các người con của một người (qua mọi gia đình họ là cha/mẹ). */
  children: Map<string, GPerson[]>;
  /** Anh chị em cùng gia đình sinh. */
  siblings: Map<string, GPerson[]>;
  /** Số gia đình (cuộc hôn nhân) mà mỗi người tham gia. */
  marriages: Map<string, GFamily[]>;
}

function buildIndex(persons: GPerson[], families: GFamily[]): Index {
  const byId = new Map(persons.map((p) => [p.id, p]));
  const famById = new Map(families.map((f) => [f.id, f]));
  const parents: Index["parents"] = new Map();
  const children: Index["children"] = new Map();
  const siblings: Index["siblings"] = new Map();
  const marriages: Index["marriages"] = new Map();
  const byFamily = new Map<string, GPerson[]>();

  for (const f of families) {
    for (const pid of [f.husband_id, f.wife_id]) {
      if (!pid) continue;
      const list = marriages.get(pid) ?? [];
      list.push(f);
      marriages.set(pid, list);
    }
  }
  for (const p of persons) {
    if (!p.birth_family_id) continue;
    const fam = famById.get(p.birth_family_id);
    if (!fam) continue;
    const father = fam.husband_id ? (byId.get(fam.husband_id) ?? null) : null;
    const mother = fam.wife_id ? (byId.get(fam.wife_id) ?? null) : null;
    parents.set(p.id, { father, mother });
    for (const par of [father, mother]) {
      if (!par) continue;
      const list = children.get(par.id) ?? [];
      list.push(p);
      children.set(par.id, list);
    }
    const sib = byFamily.get(fam.id) ?? [];
    sib.push(p);
    byFamily.set(fam.id, sib);
  }
  for (const list of byFamily.values()) {
    for (const p of list)
      siblings.set(
        p.id,
        list.filter((x) => x.id !== p.id),
      );
  }
  return { byId, famById, parents, children, siblings, marriages };
}

// ───────────────────────── Ước năm sinh ─────────────────────────

export const GENERATION_GAP = 25;
export const SIBLING_GAP = 2;

export type EstimateBasis = "sibling" | "parent" | "child";

export interface BirthYearEstimate {
  personId: string;
  year: number;
  basis: EstimateBasis;
  /** Người dùng làm căn cứ (để hiển thị "theo anh/chị…"). */
  fromId: string;
  /** Tin cậy cao khi dựa vào anh chị em liền kề, thấp khi dựa vào cha/con. */
  confidence: "high" | "low";
}

/**
 * Gợi ý năm sinh cho người chưa có năm sinh, chỉ dựa vào năm đã biết thật (không chồng ước tính lên ước tính).
 * Ưu tiên: anh chị em (cùng thứ tự con) > cha (cộng 25 + 2 mỗi người con đứng trước) > con đầu lòng (trừ 25).
 */
export function estimateBirthYears(
  persons: GPerson[],
  families: GFamily[],
): BirthYearEstimate[] {
  const idx = buildIndex(persons, families);
  const out: BirthYearEstimate[] = [];
  for (const p of persons) {
    if (p.birth_year) continue;

    // 1) Anh chị em có năm sinh và thứ tự con.
    if (p.birth_order) {
      const refs = (idx.siblings.get(p.id) ?? []).filter(
        (s) => s.birth_year && s.birth_order,
      );
      if (refs.length > 0) {
        const nearest = refs.reduce((a, b) =>
          Math.abs((a.birth_order as number) - (p.birth_order as number)) <=
          Math.abs((b.birth_order as number) - (p.birth_order as number))
            ? a
            : b,
        );
        const year =
          (nearest.birth_year as number) +
          SIBLING_GAP *
            ((p.birth_order as number) - (nearest.birth_order as number));
        out.push({
          personId: p.id,
          year,
          basis: "sibling",
          fromId: nearest.id,
          confidence: "high",
        });
        continue;
      }
    }

    // 2) Cha (hoặc mẹ) có năm sinh.
    const par = idx.parents.get(p.id);
    const parent = par?.father?.birth_year
      ? par.father
      : par?.mother?.birth_year
        ? par.mother
        : null;
    if (parent?.birth_year) {
      const before = Math.max(0, (p.birth_order ?? 1) - 1);
      out.push({
        personId: p.id,
        year: parent.birth_year + GENERATION_GAP + SIBLING_GAP * before,
        basis: "parent",
        fromId: parent.id,
        confidence: "low",
      });
      continue;
    }

    // 3) Con có năm sinh: lấy con sớm nhất trừ 25.
    const kids = (idx.children.get(p.id) ?? []).filter((c) => c.birth_year);
    if (kids.length > 0) {
      const first = kids.reduce((a, b) =>
        (a.birth_year as number) <= (b.birth_year as number) ? a : b,
      );
      out.push({
        personId: p.id,
        year: (first.birth_year as number) - GENERATION_GAP,
        basis: "child",
        fromId: first.id,
        confidence: "low",
      });
    }
  }
  return out;
}

// ───────────────────────── Bất thường ─────────────────────────

export type AnomalyKind =
  | "death_before_birth"
  | "lifespan_too_long"
  | "child_before_parent"
  | "parent_too_young"
  | "parent_too_old"
  | "born_after_father_death"
  | "born_after_mother_death"
  | "living_too_old"
  | "duplicate_birth_order";

export interface Anomaly {
  personId: string;
  kind: AnomalyKind;
  /** Người liên quan (cha, mẹ, anh em…), nếu có. */
  relatedId?: string;
  severity: "error" | "warning";
  detail: string;
}

export const MAX_LIFESPAN = 110;

export function findAnomalies(
  persons: GPerson[],
  families: GFamily[],
  thisYear = new Date().getFullYear(),
): Anomaly[] {
  const idx = buildIndex(persons, families);
  const out: Anomaly[] = [];
  for (const p of persons) {
    const b = p.birth_year ?? null;
    const d = p.death_year ?? null;
    if (b && d && d < b) {
      out.push({
        personId: p.id,
        kind: "death_before_birth",
        severity: "error",
        detail: `Mất (${d}) trước năm sinh (${b})`,
      });
    } else if (b && d && d - b > MAX_LIFESPAN) {
      out.push({
        personId: p.id,
        kind: "lifespan_too_long",
        severity: "warning",
        detail: `Thọ ${d - b} tuổi (sinh ${b}, mất ${d})`,
      });
    } else if (p.lifespan_years && p.lifespan_years > MAX_LIFESPAN) {
      out.push({
        personId: p.id,
        kind: "lifespan_too_long",
        severity: "warning",
        detail: `Hưởng thọ ${p.lifespan_years} tuổi`,
      });
    }
    if (p.is_living && b && thisYear - b > MAX_LIFESPAN) {
      out.push({
        personId: p.id,
        kind: "living_too_old",
        severity: "warning",
        detail: `Còn sống nhưng sinh năm ${b} (${thisYear - b} tuổi)`,
      });
    }

    const par = idx.parents.get(p.id);
    if (b && par) {
      for (const [role, parent] of [
        ["father", par.father],
        ["mother", par.mother],
      ] as const) {
        if (!parent?.birth_year) continue;
        const gap = b - parent.birth_year;
        const who = role === "father" ? "cha" : "mẹ";
        if (gap < 0) {
          out.push({
            personId: p.id,
            kind: "child_before_parent",
            relatedId: parent.id,
            severity: "error",
            detail: `Sinh (${b}) trước ${who} ${parent.full_name} (${parent.birth_year})`,
          });
        } else if (gap < (role === "father" ? 15 : 13)) {
          out.push({
            personId: p.id,
            kind: "parent_too_young",
            relatedId: parent.id,
            severity: "warning",
            detail: `${who} ${parent.full_name} mới ${gap} tuổi khi sinh con`,
          });
        } else if (gap > (role === "father" ? 70 : 50)) {
          out.push({
            personId: p.id,
            kind: "parent_too_old",
            relatedId: parent.id,
            severity: "warning",
            detail: `${who} ${parent.full_name} đã ${gap} tuổi khi sinh con`,
          });
        }
      }
      if (par.father?.death_year && b > par.father.death_year + 1) {
        out.push({
          personId: p.id,
          kind: "born_after_father_death",
          relatedId: par.father.id,
          severity: "error",
          detail: `Sinh (${b}) sau khi cha ${par.father.full_name} mất (${par.father.death_year})`,
        });
      }
      if (par.mother?.death_year && b > par.mother.death_year) {
        out.push({
          personId: p.id,
          kind: "born_after_mother_death",
          relatedId: par.mother.id,
          severity: "error",
          detail: `Sinh (${b}) sau khi mẹ ${par.mother.full_name} mất (${par.mother.death_year})`,
        });
      }
    }
  }
  // Trùng thứ tự con trong cùng một gia đình.
  const seen = new Set<string>();
  for (const p of persons) {
    if (!p.birth_order || !p.birth_family_id) continue;
    const dup = (idx.siblings.get(p.id) ?? []).find(
      (s) => s.birth_order === p.birth_order,
    );
    if (!dup) continue;
    const key = [p.id, dup.id].sort().join("|");
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      personId: p.id,
      kind: "duplicate_birth_order",
      relatedId: dup.id,
      severity: "warning",
      detail: `Cùng "con thứ ${p.birth_order}" với ${dup.full_name}`,
    });
  }
  return out;
}

// ───────────────────────── Thống kê ─────────────────────────

export interface GenealogyStats {
  total: number;
  living: number;
  deceased: number;
  male: number;
  female: number;
  /** Người đã mất có biết tuổi thọ (tính từ năm sinh, năm mất hoặc "hưởng thọ"). */
  lifespanKnown: number;
  lived60: number;
  lived70: number;
  lived80: number;
  /** Người kết hôn từ 2 lần trở lên. */
  remarried: number;
  /** Nam có từ 2 vợ. */
  multipleWives: number;
  /** Chết lúc từ 10 tuổi trở xuống. */
  diedYoung: number;
  killedInAction: number;
  diedInBattle: number;
  missing: number;
  educated: number;
  withOccupation: number;
  /** Số cuộc hôn nhân đã ghi (cả hai vợ chồng đều có trong cây). */
  marriages: number;
  /** Số người đã mất có ngày giỗ. */
  withAnniversary: number;
}

export function ageAtDeath(p: GPerson): number | null {
  if (p.birth_year && p.death_year && p.death_year >= p.birth_year)
    return p.death_year - p.birth_year;
  return p.lifespan_years ?? null;
}

export function computeStats(
  persons: GPerson[],
  families: GFamily[],
): GenealogyStats {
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
  const s: GenealogyStats = {
    total: persons.length,
    living: 0,
    deceased: 0,
    male: 0,
    female: 0,
    lifespanKnown: 0,
    lived60: 0,
    lived70: 0,
    lived80: 0,
    remarried: 0,
    multipleWives: 0,
    diedYoung: 0,
    killedInAction: 0,
    diedInBattle: 0,
    missing: 0,
    educated: 0,
    withOccupation: 0,
    marriages: 0,
    withAnniversary: 0,
  };
  for (const p of persons) {
    if (p.is_living) s.living++;
    else s.deceased++;
    if (p.gender === "M") s.male++;
    else s.female++;
    if (!p.is_living) {
      const age = ageAtDeath(p);
      if (age !== null) {
        s.lifespanKnown++;
        if (age >= 60) s.lived60++;
        if (age >= 70) s.lived70++;
        if (age >= 80) s.lived80++;
        if (age <= 10) s.diedYoung++;
      }
      if (p.has_anniversary) s.withAnniversary++;
    }
    if (p.death_circumstance === "hy_sinh") s.killedInAction++;
    if (p.death_circumstance === "chet_tran") s.diedInBattle++;
    if (p.death_circumstance === "mat_tich") s.missing++;
    if (p.education?.trim()) s.educated++;
    if (p.occupation?.trim()) s.withOccupation++;
    // Chỉ tính cặp đủ cả hai người và đếm theo vợ/chồng KHÁC NHAU: bản ghi gia đình chỉ có cha hoặc mẹ (chưa ghi người kia)
    // hay nhiều bản ghi trùng một cặp không phải thêm một lần kết hôn.
    const n = partners.get(p.id)?.size ?? 0;
    if (n >= 2) s.remarried++;
    if (p.gender === "M" && n >= 2) s.multipleWives++;
  }
  s.marriages = couples.size;
  return s;
}

/** Các dòng "nhãn – giá trị" của mục "Chỉ số gia phả học" (giáo trình tr.84–85); bỏ chỉ số 0 ở nhóm tuỳ chọn cho gọn. Dùng chung sổ PDF và trang chia sẻ. */
export function genealogyStatRows(s: GenealogyStats): [string, string][] {
  const rows: [string, string][] = [
    ["Tổng số người (còn sống / đã mất)", `${s.total} (${s.living} / ${s.deceased})`],
    ["Nam / nữ", `${s.male} / ${s.female}`],
    ["Số cuộc hôn nhân đã ghi", String(s.marriages)],
  ];
  if (s.lifespanKnown > 0) {
    rows.push([`Thọ từ 60 / 70 / 80 tuổi (trong ${s.lifespanKnown} người đã mất biết tuổi thọ)`, `${s.lived60} / ${s.lived70} / ${s.lived80}`]);
    rows.push(["Mất lúc từ 10 tuổi trở xuống", String(s.diedYoung)]);
  }
  rows.push(["Người kết hôn từ 2 lần (trong đó nam có từ 2 vợ)", `${s.remarried} (${s.multipleWives})`]);
  if (s.killedInAction + s.diedInBattle + s.missing > 0) {
    rows.push(["Hy sinh / chết trận / mất tích", `${s.killedInAction} / ${s.diedInBattle} / ${s.missing}`]);
  }
  if (s.educated > 0) rows.push(["Người có học vị, đỗ đạt", String(s.educated)]);
  if (s.withOccupation > 0) rows.push(["Người có ghi nghề nghiệp, chức vụ", String(s.withOccupation)]);
  if (s.deceased > 0) rows.push(["Người đã mất có ngày giỗ", `${s.withAnniversary} / ${s.deceased}`]);
  return rows;
}

// ───────────────────────── Nội tộc (phả đồ) ─────────────────────────

/**
 * Tập "nội tộc" của phả đồ: thuỷ tổ và con cháu theo dòng cha (con trai, con của con trai…). Không gồm con của con gái
 * (mang họ chồng, thuộc dòng họ khác — tr.38). Vợ/chồng không thuộc tập này nhưng vẫn vẽ khi hiện hôn nhân. Trả về null
 * nếu không tìm được thuỷ tổ nào (không lọc được).
 */
export function patrilinealIds(
  persons: Array<{
    id: string;
    gender: "M" | "F";
    is_root?: boolean;
    birth_family_id?: string | null;
  }>,
  families: GFamily[],
): Set<string> | null {
  const roots = persons.filter((p) => p.is_root);
  if (roots.length === 0) return null;
  const famById = new Map(families.map((f) => [f.id, f]));
  const sonsOf = new Map<string, string[]>();
  for (const p of persons) {
    if (!p.birth_family_id) continue;
    const fam = famById.get(p.birth_family_id);
    if (!fam?.husband_id) continue;
    const list = sonsOf.get(fam.husband_id) ?? [];
    list.push(p.id);
    sonsOf.set(fam.husband_id, list);
  }
  const genderOf = new Map(persons.map((p) => [p.id, p.gender]));
  const inner = new Set<string>();
  const stack = roots.map((r) => r.id);
  while (stack.length) {
    const id = stack.pop() as string;
    if (inner.has(id)) continue;
    inner.add(id);
    // Chỉ đi tiếp qua cha: con của người nam thì thuộc nội tộc (cả con gái, nhưng con gái không có con thuộc nội tộc).
    if (genderOf.get(id) === "F") continue;
    for (const child of sonsOf.get(id) ?? []) stack.push(child);
  }
  return inner;
}

// ───────────────────────── Giỗ hội ─────────────────────────

/** Số đời tổ tiên còn thờ riêng trong từng nhà (cố, kỵ…); quá mức này thì chuyển về từ đường, cúng chung "giỗ hội". */
export const HOUSEHOLD_WORSHIP_GENERATIONS = 4;

export interface HoiAncestor {
  id: string;
  full_name: string;
  generation: number;
}

/**
 * Tổ tiên cúng chung trong giỗ hội ("ngũ đại mai thần chủ", giáo trình tr.77): người đã mất mà đời của họ cách thế hệ trẻ nhất
 * còn sống quá {@link HOUSEHOLD_WORSHIP_GENERATIONS} đời. Trả `maxLivingGeneration = null` nếu không còn ai sống hoặc chưa có số đời.
 */
export function hoiAncestors(
  persons: Array<{ id: string; full_name: string; is_living: boolean; generation: number | null }>,
): { maxLivingGeneration: number | null; ancestors: HoiAncestor[] } {
  let maxLiving: number | null = null;
  for (const p of persons) {
    if (p.is_living && p.generation != null && (maxLiving === null || p.generation > maxLiving)) maxLiving = p.generation;
  }
  if (maxLiving === null) return { maxLivingGeneration: null, ancestors: [] };
  const limit = maxLiving - HOUSEHOLD_WORSHIP_GENERATIONS;
  const ancestors = persons
    .filter((p) => !p.is_living && p.generation != null && p.generation <= limit)
    .map((p) => ({ id: p.id, full_name: p.full_name, generation: p.generation as number }))
    .sort((a, b) => a.generation - b.generation || a.full_name.localeCompare(b.full_name, "vi"));
  return { maxLivingGeneration: maxLiving, ancestors };
}
