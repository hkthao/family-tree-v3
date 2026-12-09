import { t } from "@lingui/core/macro";

/**
 * Dòng thông tin phụ dưới tên một người: "Thuỷ tổ • Đời 1 • đã mất". Dùng chung cho mục Người an nghỉ (mộ phần)
 * và Người liên quan (di sản) ở app quản trị lẫn trang chia sẻ. `generationOffset` là độ lệch đời của dòng họ.
 */
export function personMetaLine(
  p: { is_root?: boolean | null; generation?: number | null; is_living?: boolean | null },
  generationOffset = 0,
): string | null {
  const bits: string[] = [];
  if (p.is_root) bits.push(t`Thuỷ tổ`);
  if (p.generation != null) bits.push(t`Đời ${p.generation - generationOffset}`);
  if (p.is_living === false) bits.push(t`đã mất`);
  else if (p.is_living === true) bits.push(t`còn sống`);
  return bits.length > 0 ? bits.join(" • ") : null;
}
