import type { ReactNode } from "react";

import { IconAlertTriangle } from "@/components/icons";

import "./form.css";

/** Khung một hàng form: icon, nhãn, ô điều khiển, ghi chú và lỗi. Sửa ở đây là đổi mọi form. */
export function FieldRow({ id, label, icon, note, error, disabled, children }: {
  /** Id của ô điều khiển; ghi chú và lỗi lấy id `<id>-note`, `<id>-error`. */
  id: string;
  label: ReactNode;
  icon?: ReactNode;
  note?: ReactNode;
  error?: ReactNode;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="field-row" data-invalid={error ? "" : undefined} data-disabled={disabled ? "" : undefined}>
      {icon && <span aria-hidden="true" className="field-row-icon">{icon}</span>}
      <label className="field-row-label" htmlFor={id}>{label}</label>
      <div className="field-row-control">{children}</div>
      {error && (
        <span id={`${id}-error`} role="alert" className="field-row-error">
          <IconAlertTriangle />
          {error}
        </span>
      )}
      {note && <span id={`${id}-note`} className="field-row-note">{note}</span>}
    </div>
  );
}
