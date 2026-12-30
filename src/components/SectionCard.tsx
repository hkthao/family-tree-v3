import { createContext, useContext, useId, useState, type ReactNode } from "react";

import { IconChevronDown, IconChevronUp } from "@/components/icons";
import { SIDE_COLUMN_LINK, SideColumnRowContent } from "@/components/SideColumn";
import { ActionArea } from "@/components/ui/button";

import { t } from "@lingui/core/macro";
export const SectionCardRowContext = createContext(false);
/** Thẻ luôn mở: header chỉ là tiêu đề, không có nút thu gọn. */
export const SectionCardFixedContext = createContext(false);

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
  rowSummary,
  rowSubtitle = false,
  footer,
  defaultOpen = true,
  toggleStyle = "chevron",
  sideColumnSubtitle,
  bodyClassName = "p-3 sm:p-4",
  children,
}: {
  id: string;
  icon: ReactNode;
  title: string;
  description: string;
  /** Thông tin phụ, KHÔNG phải hành động, ở header (vd "3 sự kiện", dung lượng). */
  action?: ReactNode;
  rowSummary?: ReactNode;
  /** Ở dạng dòng: hiện mô tả làm chữ phụ dưới tên, cả khi đang mở. */
  rowSubtitle?: boolean;
  /** Hành động của thẻ (vd link "Xem tất cả →"): hàng căn phải dưới cùng thẻ. */
  footer?: ReactNode;
  defaultOpen?: boolean;
  toggleStyle?: "chevron" | "window";
  sideColumnSubtitle?: string;
  bodyClassName?: string;
  children: ReactNode;
}) {
  const row = useContext(SectionCardRowContext);
  const fixed = useContext(SectionCardFixedContext);
  const titleId = useId();
  const descriptionId = useId();
  const sideColumn = sideColumnSubtitle !== undefined;
  const [openState, setOpen] = useState(() => readOpen(id, row || sideColumn ? false : defaultOpen));
  const open = fixed || openState;
  const toggle = () =>
    setOpen((o) => {
      try {
        localStorage.setItem(KEY_PREFIX + id, o ? "0" : "1");
      } catch {
        /* chỉ là tiện ích nhớ trạng thái */
      }
      return !o;
    });
  if (sideColumn) {
    return (
      <section aria-label={title} data-open={open} data-section-card="side">
        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          aria-labelledby={titleId}
          aria-describedby={`${titleId}-phu`}
          aria-controls={descriptionId}
          className={SIDE_COLUMN_LINK}
        >
          <SideColumnRowContent icon={icon} subtitle={sideColumnSubtitle} subtitleId={`${titleId}-phu`} expanded={open}>
            <span id={titleId}>{title}</span>
          </SideColumnRowContent>
        </button>
        <div id={descriptionId} hidden={!open}>
          {open && (
            <>
              <div className={bodyClassName}>
                <SectionCardRowContext.Provider value={false}>{children}</SectionCardRowContext.Provider>
              </div>
              {footer && (
                <ActionArea>
                  <footer className="flex flex-wrap items-center justify-end gap-2 border-t bg-muted/20 px-3 py-2 sm:px-4">
                    {footer}
                  </footer>
                </ActionArea>
              )}
            </>
          )}
        </div>
      </section>
    );
  }

  const heading = (
    <>
      <span
        aria-hidden="true"
        className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground [&>svg]:size-[18px]"
      >
        {icon}
      </span>
      <span className="min-w-0">
        <span
          id={titleId}
          role="heading"
          aria-level={3}
          className="block break-words text-[17px] font-semibold leading-[1.35]"
        >
          {title}
        </span>
        {(!open || (row && rowSubtitle)) && (
          <span
            id={descriptionId}
            {...(row && rowSubtitle ? { "data-section-subtitle": true } : { "data-section-description": true })}
            className={row ? (rowSubtitle ? "mt-0.5 block text-[13px] leading-snug text-muted-foreground" : "sr-only") : "mt-[3px] line-clamp-2 text-[15px] text-muted-foreground sm:text-[13px]"}
          >
            {description}
          </span>
        )}
      </span>
    </>
  );

  return (
    <section
      aria-label={title}
      data-open={open}
      data-section-card={row ? "row" : "card"}
      className="min-w-0 overflow-hidden rounded-[18px] bg-card"
    >
      <header className={`flex items-center gap-3 px-3.5 ${fixed ? "!pr-3.5" : ""}`}>
        {fixed ? (
          <div className="flex min-h-12 min-w-0 flex-1 items-center gap-3 py-2.5">{heading}</div>
        ) : (
        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          aria-labelledby={titleId}
          aria-describedby={!open ? descriptionId : undefined}
          className="flex min-h-12 min-w-0 flex-1 items-center gap-3 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {heading}
        </button>
        )}
        {open && !row && action}
        {row && (rowSummary ?? action) != null && (
          <span className="overview-row-summary text-end text-[13px] text-muted-foreground">
            {rowSummary ?? action}
          </span>
        )}
        {!fixed && (
        <button
          type="button"
          onClick={toggle}
          aria-label={open ? t`Thu gọn ${title}` : t`Mở rộng ${title}`}
          aria-expanded={open}
          aria-describedby={!open ? descriptionId : undefined}
          className="group inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground"
        >
          {/* Vùng bấm 44px, vòng sáng khi rê chuột chỉ 32px. */}
          <span className="grid size-8 place-items-center rounded-full group-hover:bg-soft">
          {toggleStyle === "window" ? (
            <span aria-hidden="true">{open ? "–" : "□"}</span>
          ) : open ? (
            <IconChevronUp className="size-[22px]" />
          ) : (
            <IconChevronDown className="size-[22px]" />
          )}
          </span>
        </button>
        )}
      </header>
      {(open || row) && (
        <div hidden={!open} className={bodyClassName}>
          <SectionCardFixedContext.Provider value={false}>
            <SectionCardRowContext.Provider value={false}>{children}</SectionCardRowContext.Provider>
          </SectionCardFixedContext.Provider>
        </div>
      )}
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
