import type { ButtonHTMLAttributes } from "react";

import { IconX } from "@/components/icons";
import { cn } from "@/lib/utils";

/** Nút × trong ô chọn: vùng chạm 44px nhưng vòng hover chỉ 30px, không tràn ra ngoài khung ô. */
export function ClearButton({ className, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cn("group absolute top-1/2 grid size-11 shrink-0 -translate-y-1/2 place-items-center text-muted-foreground focus-visible:outline-none", className)}
      {...props}
    >
      <span className="grid size-[30px] place-items-center rounded-full group-hover:bg-hover group-hover:text-foreground group-focus-visible:outline group-focus-visible:outline-2 group-focus-visible:outline-ring">
        <IconX className="size-4" />
      </span>
    </button>
  );
}
