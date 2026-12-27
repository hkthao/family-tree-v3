import type { InputHTMLAttributes, ReactNode } from "react";

import { CheckControl } from "@/components/ui/check-control";

import "./form.css";

/** Hàng ô tích trong FormSection: ô bên trái, tên và dòng giải thích bên phải. */
export function CheckRow({ label, note, icon, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  label: ReactNode;
  note?: ReactNode;
  /** Icon ở cột trái như các hàng nhập; ô tích lùi vào cột chữ. */
  icon?: ReactNode;
}) {
  return (
    <label className={icon ? "check-row check-row--icon" : "check-row"}>
      {icon && <span aria-hidden="true" className="check-row-icon">{icon}</span>}
      <CheckControl type="checkbox" {...props} />
      <span className="min-w-0">
        <span className="block">{label}</span>
        {note && <span className="check-row-note">{note}</span>}
      </span>
    </label>
  );
}
