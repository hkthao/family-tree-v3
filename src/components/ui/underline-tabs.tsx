import { isValidElement, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { PILL_ITEM, PILL_TRACK, PillTabBody, pillTone } from "@/components/ui/pill-tabs";
import { SlidingSelection } from "@/components/ui/sliding-selection";
import { TabSlotContext } from "@/components/ui/tabSlotContext";
import { DESKTOP_QUERY, useMediaQuery } from "@/hooks/useMediaQuery";
import { cn } from "@/lib/utils";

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
  className,
  iconOnly = false,
}: {
  tabs: readonly UnderlineTab<T>[];
  value: T;
  onChange: (id: T) => void;
  ariaLabel: string;
  idPrefix?: string;
  panelId?: string;
  rightSlot?: ReactNode;
  className?: string;
  /** Máy tính cũng chỉ tab đang chọn hiện chữ (hàng tab đứng chung hàng với ô chọn). */
  iconOnly?: boolean;
}) {
  // Chỉ thu chữ khi tab nào cũng có icon riêng.
  const allIcons = tabs.every((x) => x.icon);
  const compact = allIcons && tabs.length >= 3;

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
          PILL_TRACK,
          "relative flex min-w-0 flex-1 gap-0.5 overflow-x-auto shadow-sm [scrollbar-width:none] max-lg:p-0.5",
          rightSlot && "max-sm:basis-full",
        )}
      >
        <SlidingSelection soft />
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
              title={iconOnly && !selected && typeof tab.label === "string" ? tab.label : undefined}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(tab.id)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={cn(
                PILL_ITEM,
                pillTone(selected),
                "flex-1 basis-auto px-3 lg:h-9 lg:text-[15px] lg:[&_svg]:size-[18px]",
                "max-lg:h-10 max-lg:px-2",
                // Như thanh dưới: từ 3 tab có icon, chỉ tab đang chọn hiện chữ; các tab còn lại chia đều.
                compact && (selected ? "max-lg:flex-none max-lg:px-4" : "max-lg:basis-0 max-lg:px-0"),
                compact && iconOnly && (selected ? "lg:flex-none lg:px-4" : "lg:w-11 lg:flex-none lg:px-0"),
              )}
            >
              <PillTabBody
                icon={tab.icon}
                label={tab.label}
                count={typeof tab.count === "number" ? tab.count : undefined}
                active={selected}
                iconOnlyClassName={compact ? (iconOnly ? "sr-only" : "max-lg:sr-only") : undefined}
              />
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
  inline = false,
}: {
  /** Ép hàng tab trải hết bề ngang; hàng từ 4 mục thì tự vậy. */
  fullWidth?: boolean;
  /** Máy tính: dù nhiều tab vẫn vào cùng hàng với ô chọn bên dưới (bar nên bật iconOnly). */
  inline?: boolean;
  bar?: ReactNode;
  children: ReactNode;
  contentClassName?: string;
}) {
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  // Máy tính: tab rộng vừa chữ; có ô tìm kiếm bên dưới thì tab nhảy vào cùng hàng với ô đó.
  // Từ 4 mục trở lên thì trải hết bề ngang, đứng riêng một dòng.
  const wide = !inline && (fullWidth || (isValidElement<{ tabs?: readonly unknown[] }>(bar) && (bar.props.tabs?.length ?? 0) > 3));
  const fitted = bar ? <div className={wide ? undefined : "lg:w-max lg:max-w-full"}>{bar}</div> : null;
  return (
    <div>
      <div className="peer empty:hidden">{slot ? createPortal(fitted, slot) : fitted}</div>
      <TabSlotContext.Provider value={desktop && bar && !wide ? setSlot : null}>
      <div
        role={bar ? "tabpanel" : undefined}
        className={cn("space-y-2", bar ? "pt-2" : "", contentClassName, "peer-empty:!pt-0")}
      >
        {children}
      </div>
      </TabSlotContext.Provider>
    </div>
  );
}
