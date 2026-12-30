import type { ReactNode } from "react";

import { IconChevronRight } from "@/components/icons";

/** Compact row shared by heritage, resting place, and facility lists. */
export function HeritageHubRow({
  icon,
  tone = "rose",
  title,
  lines = [],
  children,
  className = "",
}: {
  icon: ReactNode;
  tone?: "rose" | "amber" | "green" | "blue";
  title: ReactNode;
  lines?: ReactNode[];
  children?: ReactNode;
  className?: string;
}) {
  const tones = {
    rose: "bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300",
    amber: "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300",
    green: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300",
    blue: "bg-sky-100 text-sky-800 dark:bg-sky-950/50 dark:text-sky-300",
  };
  return (
    <div className={`flex min-h-[72px] min-w-0 items-center gap-3 px-3 py-2.5 ${className}`}>
      <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${tones[tone]}`} aria-hidden="true">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{title}</span>
        {lines.filter(Boolean).slice(0, 2).map((line, index) => (
          <span key={index} className="mt-0.5 line-clamp-2 break-words text-sm text-muted-foreground">{line}</span>
        ))}
      </span>
      {children}
      <IconChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    </div>
  );
}
