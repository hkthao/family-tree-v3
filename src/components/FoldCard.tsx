import { IconChevronDown } from "@/components/icons";
import { CardIcon } from "@/components/CardIcon";
import { useState, type ReactNode } from "react";

/**
 * Thẻ thu gọn / mở rộng được của các tab Lịch: tiêu đề, đường kẻ, nội dung, chân thẻ.
 * Không dùng `<details>` vì cần xếp dọc (flex) để hai thẻ đứng cạnh nhau cao bằng nhau, chân thẻ nằm đáy.
 */
export function FoldCard({
  title,
  subtitle,
  icon,
  footer,
  bodyClassName = "px-4 py-3",
  children,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: ReactNode;
  footer?: ReactNode;
  bodyClassName?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(true);
  return (
    <div data-slot="card" data-open={open} className="flex min-w-0 flex-col rounded-2xl border bg-card shadow-sm">
      <h2>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left"
        >
          <span className="min-w-0">
            <span className="flex items-center gap-2 font-semibold">{icon && <CardIcon>{icon}</CardIcon>}{title}</span>
            {subtitle && <span className="block font-sans text-sm text-muted-foreground">{subtitle}</span>}
          </span>
          <IconChevronDown aria-hidden="true" className={`size-4 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      </h2>
      {/* Ẩn chứ không gỡ, để lựa chọn đang sửa dở không mất khi thu gọn. */}
      <div hidden={!open} className={`flex-1 border-t ${bodyClassName}`}>{children}</div>
      {open && footer && <div className="flex justify-end border-t px-4 py-3">{footer}</div>}
    </div>
  );
}
