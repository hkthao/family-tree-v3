import { patrilinealIds } from "@/lib/genealogy/analysis";
import type { TreeData } from "@/lib/queries/tree";

/**
 * "Phả đồ nội tộc": bỏ con (và hậu duệ) của các con gái; giữ vợ/chồng của người nội tộc nhưng cắt cha mẹ của họ.
 * Cần có ít nhất một người đặt làm Thuỷ tổ — không có thì trả nguyên dữ liệu. Dùng chung cho cây 2D và biểu đồ quạt.
 */
export function paternalTreeData(data: TreeData): TreeData {
  const inner = patrilinealIds(data.persons, data.families);
  if (!inner) return data;
  const keep = new Set(inner);
  for (const f of data.families) {
    if (f.husband_id && inner.has(f.husband_id) && f.wife_id)
      keep.add(f.wife_id);
    if (f.wife_id && inner.has(f.wife_id) && f.husband_id)
      keep.add(f.husband_id);
  }
  return {
    persons: data.persons
      .filter((p) => keep.has(p.id))
      .map((p) => (inner.has(p.id) ? p : { ...p, birth_family_id: null })),
    families: data.families.filter(
      (f) =>
        (!f.husband_id || keep.has(f.husband_id)) &&
        (!f.wife_id || keep.has(f.wife_id)),
    ),
  };
}
