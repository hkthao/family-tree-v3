import { useId, useState, type ReactNode } from "react";

import { IconChevronDown, IconChevronUp } from "@/components/icons";
import { ActionArea } from "@/components/ui/button";

import { t } from "@lingui/core/macro";
const KEY_PREFIX = "family-tree:section-open:";

export const CARD_TEXT_ACTION =
  "inline-flex min-h-10 items-center gap-1 rounded-md px-2 text-sm text-primary transition-colors hover:bg-primary/10 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function readOpen(id: string, def: boolean): boolean {
  try {
    const v = localStorage.getItem(KEY_PREFIX + id);
    return v === null ? def : v === "1";
  } catch {
    return def;
  }
}

/**
 * Khối nội dung dạng thẻ: header (icon + tiêu đề, thông tin phụ bên phải, nút thu
 * gọn) tách khỏi body để phân biệt rõ từng nhóm. Nút / liên kết HÀNH ĐỘNG ("Xem tất
 * cả →", "Thêm…") đặt ở `footer` dưới cùng thẻ, không ở header. Trạng thái thu gọn/mở rộng
 * được nhớ theo `id` (localStorage, hỏng thì dùng `defaultOpen`).
 */
export function SectionCard({
  id,
  icon,
  title,
  description,
  action,
  footer,
  defaultOpen = true,
  toggleStyle = "chevron",
  bodyClassName = "p-3 sm:p-4",
  children,
}: {
  id: string;
  icon: ReactNode;
  title: string;
  description: string;
  /** Thông tin phụ, KHÔNG phải hành động, ở header (vd "3 sự kiện", dung lượng). */
  action?: ReactNode;
  /** Hành động của thẻ (vd link "Xem tất cả →"): hàng căn phải dưới cùng thẻ. */
  footer?: ReactNode;
  defaultOpen?: boolean;
  toggleStyle?: "chevron" | "window";
  bodyClassName?: string;
  children: ReactNode;
}) {
  const titleId = useId();
  const descriptionId = useId();
  const [open, setOpen] = useState(() => readOpen(id, defaultOpen));
  const toggle = () =>
    setOpen((o) => {
      try {
        localStorage.setItem(KEY_PREFIX + id, o ? "0" : "1");
      } catch {
        /* chỉ là tiện ích nhớ trạng thái */
      }
      return !o;
    });
  return (
    <section
      aria-label={title}
      data-open={open}
      className="overflow-hidden rounded-xl border bg-card shadow-sm"
    >
      <header
        className={`flex items-center gap-2 bg-muted/30 px-3 sm:px-4 ${open ? "border-b" : ""}`}
      >
        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          aria-labelledby={titleId}
          aria-describedby={!open ? descriptionId : undefined}
          // Thu gọn: cao cố định (chừa đúng 2 dòng mô tả) để các thẻ ở hai cột thẳng hàng.
          className={`flex min-w-0 flex-1 gap-2 py-3 text-left ${open ? "items-center" : "h-[5.75rem] items-start"}`}
        >
          <span
            aria-hidden="true"
            className={`shrink-0 text-accent [&>svg]:h-5 [&>svg]:w-5 ${open ? "" : "mt-1"}`}
          >
            {icon}
          </span>
          <span className="min-w-0">
            <span
              id={titleId}
              role="heading"
              aria-level={3}
              className="block truncate text-base font-semibold sm:text-lg"
            >
              {title}
            </span>
            {!open && (
              <span
                id={descriptionId}
                className="mt-0.5 line-clamp-2 text-sm text-muted-foreground"
              >
                {description}
              </span>
            )}
          </span>
        </button>
        {open && action}
        <button
          type="button"
          onClick={toggle}
          aria-label={open ? t`Thu gọn ${title}` : t`Mở rộng ${title}`}
          aria-expanded={open}
          aria-describedby={!open ? descriptionId : undefined}
          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted ${open ? "" : "mt-2 self-start"}`}
        >
          {toggleStyle === "window" ? (
            <span aria-hidden="true">{open ? "–" : "□"}</span>
          ) : open ? (
            <IconChevronUp className="h-4 w-4" />
          ) : (
            <IconChevronDown className="h-4 w-4" />
          )}
        </button>
      </header>
      {open && <div className={bodyClassName}>{children}</div>}
      {open && footer && (
        <ActionArea>
          <footer className="flex flex-wrap items-center justify-end gap-2 border-t bg-muted/20 px-3 py-2 sm:px-4">
            {footer}
          </footer>
        </ActionArea>
      )}
    </section>
  );
}
