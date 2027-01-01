import type { ButtonHTMLAttributes, ReactNode } from "react";

import { cn } from "@/lib/utils";

/** Hàng thao tác trong FormSection: icon, tên, dòng giải thích. Cả hàng bấm được. */
export function ActionRow({ icon, label, note, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & {
  icon?: ReactNode;
  label: ReactNode;
  note?: ReactNode;
}) {
  return (
    <button
      type="button"
      className={cn(
        "flex min-h-[52px] w-full items-start gap-2.5 px-4 py-2 text-left text-base text-primary hover:bg-hover disabled:opacity-50 [&>svg]:size-5 [&>svg]:shrink-0 [&>svg]:mt-0.5",
        className,
      )}
      {...props}
    >
      {icon}
      <span className="min-w-0">
        <span className="block">{label}</span>
        {note && <span className="block text-[13px] text-muted-foreground">{note}</span>}
      </span>
    </button>
  );
}
