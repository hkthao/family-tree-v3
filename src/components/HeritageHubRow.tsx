import { RowLeading } from "@/components/ui/row-leading";
import type { ReactNode } from "react";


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
  // Hai dòng như mọi danh sách: tên, rồi một dòng phụ gộp các ý, dài quá thì cắt.
  const sub = lines.filter(Boolean);
  return (
    <div className={`flex min-h-[64px] w-full min-w-0 items-center gap-3 px-3 py-2.5 ${className}`}>
      <RowLeading multiline={sub.length > 0} className={`grid size-10 shrink-0 place-items-center rounded-xl ${tones[tone]}`} aria-hidden="true">{icon}</RowLeading>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 break-words font-medium">{title}</span>
        {sub.length > 0 && (
          <span className="block truncate text-sm text-muted-foreground">
            {sub.map((line, index) => <span key={index}>{index > 0 && " · "}{line}</span>)}
          </span>
        )}
      </span>
      {children}
    </div>
  );
}
