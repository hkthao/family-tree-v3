import { FieldRow } from "@/components/form/FieldRow";
import { IconScroll } from "@/components/icons";

import "@/components/markdown/field.css";

/**
 * Ô nhiều dòng của form: MỘT HÀNG trong nhóm form như mọi ô khác (icon, nhãn trên giá trị, đường kẻ từ cột chữ) — kiểu
 * danh sách nhóm của Apple. Con là `<textarea>` / `<Textarea>`. Đứng riêng ngoài nhóm thì tự có nền thẻ.
 */
export function TextAreaField({ icon, ...props }: Parameters<typeof FieldRow>[0]) {
  return (
    <div className="text-area-field">
      <FieldRow {...props} icon={icon ?? <IconScroll />} />
    </div>
  );
}
