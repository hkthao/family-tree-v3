import { useRef, type KeyboardEvent, type ReactNode } from "react";

import { SlidingSelection } from "@/components/ui/sliding-selection";
import { cn, formatBadge } from "@/lib/utils";

export interface UnderlineTab<T extends string = string> {
  id: T;
  label: ReactNode;
  icon?: ReactNode;
  /** Số đếm nhỏ sau nhãn (tuỳ chọn). */
  count?: number;
}

/** Hàng tab trang với nền trượt và điều hướng bằng mũi tên, Home, End. */
export function UnderlineTabs<T extends string>({
  tabs,
  value,
  onChange,
  ariaLabel,
  rightSlot,
  treeStyle = false,
  className,
}: {
  tabs: readonly UnderlineTab<T>[];
  value: T;
  onChange: (id: T) => void;
  ariaLabel: string;
  rightSlot?: ReactNode;
  treeStyle?: boolean;
  className?: string;
}) {
  // Chỉ thu chữ / xếp dọc khi tab nào cũng có icon riêng, kẻo còn lại những ô không biết là gì.
  const allIcons = tabs.every((x) => x.icon);
  const compact = allIcons && tabs.length >= 4;
  const stacked = allIcons && tabs.length === 3;
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKeyDown(e: KeyboardEvent, index: number) {
    let next = index;
    if (e.key === "ArrowRight") next = (index + 1) % tabs.length;
    else if (e.key === "ArrowLeft")
      next = (index - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = tabs.length - 1;
    else return;
    e.preventDefault();
    onChange(tabs[next].id);
    refs.current[next]?.focus();
  }

  return (
    <div className={cn("flex min-w-0 flex-wrap items-center gap-2", className)}>
      <div
        role="tablist"
        aria-label={ariaLabel}
        className={cn(
          "relative flex min-w-0 flex-1 gap-0.5 overflow-x-auto rounded-full bg-muted p-[3px] [scrollbar-width:none]",
          stacked && "max-sm:rounded-[22px]",
          rightSlot && !treeStyle && "max-sm:basis-full",
          treeStyle && "tree-tab-list",
        )}
      >
        <SlidingSelection />
        {tabs.map((tab, i) => {
          const selected = tab.id === value;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                refs.current[i] = el;
              }}
              role="tab"
              type="button"
              aria-selected={selected}
              aria-label={
                typeof tab.label !== "string"
                  ? undefined
                  : tab.count == null
                    ? tab.label
                    : `${tab.label} ${tab.count}`
              }
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(tab.id)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={cn(
                "relative flex h-10 flex-1 basis-auto items-center justify-center gap-[5px] whitespace-nowrap rounded-[inherit] px-2 text-[15px] font-medium focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                treeStyle && "h-[40px]",
                selected ? "font-bold text-primary" : treeStyle ? "hover:bg-soft" : "hover:text-primary",
                compact &&
                  (selected
                    ? "max-sm:flex-none max-sm:px-3.5"
                    : "max-sm:min-w-8 max-sm:basis-0 max-sm:px-0"),
                stacked && "max-sm:h-[54px] max-sm:basis-0 max-sm:flex-col max-sm:gap-0.5 max-sm:px-0 max-sm:text-[14px] max-sm:leading-tight",
              )}
            >
              {tab.icon && (
                <span aria-hidden="true" className={cn("shrink-0 [&>svg]:size-[18px]", stacked && "max-sm:[&>svg]:size-[21px]")}>
                  {tab.icon}
                </span>
              )}
              <span className={cn(compact && !selected && "max-sm:sr-only")}>{tab.label}</span>
              {tab.count != null && (
                <span className={cn(
                  "min-w-5 rounded-full bg-muted-foreground px-1.5 text-center text-xs font-bold leading-5 text-card",
                  selected && "bg-primary text-primary-foreground",
                  compact && !selected && "max-sm:absolute max-sm:left-[calc(50%+4px)] max-sm:top-px",
                  stacked && "max-sm:absolute max-sm:left-[calc(50%+12px)] max-sm:top-[3px] max-sm:min-w-[18px] max-sm:px-1 max-sm:leading-[18px]",
                )}>
                  {typeof tab.count === "number" ? formatBadge(tab.count) : tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {rightSlot && (
        <div className="flex items-center gap-2 py-1.5">{rightSlot}</div>
      )}
    </div>
  );
}

/** Lớp bố cục của hàng tab trong TabFrame. */
export const TAB_BAR_IN_FRAME = "w-full";

/** Hàng tab trang và nội dung của tab đang chọn. */
export function TabFrame({
  bar,
  children,
  contentClassName,
}: {
  bar?: ReactNode;
  children: ReactNode;
  contentClassName?: string;
}) {
  return (
    <div>
      {bar}
      <div
        role={bar ? "tabpanel" : undefined}
        className={cn("space-y-3", bar ? "pt-3" : "", contentClassName)}
      >
        {children}
      </div>
    </div>
  );
}
