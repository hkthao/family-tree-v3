/**
 * Đường đi quan hệ giữa hai người: từng bước "X là … của Y", đi từ A tới B qua cha mẹ, con,
 * anh chị em và vợ chồng. Ưu tiên ít cuộc hôn nhân nhất, rồi ít bước nhất.
 */
import { computeKinship, type KinshipPerson } from "@/lib/kinship";

export type PathLink = "spouse" | "sibling" | "up" | "down";

export interface PathStep {
  link: PathLink;
  from: KinshipPerson;
  to: KinshipPerson;
  /** `from` là gì của `to`: vợ, anh, cha, con gái… */
  term: string;
  /** Chỉ có ở bước anh chị em: cha mẹ chung. */
  shared?: { father?: string; mother?: string };
}

/** Một cuộc hôn nhân "đắt" hơn mọi đường huyết thống. */
const MARRIAGE_COST = 100_000;

export function kinshipPath(
  aId: string,
  bId: string,
  persons: Map<string, KinshipPerson>,
): PathStep[] | null {
  const a = persons.get(aId);
  const b = persons.get(bId);
  if (!a || !b || aId === bId) return null;
  if (a.spouse_ids?.includes(bId) || b.spouse_ids?.includes(aId))
    return [step("spouse", a, b, persons)];

  const children = new Map<string, string[]>();
  for (const p of persons.values())
    for (const parent of [p.father_id, p.mother_id])
      if (parent) {
        const list = children.get(parent);
        if (list) list.push(p.id);
        else children.set(parent, [p.id]);
      }

  const cost = new Map([[aId, 0]]);
  const came = new Map<string, { prev: string; link: PathLink }>();
  // Hàng đợi theo chi phí; số mức khác nhau ít nên tìm mức nhỏ nhất bằng cách quét.
  const buckets = new Map([[0, [aId]]]);
  while (buckets.size > 0) {
    const c = Math.min(...buckets.keys());
    const ids = buckets.get(c)!;
    buckets.delete(c);
    for (const id of ids) {
      if (cost.get(id) !== c) continue;
      if (id === bId) {
        const steps: PathStep[] = [];
        for (let cur = bId; cur !== aId; ) {
          const { prev, link } = came.get(cur)!;
          steps.unshift(step(link, persons.get(prev)!, persons.get(cur)!, persons));
          cur = prev;
        }
        return steps;
      }
      const p = persons.get(id)!;
      const visit = (next: string | null, link: PathLink) => {
        if (!next || !persons.has(next)) return;
        const n = c + (link === "spouse" ? MARRIAGE_COST : 1);
        if (n >= (cost.get(next) ?? Infinity)) return;
        cost.set(next, n);
        came.set(next, { prev: id, link });
        const bucket = buckets.get(n);
        if (bucket) bucket.push(next);
        else buckets.set(n, [next]);
      };
      // Thứ tự quyết định đường nào thắng khi bằng nhau: phía cha trước.
      for (const parent of [p.father_id, p.mother_id])
        for (const s of parent ? (children.get(parent) ?? []) : [])
          if (s !== id) visit(s, "sibling");
      visit(p.father_id, "up");
      visit(p.mother_id, "up");
      for (const child of children.get(id) ?? []) visit(child, "down");
      for (const s of p.spouse_ids ?? []) visit(s, "spouse");
    }
  }
  return null;
}

/** `link` là hướng đi từ `from` sang `to`: "up" nghĩa là `to` là cha / mẹ của `from`. */
function step(
  link: PathLink,
  from: KinshipPerson,
  to: KinshipPerson,
  persons: Map<string, KinshipPerson>,
): PathStep {
  const male = from.gender === "M";
  if (link === "spouse") return { link, from, to, term: male ? "chồng" : "vợ" };
  if (link === "up")
    return { link, from, to, term: male ? "con trai" : "con gái" };
  if (link === "down") return { link, from, to, term: male ? "cha" : "mẹ" };
  const common = (id: string | null, other: string | null) =>
    id && id === other ? persons.get(id)?.full_name : undefined;
  return {
    link,
    from,
    to,
    term: computeKinship(from.id, to.id, persons).bCallsA.replace(
      / (ruột|cùng cha|cùng mẹ)$/,
      "",
    ),
    shared: {
      father: common(from.father_id, to.father_id),
      mother: common(from.mother_id, to.mother_id),
    },
  };
}
