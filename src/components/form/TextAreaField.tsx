import type { ReactNode } from "react";

import { IconAlertTriangle, IconScroll } from "@/components/icons";

import "@/components/markdown/field.css";

/**
 * Ô nhiều dòng của form (cùng kiểu với ô Markdown, bản vẽ OSoanThao): tiêu đề nằm ngoài, một thẻ liền, biểu tượng cạnh
 * ô gõ. Nhận đúng thuộc tính như FieldRow; con là `<textarea>` / `<Textarea>`. Đặt được trong FormSection: nhóm tự tách thẻ.
 */
export function TextAreaField({ id, label, icon, note, error, disabled, children }: {
  /** Id của ô gõ; ghi chú và lỗi lấy id `<id>-note`, `<id>-error`. */
  id: string;
  label: ReactNode;
  icon?: ReactNode;
  note?: ReactNode;
  error?: ReactNode;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="md-field text-area-field" data-invalid={error ? "" : undefined} data-disabled={disabled ? "" : undefined}>
      <label className="md-field-label" htmlFor={id}>{label}</label>
      <div className="md-field-card">
        <span aria-hidden="true" className="text-area-icon">{icon ?? <IconScroll />}</span>
        {children}
      </div>
      {error && (
        <span id={`${id}-error`} role="alert" className="field-row-error">
          <IconAlertTriangle />
          {error}
        </span>
      )}
      {note && <div id={`${id}-note`} className="md-field-note">{note}</div>}
    </div>
  );
}
