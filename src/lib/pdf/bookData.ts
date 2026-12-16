/**
 * Chuẩn bị dữ liệu trước khi dàn sổ PDF: phân loại người (con cháu / dâu rể / thân quyến), gỡ mã nội bộ và ký tự mà
 * font không vẽ được, bỏ địa danh lặp. Hàm thuần, không đụng dữ liệu đã lưu.
 */

interface PersonRef {
  id: string;
  is_root?: boolean | null;
}
interface FamilyRef {
  id: string;
  husband_id: string | null;
  wife_id: string | null;
}

export interface LineageSplit {
  /** Con cháu của Thuỷ tổ (kể cả người lạc liên kết, không dính tới bên dâu/rể). */
  lineage: Set<string>;
  /** Người cưới vào họ. */
  inLaws: Set<string>;
  /** Cha mẹ, anh chị em, cháu… của dâu/rể: có trong gia phả nhưng không phải con cháu của họ. */
  kin: Set<string>;
}

export function splitLineage(
  persons: PersonRef[],
  families: FamilyRef[],
  childToFamily: Record<string, string>,
): LineageSplit {
  const familyById = new Map(families.map((f) => [f.id, f]));
  const childrenOf = new Map<string, string[]>();
  const link = (a: string, b: string, m: Map<string, string[]>) => m.set(a, [...(m.get(a) ?? []), b]);
  for (const [child, famId] of Object.entries(childToFamily)) {
    const f = familyById.get(famId);
    for (const parent of [f?.husband_id, f?.wife_id]) if (parent) link(parent, child, childrenOf);
  }
  const spousesOf = new Map<string, string[]>();
  for (const f of families) {
    if (!f.husband_id || !f.wife_id) continue;
    link(f.husband_id, f.wife_id, spousesOf);
    link(f.wife_id, f.husband_id, spousesOf);
  }

  const born = (p: PersonRef) => p.is_root === true || childToFamily[p.id] != null;
  const reach = new Set<string>();
  const queue = persons.filter((p) => p.is_root).map((p) => p.id);
  while (queue.length > 0) {
    const id = queue.pop()!;
    if (reach.has(id)) continue;
    reach.add(id);
    queue.push(...(childrenOf.get(id) ?? []));
  }

  // Chưa đánh dấu Thuỷ tổ thì không biết đâu là dòng chính: giữ cách cũ (có cha mẹ = trong họ).
  if (reach.size === 0) {
    const lineage = new Set(persons.filter(born).map((p) => p.id));
    return { lineage, inLaws: new Set(persons.filter((p) => !lineage.has(p.id)).map((p) => p.id)), kin: new Set() };
  }

  // Nhóm huyết thống NGOÀI dòng chính (nối nhau qua cha mẹ – con). Nhóm nào chứa một người cưới vào họ là bên thông gia.
  const neighbours = new Map<string, string[]>();
  for (const [parent, kids] of childrenOf) {
    for (const kid of kids) {
      if (reach.has(parent) || reach.has(kid)) continue;
      link(parent, kid, neighbours);
      link(kid, parent, neighbours);
    }
  }
  const married = new Set<string>();
  for (const id of reach) for (const s of spousesOf.get(id) ?? []) if (!reach.has(s)) married.add(s);
  const kinGroup = new Set<string>();
  const walk = [...married];
  while (walk.length > 0) {
    const id = walk.pop()!;
    if (kinGroup.has(id)) continue;
    kinGroup.add(id);
    walk.push(...(neighbours.get(id) ?? []));
  }
  // Vợ/chồng của người bên thông gia cũng thuộc bên thông gia.
  for (const id of [...kinGroup]) {
    if (married.has(id)) continue;
    for (const s of spousesOf.get(id) ?? []) if (!reach.has(s) && !married.has(s)) kinGroup.add(s);
  }

  const lineage = new Set<string>();
  const inLaws = new Set<string>();
  const kin = new Set<string>();
  for (const p of persons) {
    if (reach.has(p.id)) lineage.add(p.id);
    else if (married.has(p.id)) inLaws.add(p.id);
    else if (kinGroup.has(p.id)) kin.add(p.id);
    else if (born(p)) lineage.add(p.id);
    else inLaws.add(p.id);
  }
  return { lineage, inLaws, kin };
}

/** Chữ Hán / Nôm: font của sổ không có nên in ra ký tự vỡ. */
const CJK = /[⺀-⿿㐀-鿿豈-﫿\u{20000}-\u{3FFFF}]+/gu;
const LEGACY_CODE = /(?:Thông tin hồ sơ:\s*)?Mã cũ:\s*MEM-[0-9A-Za-z]+\.?/g;

/** Gỡ mã nội bộ ("Mã cũ: MEM-…") và thay chữ Hán bằng chú thích. */
export function cleanBookText(text: string): string {
  return text
    .replace(LEGACY_CODE, "")
    .replace(CJK, "(chữ Hán)")
    .split("\n")
    .map((l) => l.replace(/[ \t]+$/, ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Làm sạch mọi chuỗi trong một bản ghi (sâu), trừ đường dẫn ảnh và mã định danh. */
export function cleanBookStrings<T>(value: T, key = ""): T {
  if (typeof value === "string") {
    return (/(^id$|_id$|_path$|_url$)/.test(key) ? value : cleanBookText(value)) as T;
  }
  if (Array.isArray(value)) return value.map((v) => cleanBookStrings(v, key)) as T;
  if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, cleanBookStrings(v, k)])) as T;
  }
  return value;
}

/** Ghép tên / vị trí mộ, bỏ phần đã nằm trong phần khác ("Gò Vàng · Gò Vàng, thôn…" → phần dài hơn). */
export function joinPlaces(parts: (string | null | undefined)[], separator = " · "): string {
  const norm = (s: string) => s.toLocaleLowerCase("vi").replace(/[\s,;.–—-]+/g, " ").trim();
  const kept: string[] = [];
  for (const raw of parts) {
    const part = raw?.trim();
    if (!part) continue;
    const n = norm(part);
    if (kept.some((k) => norm(k).includes(n))) continue;
    const shorter = kept.findIndex((k) => n.includes(norm(k)));
    if (shorter >= 0) kept[shorter] = part;
    else kept.push(part);
  }
  return kept.join(separator);
}
