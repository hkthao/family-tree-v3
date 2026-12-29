import type { ReactNode, SelectHTMLAttributes } from "react";

import { SelectChevron } from "@/components/ui/field-decoration";

import { FieldRow } from "./FieldRow";

/**
 * Hàng chọn trong FormSection (bản vẽ ODongChon), dùng `<select>` gốc để điện thoại hiện bánh xe chọn.
 * Dưới 5 lựa chọn; từ 5 trở lên dùng `RichSelect variant="row"` có ô lọc.
 */
export function SelectRow({ id, label, icon, note, children, ...props }: SelectHTMLAttributes<HTMLSelectElement> & {
  id: string;
  label: string;
  icon?: ReactNode;
  note?: ReactNode;
}) {
  return (
    <FieldRow id={id} label={label} icon={icon} note={note} disabled={props.disabled}>
      <select id={id} className="field-row-select" {...props}>{children}</select>
      {/* Mũi tên nằm đè lên ô chọn nên bấm vào nó cũng mở danh sách. */}
      <SelectChevron className="absolute right-4" />
    </FieldRow>
  );
}
