import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** Icon đầu MỌI tiêu đề thẻ/nhóm: vòng tròn màu chính, nét trắng. Sửa ở đây là đổi mọi thẻ. */
export function CardIcon({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span aria-hidden="true" className={cn("grid size-7 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground [&>svg]:size-[18px] [&>svg]:text-current", className)}>
      {children}
    </span>
  );
}
