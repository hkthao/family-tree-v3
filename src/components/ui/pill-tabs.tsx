import type { ReactNode } from "react";

import { cn, formatBadge } from "@/lib/utils";

/** Kiểu viên thuốc dùng chung cho thanh tab trên đầu trang và thanh tab dưới đáy (bản vẽ OThanhDuoi). */
export const PILL_TRACK = "rounded-full border bg-card p-1";

export const PILL_ITEM =
  "relative flex h-12 min-w-0 items-center justify-center gap-[7px] whitespace-nowrap !rounded-full text-[16px] outline-none focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";

/** Màu chữ của mục; nền mục đang chọn do nơi dùng vẽ (nền tĩnh hoặc nền trượt). */
export const pillTone = (active: boolean) =>
  active ? "font-semibold text-primary" : "text-muted-foreground hover:text-foreground";

/**
 * Ruột của một mục tab: icon, chữ và số đếm. `iconOnly` thì chữ chỉ còn cho trình đọc màn hình
 * (`iconOnlyClassName` giới hạn việc thu chữ theo cỡ màn, vd chỉ trên điện thoại).
 */
export function PillTabBody({ icon, label, count, active, iconOnlyClassName }: {
  icon?: ReactNode;
  label: ReactNode;
  count?: number;
  active: boolean;
  iconOnlyClassName?: string;
}) {
  // Mục chỉ còn icon thì số đếm bám góc icon; ở góc cả ô nó trôi ra xa, không biết của tab nào.
  const byIcon = active || !icon || !iconOnlyClassName
    ? undefined
    : iconOnlyClassName === "sr-only"
      ? "right-auto left-[calc(50%+4px)] top-0.5"
      : "max-lg:right-auto max-lg:left-[calc(50%+4px)] max-lg:top-0.5";
  return (
    <>
      {icon && (
        <span className="inline-flex size-[24px] shrink-0 items-center justify-center [&>svg]:size-[24px]" aria-hidden="true">
          {icon}
        </span>
      )}
      <span className={cn("min-w-0 truncate", !active && iconOnlyClassName)}>{label}</span>
      {count !== undefined && (
        <>
          {/* Tab đang chọn: số đếm ở góc trên phải của viên thuốc, khỏi đè chữ. */}
          <span
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute -top-1 right-0 min-w-[18px] rounded-full px-1 text-center text-[11px] font-semibold leading-[18px] tabular-nums",
              active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
              byIcon,
            )}
          >
            {formatBadge(count)}
          </span>
          <span className="sr-only">{formatBadge(count)}</span>
        </>
      )}
    </>
  );
}
