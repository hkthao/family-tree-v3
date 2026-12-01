/**
 * Thứ tự gia đình (vợ cả → vợ hai → …) và thứ tự con trong sổ gia phả — thuần TypeScript để test được.
 *
 * Cây trong app xếp con THEO TỪNG BÀ VỢ (spouse_order, rồi created_at) và trong mỗi bà theo con thứ mấy. Sổ PDF trước đây gộp mọi
 * con của một người rồi chỉ xếp theo con thứ mấy → con vợ cả (1, 2, 3) và vợ hai (1, 2) xen kẽ nhau và lệch với cây trong app.
 */
export interface FamilyOrderInput {
  id: string;
  spouse_order?: number | null;
  created_at?: string | null;
}

/** familyId → vị trí (0, 1, 2…) theo spouse_order, rồi created_at, rồi id. */
export function familyRankMap(families: FamilyOrderInput[]): Map<string, number> {
  return new Map(
    [...families]
      .sort(
        (a, b) =>
          (a.spouse_order ?? Number.MAX_SAFE_INTEGER) - (b.spouse_order ?? Number.MAX_SAFE_INTEGER) ||
          (a.created_at ?? "").localeCompare(b.created_at ?? "") ||
          a.id.localeCompare(b.id),
      )
      .map((f, i) => [f.id, i] as const),
  );
}

/**
 * So sánh hai người con của CÙNG một cha/mẹ: gia đình (bà vợ) trước, rồi `siblingCompare` (con thứ mấy → ngày sinh → tên).
 * `familyOfChild`: childId → familyId.
 */
export function compareChildren<T extends { id: string }>(
  a: T,
  b: T,
  rank: Map<string, number>,
  familyOfChild: Record<string, string>,
  siblingCompare: (a: T, b: T) => number,
): number {
  const fa = rank.get(familyOfChild[a.id]) ?? 0;
  const fb = rank.get(familyOfChild[b.id]) ?? 0;
  return fa - fb || siblingCompare(a, b);
}
