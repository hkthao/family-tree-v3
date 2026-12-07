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

/**
 * familyId → vị trí (0, 1, 2…) theo spouse_order (không ghi → sau), rồi created_at, rồi THỨ TỰ GỐC của danh sách.
 *
 * Tiêu chí cuối là thứ tự gốc chứ KHÔNG phải id: gia đình tạo hàng loạt (nhập Excel / GEDCOM) có created_at trùng nhau và
 * spouse_order trống; cây trong app (compareBySpouseOrder, sort ổn định) giữ nguyên thứ tự dữ liệu, còn so theo id (UUID ngẫu nhiên)
 * làm sổ in xếp vợ hai trước vợ cả dù cây hiển thị đúng.
 */
export function familyRankMap(families: FamilyOrderInput[]): Map<string, number> {
  return new Map(
    families
      .map((f, idx) => ({ f, idx }))
      .sort(
        (a, b) =>
          (a.f.spouse_order ?? Number.MAX_SAFE_INTEGER) - (b.f.spouse_order ?? Number.MAX_SAFE_INTEGER) ||
          (a.f.created_at ?? "").localeCompare(b.f.created_at ?? "") ||
          a.idx - b.idx,
      )
      .map(({ f }, i) => [f.id, i] as const),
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

/**
 * Thứ bậc của một NHÓM con cùng cha mẹ (dùng khi xếp các nhóm con dưới CÙNG một người cha): vị trí gia đình (bà vợ) nhỏ nhất
 * trong các con của nhóm. Hai nhóm cùng cha có cùng số thứ tự d'Aboville nên chỉ so số thứ tự sẽ hoà → thứ tự rơi về ngày sinh của
 * con, làm con vợ hai (sinh sớm hơn) nhảy lên trước vợ cả. Dùng số này làm tiêu chí phụ để khớp thứ tự vợ cả → vợ hai của cây.
 */
export function groupFamilyRank(
  kidIds: string[],
  familyOfChild: Record<string, string>,
  rank: Map<string, number>,
): number {
  let best = Number.MAX_SAFE_INTEGER;
  for (const id of kidIds) {
    const r = rank.get(familyOfChild[id]);
    if (r != null && r < best) best = r;
  }
  return best;
}
