import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function FieldIcon({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "pointer-events-none shrink-0 [&>svg]:size-[20px]",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function SelectChevron({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={cn("pointer-events-none shrink-0 text-muted-foreground", className)}>
      <svg className="size-[14px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="m8 9 4-4 4 4M8 15l4 4 4-4" />
      </svg>
    </span>
  );
}
