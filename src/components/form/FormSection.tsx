import { InCardContext } from "@/components/form/inCard";
import { useContext, type ReactNode } from "react";

import { HeadedCard } from "@/components/form/HeadedCard";

import "./form.css";

/** Một nhóm hàng form trong cùng một thẻ, có tiêu đề và ghi chú chân nhóm (nếu cần). */
export function FormSection({ title, subtitle, icon, footer, className, variant = "app", children }: {
  title?: string;
  /** Có dòng phụ thì nhóm thành thẻ đủ đầu thẻ (icon, tiêu đề, dòng phụ, đường kẻ). */
  subtitle?: ReactNode;
  icon?: ReactNode;
  /** "auth": màn đăng nhập (nhãn nhỏ đậm, icon không màu); mặc định là form trong app. */
  variant?: "app" | "auth";
  footer?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const group = <div className={variant === "app" ? "field-group field-group--app" : "field-group"}>{children}</div>;
  const inCard = useContext(InCardContext);
  const headed = !!title && !!subtitle && !inCard;
  return (
    <section className={className} aria-label={headed ? title : undefined}>
      {headed ? (
        <HeadedCard title={title} subtitle={subtitle} icon={icon} storageKey={title}>{group}</HeadedCard>
      ) : (
        <>
          {title && <h2 className="field-section-caption px-4 pb-1.5 font-sans text-sm font-semibold text-muted-foreground">{title}</h2>}
          {group}
        </>
      )}
      {footer && <p className="field-section-caption px-4 pt-1.5 text-[15px] text-muted-foreground">{footer}</p>}
    </section>
  );
}
