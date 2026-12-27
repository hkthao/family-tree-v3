import type { InputHTMLAttributes, ReactNode } from "react";

import { CheckControl } from "@/components/ui/check-control";

import "./form.css";

/** Hàng ô tích trong FormSection: ô bên trái, tên và dòng giải thích bên phải. */
export function CheckRow({ label, note, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  label: ReactNode;
  note?: ReactNode;
}) {
  return (
    <label className="check-row">
      <CheckControl type="checkbox" {...props} />
      <span className="min-w-0">
        <span className="block">{label}</span>
        {note && <span className="check-row-note">{note}</span>}
      </span>
    </label>
  );
}
