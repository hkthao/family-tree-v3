import type { ReactNode } from "react";

import { CardIcon } from "@/components/CardIcon";
import { IconChevronDown, IconChevronUp } from "@/components/icons";
import { ActionArea } from "@/components/ui/button";

import { cn } from "@/lib/utils";
import { t } from "@lingui/core/macro";
import "./card.css";

/*
 * Ba phần của MỌI thẻ có tiêu đề: CardHead, thân (`.app-card-body`) và CardFoot.
 * Thẻ bọc ngoài mang lớp `.app-card`. Đổi dáng thẻ thì sửa ở đây và card.css.
 */

export function CardHead({ title, subtitle, icon, open, onToggle, level = 3, titleId, descriptionId,
  titleClassName, action, row = false, rowSubtitle = false, rowSummary, toggleStyle = "chevron" }: {
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: ReactNode;
  open: boolean;
  /** Không truyền: thẻ luôn mở, không có nút thu gọn. */
  onToggle?: () => void;
  level?: 2 | 3 | 4;
  titleId: string;
  descriptionId: string;
  titleClassName?: string;
  action?: ReactNode;
  /** Dòng trong một nhóm trên Tổng quan: dòng phụ chỉ hiện khi gập. */
  row?: boolean;
  rowSubtitle?: boolean;
  rowSummary?: ReactNode;
  toggleStyle?: "chevron" | "window";
}) {
  const described = !!subtitle && (!row || !open || rowSubtitle);
  const name = typeof title === "string" ? title : "";
  const heading = (
    <>
      {/* Icon đứng ngang dòng tiêu đề, không lơ lửng giữa tiêu đề và dòng phụ. */}
      {icon && <CardIcon>{icon}</CardIcon>}
      <span className="min-w-0">
        <span
          id={titleId}
          role="heading"
          aria-level={level}
          className={cn("block break-words text-[17px] font-semibold leading-[1.35]", titleClassName)}
        >
          {title}
        </span>
        {(!row || !open || rowSubtitle) && !!subtitle && (
          <span
            id={descriptionId}
            {...(row && rowSubtitle ? { "data-section-subtitle": true } : { "data-section-description": true })}
            className={row ? (rowSubtitle ? "mt-0.5 block text-[13px] leading-snug text-muted-foreground" : "sr-only") : "mt-[3px] line-clamp-2 text-[15px] text-muted-foreground sm:text-[13px]"}
          >
            {subtitle}
          </span>
        )}
      </span>
    </>
  );
  return (
    <header className={cn("flex items-center gap-3 px-3.5", open && !row && "border-b", !onToggle && "!pr-3.5")}>
      {onToggle ? (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-labelledby={titleId}
          aria-describedby={described ? descriptionId : undefined}
          className="flex min-h-12 min-w-0 flex-1 items-start gap-3 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {heading}
        </button>
      ) : (
        <div className="flex min-h-12 min-w-0 flex-1 items-start gap-3 py-2.5">{heading}</div>
      )}
      {open && !row && action}
      {row && (rowSummary ?? action) != null && (
        <span className="overview-row-summary text-end text-[13px] text-muted-foreground">
          {rowSummary ?? action}
        </span>
      )}
      {onToggle && (
        <button
          type="button"
          onClick={onToggle}
          aria-label={open ? t`Thu gọn ${name}` : t`Mở rộng ${name}`}
          aria-expanded={open}
          aria-describedby={described ? descriptionId : undefined}
          className="group -mr-[13px] inline-flex size-11 shrink-0 self-start items-center justify-center rounded-full text-muted-foreground"
        >
          {/* Vùng bấm 44px, vòng sáng khi rê chuột chỉ 32px. */}
          <span className="grid size-8 place-items-center rounded-full group-hover:bg-hover">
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
  );
}

/** Chân thẻ: luôn nằm đáy thẻ, nút hành động canh phải. */
export function CardFoot({ children }: { children: ReactNode }) {
  return (
    <ActionArea>
      <footer className="app-card-foot">{children}</footer>
    </ActionArea>
  );
}
