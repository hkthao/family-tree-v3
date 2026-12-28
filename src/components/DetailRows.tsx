import type { ReactNode } from "react";

import { IconChevronRight } from "@/components/icons";
import { cn } from "@/lib/utils";

export interface DetailRowItem {
  icon: ReactNode;
  label: ReactNode;
  value: ReactNode;
  onClick?: () => void;
  href?: string;
}

/** Grouped detail rows with value alignment and separators under the label/value columns. */
export function DetailRows({ rows, className }: { rows: DetailRowItem[]; className?: string }) {
  const visibleRows = rows.filter(({ value }) => value !== null && value !== undefined && value !== false && value !== "");
  return (
    <div className={cn("overflow-hidden rounded-2xl bg-card px-4", className)}>
      {visibleRows.map((row, index) => {
        const content = (
          <>
            <span className="shrink-0 text-primary [&_svg]:size-[18px]">{row.icon}</span>
            <span className="flex-1 whitespace-nowrap text-foreground">{row.label}</span>
            <span className="min-w-0 break-words text-right">{row.value}</span>
            {(row.onClick || row.href) && <IconChevronRight className="size-4 shrink-0 text-muted-foreground" />}
          </>
        );
        const cls = cn(
          "relative flex min-h-12 w-full items-center gap-x-2.5 font-sans text-left text-[15px]",
          index > 0 && "before:absolute before:left-[30px] before:right-0 before:top-0 before:border-t before:border-border",
          (row.onClick || row.href) && "hover:text-primary",
        );
        if (row.href) return <a key={index} href={row.href} className={cls}>{content}</a>;
        if (row.onClick) return <button key={index} type="button" onClick={row.onClick} className={cls}>{content}</button>;
        return <div key={index} className={cls}>{content}</div>;
      })}
    </div>
  );
}
