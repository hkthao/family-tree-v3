import * as React from "react";

import { cn } from "@/lib/utils";

/** Chip nhỏ có dấu chọn tròn: rỗng khi chưa chọn, tô đặc khi đã chọn (cùng kiểu app Lịch). */
export const Chip = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { pressed: boolean }
>(({ pressed, className, children, ...props }, ref) => (
  <button ref={ref} type="button" aria-pressed={pressed} className={cn("filter-chip", className)} {...props}>
    <span className="filter-chip-dot" aria-hidden="true">
      <svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7" /></svg>
    </span>
    {children}
  </button>
));
Chip.displayName = "Chip";

/** Bộ lọc chọn một: điện thoại một dòng cuộn ngang, máy tính xuống dòng. */
export function FilterChips<T extends string>({ label, options, value, onChange, className }: {
  label: string;
  options: readonly { value: T; label: React.ReactNode; count?: React.ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={cn("filter-chips", className)}>
      {options.map((option) => (
        <Chip
          key={option.value || "all"}
          pressed={value === option.value}
          onClick={(event) => {
            onChange(option.value);
            event.currentTarget.scrollIntoView?.({ behavior: "smooth", inline: "nearest", block: "nearest" });
          }}
        >
          {option.label}
          {option.count !== undefined && <span className="filter-chip-count">{option.count}</span>}
        </Chip>
      ))}
    </div>
  );
}
