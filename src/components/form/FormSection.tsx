import type { ReactNode } from "react";

import "./form.css";

/** Một nhóm hàng form trong cùng một thẻ, có tiêu đề và ghi chú chân nhóm (nếu cần). */
export function FormSection({ title, footer, className, variant = "app", children }: {
  title?: string;
  /** "auth": màn đăng nhập (nhãn nhỏ đậm, icon không màu); mặc định là form trong app. */
  variant?: "app" | "auth";
  footer?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={className}>
      {title && <h2 className="field-section-caption px-4 pb-1.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">{title}</h2>}
      <div className={variant === "app" ? "field-group field-group--app" : "field-group"}>{children}</div>
      {footer && <p className="field-section-caption px-4 pt-1.5 text-[15px] text-muted-foreground">{footer}</p>}
    </section>
  );
}
