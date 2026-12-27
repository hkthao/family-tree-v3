import type { ReactNode } from "react";

import "./form.css";

/** Một nhóm hàng form trong cùng một thẻ, có tiêu đề và ghi chú chân nhóm (nếu cần). */
export function FormSection({ title, footer, className, children }: {
  title?: string;
  footer?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={className}>
      {title && <h2 className="px-4 pb-1.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">{title}</h2>}
      <div className="field-group">{children}</div>
      {footer && <p className="px-4 pt-1.5 text-[15px] text-muted-foreground">{footer}</p>}
    </section>
  );
}
