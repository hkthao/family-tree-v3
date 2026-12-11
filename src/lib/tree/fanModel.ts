/**
 * Fan chart (biểu đồ quạt) — mô hình hình học thuần, không phụ thuộc React.
 *  - "ancestors": tổ tiên của một người, mỗi vòng là một đời (vòng k có 2^k ô: cha trước, mẹ sau).
 *  - "descendants": con cháu của một người, mỗi vòng là một đời; góc chia theo số hậu duệ ở các đời trong hình.
 * Đời tính cả người gốc: `gens = 4` nghĩa là người gốc + 3 vòng bao quanh.
 */
import type { FamilyForTree, TreeData } from "@/lib/queries/tree";

export type FanDirection = "ancestors" | "descendants";

/** Trần của hình học (không phải của lựa chọn người dùng). */
export const FAN_MAX_GENS = 7;

/**
 * Số đời cho chọn, tính cả người gốc — giới hạn để hình còn dễ nhìn:
 *  - Tổ tiên: 4–6 đời (tối đa 63 ô tổ tiên; 7 đời là 127 ô, ô ngoài cùng quá hẹp).
 *  - Con cháu: 3–5 đời (số ô nở rất nhanh theo đời, quá 5 đời gần như không đọc được).
 */
export const FAN_LIMITS = {
  ancestors: { min: 4, max: 6 },
  descendants: { min: 3, max: 5 },
} as const;

export function fanGenChoices(dir: FanDirection): number[] {
  const { min, max } = FAN_LIMITS[dir];
  return Array.from({ length: max - min + 1 }, (_, i) => min + i);
}

export function clampFanGens(dir: FanDirection, gens: number): number {
  const { min, max } = FAN_LIMITS[dir];
  return Math.min(max, Math.max(min, Math.round(gens)));
}

export interface FanSlot {
  /** Đời tính từ người gốc (0 = người gốc). */
  gen: number;
  /** Người ở ô này; null = chưa có dữ liệu (chỉ có ở chế độ tổ tiên). */
  personId: string | null;
  /** Góc bắt đầu / kết thúc, độ, 0° = đỉnh, tăng theo chiều kim đồng hồ. */
  a0: number;
  a1: number;
  /** Chỉ số ô cha/mẹ cho chế độ tổ tiên: 0 = nội (cha), 1 = ngoại (mẹ) — dùng tô màu theo bên. */
  side?: 0 | 1;
}

/** Tổ tiên: gen 0 = người gốc (toàn vòng), gen k có 2^k ô. */
export function buildAncestorFan(
  data: TreeData,
  rootId: string,
  gensIn: number,
): FanSlot[] {
  const gens = clampFanGens("ancestors", gensIn);
  const personById = new Map(data.persons.map((p) => [p.id, p]));
  const familyById = new Map(data.families.map((f) => [f.id, f]));
  const parentsOf = (id: string | null): [string | null, string | null] => {
    if (!id) return [null, null];
    const p = personById.get(id);
    const f = p?.birth_family_id ? familyById.get(p.birth_family_id) : null;
    if (!f) return [null, null];
    const h =
      f.husband_id && personById.has(f.husband_id) ? f.husband_id : null;
    const w = f.wife_id && personById.has(f.wife_id) ? f.wife_id : null;
    return [h, w];
  };

  const slots: FanSlot[] = [];
  let level: (string | null)[] = [personById.has(rootId) ? rootId : null];
  for (let gen = 0; gen < gens; gen++) {
    const n = level.length;
    const span = 360 / n;
    level.forEach((id, i) => {
      slots.push({
        gen,
        personId: id,
        a0: i * span,
        a1: (i + 1) * span,
        side: gen === 0 ? undefined : i < n / 2 ? 0 : 1,
      });
    });
    if (gen < gens - 1) {
      const next: (string | null)[] = [];
      for (const id of level) next.push(...parentsOf(id));
      level = next;
    }
  }
  return slots;
}

/** Thứ tự anh chị em: birth_order, rồi năm sinh, rồi tên. */
function siblingCompare(
  a: {
    birth_order?: number | null;
    birth_date: string | null;
    full_name: string;
  },
  b: {
    birth_order?: number | null;
    birth_date: string | null;
    full_name: string;
  },
): number {
  const ao = a.birth_order ?? Number.MAX_SAFE_INTEGER;
  const bo = b.birth_order ?? Number.MAX_SAFE_INTEGER;
  if (ao !== bo) return ao - bo;
  const ad = a.birth_date ?? "9999";
  const bd = b.birth_date ?? "9999";
  if (ad !== bd) return ad < bd ? -1 : 1;
  return a.full_name.localeCompare(b.full_name, "vi");
}

/** Con cháu: góc chia theo số "lá" (hậu duệ ở đời cuối trong hình, mỗi người cụt nhánh tính 1). */
export function buildDescendantFan(
  data: TreeData,
  rootId: string,
  gensIn: number,
): FanSlot[] {
  const gens = clampFanGens("descendants", gensIn);
  const personById = new Map(data.persons.map((p) => [p.id, p]));
  if (!personById.has(rootId)) return [];

  // family → con; người → các gia đình mà họ là cha/mẹ.
  const childrenByFamily = new Map<string, string[]>();
  for (const p of data.persons) {
    if (!p.birth_family_id) continue;
    const arr = childrenByFamily.get(p.birth_family_id) ?? [];
    arr.push(p.id);
    childrenByFamily.set(p.birth_family_id, arr);
  }
  // Các gia đình của một người xếp theo thứ tự vợ/chồng (vợ cả, vợ hai…; chưa ghi thì theo ngày tạo).
  const familiesOf = new Map<string, FamilyForTree[]>();
  for (const f of data.families) {
    for (const pid of [f.husband_id, f.wife_id]) {
      if (!pid) continue;
      const arr = familiesOf.get(pid) ?? [];
      arr.push(f);
      familiesOf.set(pid, arr);
    }
  }
  for (const arr of familiesOf.values()) {
    arr.sort((x, y) => {
      const xo = x.spouse_order ?? Number.MAX_SAFE_INTEGER;
      const yo = y.spouse_order ?? Number.MAX_SAFE_INTEGER;
      if (xo !== yo) return xo - yo;
      return (x.created_at ?? "").localeCompare(y.created_at ?? "");
    });
  }
  // Con xếp theo từng người vợ/chồng; trong cùng một gia đình theo thứ tự con (birth_order → ngày sinh → tên).
  const childrenOf = (id: string): string[] => {
    const out: string[] = [];
    for (const f of familiesOf.get(id) ?? []) {
      const kids = (childrenByFamily.get(f.id) ?? [])
        .map((c) => personById.get(c))
        .filter((c): c is NonNullable<typeof c> => !!c)
        .sort(siblingCompare);
      for (const k of kids) out.push(k.id);
    }
    return out;
  };

  interface Node {
    id: string;
    gen: number;
    kids: Node[];
    weight: number;
  }
  const seen = new Set<string>();
  const build = (id: string, gen: number): Node => {
    seen.add(id);
    const kids: Node[] = [];
    if (gen < gens - 1) {
      for (const c of childrenOf(id)) {
        if (!seen.has(c)) kids.push(build(c, gen + 1));
      }
    }
    const weight = kids.length ? kids.reduce((s, k) => s + k.weight, 0) : 1;
    return { id, gen, kids, weight };
  };
  const root = build(rootId, 0);

  const slots: FanSlot[] = [];
  const place = (n: Node, a0: number, a1: number, side?: 0 | 1) => {
    slots.push({ gen: n.gen, personId: n.id, a0, a1, side });
    let cur = a0;
    n.kids.forEach((k, i) => {
      const w = ((a1 - a0) * k.weight) / n.weight;
      place(k, cur, cur + w, n.gen === 0 ? ((i % 2) as 0 | 1) : side);
      cur += w;
    });
  };
  place(root, 0, 360);
  return slots;
}

export interface FanGeometry {
  /** Bán kính vòng trong / ngoài của đời `gen`. */
  inner: (gen: number) => number;
  outer: (gen: number) => number;
  /** Bán kính ngoài cùng (để tính viewBox). */
  radius: number;
}

export function fanGeometry(
  gensIn: number,
  centerR = 56,
  ringW = 66,
): FanGeometry {
  // Hình học cho phép 1–7 đời (số đời thật sự có người), khác với số đời người dùng chọn (xem FAN_LIMITS).
  const gens = Math.min(FAN_MAX_GENS, Math.max(1, Math.round(gensIn)));
  return {
    inner: (gen) => (gen === 0 ? 0 : centerR + (gen - 1) * ringW),
    outer: (gen) => (gen === 0 ? centerR : centerR + gen * ringW),
    radius: centerR + (gens - 1) * ringW,
  };
}

const rad = (deg: number) => ((deg - 90) * Math.PI) / 180;
export function polar(r: number, deg: number): [number, number] {
  return [r * Math.cos(rad(deg)), r * Math.sin(rad(deg))];
}

/** Đường path SVG của một ô quạt (vòng cung giữa r0..r1, góc a0..a1). */
export function arcPath(
  r0: number,
  r1: number,
  a0: number,
  a1: number,
): string {
  const f = (n: number) => Number(n.toFixed(2));
  if (r0 <= 0 && a1 - a0 >= 359.99) {
    return `M ${-r1} 0 A ${r1} ${r1} 0 1 1 ${r1} 0 A ${r1} ${r1} 0 1 1 ${-r1} 0 Z`;
  }
  // Tránh cung đúng 360° bị SVG coi là rỗng.
  const end = Math.min(a1, a0 + 359.99);
  const large = end - a0 > 180 ? 1 : 0;
  const [x0, y0] = polar(r1, a0);
  const [x1, y1] = polar(r1, end);
  if (r0 <= 0) {
    return `M 0 0 L ${f(x0)} ${f(y0)} A ${r1} ${r1} 0 ${large} 1 ${f(x1)} ${f(y1)} Z`;
  }
  const [x2, y2] = polar(r0, end);
  const [x3, y3] = polar(r0, a0);
  return `M ${f(x0)} ${f(y0)} A ${r1} ${r1} 0 ${large} 1 ${f(x1)} ${f(y1)} L ${f(x2)} ${f(y2)} A ${r0} ${r0} 0 ${large} 0 ${f(x3)} ${f(y3)} Z`;
}

export const FAN_PREF_KEY = "tree-fan-prefs";
/** Kiểu quạt người xem đã chọn (lưu trên máy): hướng và số đời. */
export function readFanPrefs(): { dir: FanDirection; gens: number } {
  try {
    const v = JSON.parse(localStorage.getItem(FAN_PREF_KEY) ?? "{}");
    const dir: FanDirection =
      v.dir === "descendants" ? "descendants" : "ancestors";
    return {
      dir,
      gens: fanGenChoices(dir).includes(v.gens) ? v.gens : 5,
    };
  } catch {
    return { dir: "ancestors", gens: 5 };
  }
}

/**
 * Tỉ lệ vẽ tối thiểu (pt hoặc px trên mỗi đơn vị hình học) để chữ vẫn đọc được — dùng để chọn khổ giấy PDF / mức phóng to.
 *  - Chữ trong hình có cỡ 11 đơn vị → cần `minFont / 11`.
 *  - Ô hẹp nhất (lấy phân vị 10% của vòng ngoài cùng có người, bỏ vài ô cực hẹp) phải đủ rộng cho một dòng chữ xoay dọc bán kính.
 * Dòng họ nhỏ gần như luôn ra `minFont / 11`; nhánh vài trăm người ở vòng ngoài thì đòi hình lớn hơn nhiều.
 */
export function fanMinScale(
  slots: FanSlot[],
  gensIn: number,
  minFont = 8,
): number {
  const geo = fanGeometry(gensIn);
  let outer = -1;
  for (const s of slots) if (s.personId && s.gen > outer) outer = s.gen;
  const base = minFont / 11;
  // Chưa có ai ngoài người gốc: không có chữ nào cần đọc nên không đòi phóng to.
  if (outer < 1) return 0;
  const spans = slots
    .filter((s) => s.personId && s.gen === outer)
    .map((s) => s.a1 - s.a0)
    .sort((a, b) => a - b);
  if (!spans.length) return base;
  const p10 = spans[Math.floor((spans.length - 1) * 0.1)];
  const rm = (geo.inner(outer) + geo.outer(outer)) / 2;
  const arcUnits = (p10 * Math.PI * rm) / 180;
  if (arcUnits <= 0) return base;
  return Math.max(base, (minFont * 1.2) / arcUnits);
}

/** Cạnh hình vuông (đơn vị hình học) bao trọn quạt. */
export function fanSide(gensIn: number): number {
  return (fanGeometry(gensIn).radius + 6) * 2;
}
