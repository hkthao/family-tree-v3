import type { InputHTMLAttributes, ReactNode } from "react";

import { CheckControl } from "@/components/ui/check-control";
import { cn } from "@/lib/utils";

import "./form.css";

/** Hàng ô tích trong FormSection: ô bên trái, tên và dòng giải thích bên phải. `toggle` là hàng bật/tắt: công tắc bên phải. */
export function CheckRow({ label, note, icon, toggle, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  label: ReactNode;
  note?: ReactNode;
  /** Icon ở cột trái như các hàng nhập; ô tích lùi vào cột chữ. */
  icon?: ReactNode;
  toggle?: boolean;
}) {
  return (
    <label className={cn("check-row", icon && "check-row--icon", toggle && "check-row--switch")}>
      {icon && <span aria-hidden="true" className="check-row-icon">{icon}</span>}
      <CheckControl type="checkbox" {...props} role={toggle ? "switch" : undefined} className={cn(toggle && "switch-control", props.className)} />
      <span className="min-w-0">
        <span className="block">{label}</span>
        {note && <span className="check-row-note">{note}</span>}
      </span>
    </label>
  );
}
