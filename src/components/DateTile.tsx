import { t } from "@lingui/core/macro";

import { cn } from "@/lib/utils";

/** Ô tờ lịch (như app Lịch): tháng trên dải màu chính, số ngày to bên dưới. */
export function DateTile({ day, month, className }: { day: number; month: number; className?: string }) {
  return (
    <span className={cn("flex min-h-10 min-w-7 shrink-0 flex-col items-center overflow-hidden rounded-[6px] border bg-card leading-tight text-foreground", className)}>
      <small className="self-stretch whitespace-nowrap bg-primary px-0.5 pb-0.5 pt-[3px] text-center text-[10px] font-bold leading-[1.2] text-primary-foreground">
        {t`Th ${month}`}
      </small>
      <strong className="flex flex-1 items-center pb-[3px] pt-0.5 text-base font-bold tabular-nums">{day}</strong>
    </span>
  );
}
