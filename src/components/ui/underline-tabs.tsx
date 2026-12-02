import { useRef, type KeyboardEvent, type ReactNode } from "react";

import { cn } from "@/lib/utils";

export interface UnderlineTab<T extends string = string> {
  id: T;
  label: ReactNode;
  /** Số đếm nhỏ sau nhãn (tuỳ chọn). */
  count?: number;
}

/**
 * Hàng tab gạch chân dùng thống nhất cho các trang có nhiều chế độ (kiểu trang Chia sẻ):
 * chữ thường, tab đang chọn đậm + gạch chân màu chủ đạo, tab còn lại chữ mờ; nằm trên một đường kẻ.
 * `rightSlot` là chỗ cho ô tìm / bộ lọc, nằm bên phải (xuống dòng dưới khi màn hẹp).
 * Điều khiển bằng bàn phím: mũi tên trái/phải, Home, End.
 */
export function UnderlineTabs<T extends string>({
  tabs,
  value,
  onChange,
  ariaLabel,
  rightSlot,
  className,
}: {
  tabs: readonly UnderlineTab<T>[];
  value: T;
  onChange: (id: T) => void;
  ariaLabel: string;
  rightSlot?: ReactNode;
  className?: string;
}) {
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
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card px-4",
        className,
      )}
    >
      <div
        role="tablist"
        aria-label={ariaLabel}
        className="flex max-w-full gap-6 overflow-x-auto overflow-y-hidden [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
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
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(tab.id)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={cn(
                "min-h-12 whitespace-nowrap border-b-[3px] px-1 text-sm font-medium",
                selected
                  ? "border-primary font-semibold text-primary"
                  : "border-transparent text-foreground/70 hover:text-foreground",
              )}
            >
              {tab.label}
              {tab.count != null && (
                <span className="ml-1.5 text-xs text-muted-foreground">
                  {tab.count}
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

/** Lớp cho hàng tab nằm TRONG khung (TabFrame): bỏ viền/bo riêng, chỉ còn đường kẻ dưới. */
export const TAB_BAR_IN_FRAME =
  "rounded-none border-x-0 border-t-0 bg-muted/40";

/**
 * Khung của một mục có tab: hàng tab ở đầu khung, nội dung của tab nằm ngay dưới trong CÙNG khung
 * (tab + tab content là một khối, không để hàng tab trôi riêng). Dùng cho mọi mục có tab trang
 * (xem docs/design-language.md › Tab).
 */
export function TabFrame({
  bar,
  children,
  contentClassName,
}: {
  bar?: ReactNode;
  children: ReactNode;
  contentClassName?: string;
}) {
  // overflow-clip (không phải hidden): vẫn bo góc nhưng không tạo vùng cuộn, nên phần tử `sticky` bên trong vẫn dính theo màn hình.
  return (
    <div className="overflow-clip rounded-lg border bg-card/40">
      {bar}
      <div
        role={bar ? "tabpanel" : undefined}
        className={cn("space-y-3 p-3 sm:p-4", contentClassName)}
      >
        {children}
      </div>
    </div>
  );
}
