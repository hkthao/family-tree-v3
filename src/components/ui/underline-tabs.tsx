import { isValidElement, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { SlidingSelection } from "@/components/ui/sliding-selection";
import { TabSlotContext } from "@/components/ui/tabSlotContext";
import { DESKTOP_QUERY, useMediaQuery } from "@/hooks/useMediaQuery";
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
  idPrefix,
  panelId,
  rightSlot,
  treeStyle = false,
  className,
}: {
  tabs: readonly UnderlineTab<T>[];
  value: T;
  onChange: (id: T) => void;
  ariaLabel: string;
  idPrefix?: string;
  panelId?: string;
  rightSlot?: ReactNode;
  treeStyle?: boolean;
  className?: string;
}) {
  // Chỉ thu chữ khi tab nào cũng có icon riêng.
  const allIcons = tabs.every((x) => x.icon);
  const compact = allIcons && tabs.length >= 4;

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
              id={idPrefix ? `${idPrefix}-${tab.id}` : undefined}
              aria-controls={panelId}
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
                "relative flex h-10 min-w-0 flex-1 basis-auto items-center justify-center gap-[5px] whitespace-nowrap rounded-[inherit] px-2 text-[15px] font-semibold focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                treeStyle && "h-[40px]",
                selected ? "text-primary" : treeStyle ? "hover:bg-soft" : "hover:text-primary",
                "max-sm:gap-1 max-sm:px-1 max-sm:text-[14px]",
                // Từ 4 tab: tab đang chọn giữ đủ chữ, các tab còn lại chia đều phần còn lại.
                compact && (selected ? "max-sm:flex-none max-sm:px-3.5" : "max-sm:min-w-8 max-sm:basis-0 max-sm:px-0"),
              )}
            >
              {tab.icon && (
                <span aria-hidden="true" className="shrink-0 [&>svg]:size-[18px] max-sm:[&>svg]:size-4">
                  {tab.icon}
                </span>
              )}
              <span className={cn("min-w-0 truncate", compact && !selected && "max-sm:sr-only")}>{tab.label}</span>
              {tab.count != null && (
                <span className={cn(
                  "min-w-5 rounded-full bg-muted-foreground px-1.5 text-center text-xs font-bold leading-5 text-card",
                  selected && "bg-primary text-primary-foreground",
                  "max-sm:min-w-0 max-sm:px-1 max-sm:text-[10px]",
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
  fullWidth = false,
}: {
  /** Ép hàng tab trải hết bề ngang; hàng từ 4 mục thì tự vậy. */
  fullWidth?: boolean;
  bar?: ReactNode;
  children: ReactNode;
  contentClassName?: string;
}) {
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  // Máy tính: tab rộng vừa chữ; có ô tìm kiếm bên dưới thì tab nhảy vào cùng hàng với ô đó.
  // Từ 4 mục trở lên thì trải hết bề ngang, đứng riêng một dòng.
  const wide = fullWidth || (isValidElement<{ tabs?: readonly unknown[] }>(bar) && (bar.props.tabs?.length ?? 0) > 3);
  const fitted = bar ? <div className={wide ? undefined : "lg:w-max lg:max-w-full"}>{bar}</div> : null;
  return (
    <div>
      <div className="peer empty:hidden">{slot ? createPortal(fitted, slot) : fitted}</div>
      <TabSlotContext.Provider value={desktop && bar && !wide ? setSlot : null}>
      <div
        role={bar ? "tabpanel" : undefined}
        className={cn("space-y-3", bar ? "pt-3" : "", contentClassName, "peer-empty:!pt-0")}
      >
        {children}
      </div>
      </TabSlotContext.Provider>
    </div>
  );
}
