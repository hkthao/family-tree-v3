import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Hàng chip cuối một dòng danh sách: luôn là dòng riêng, dồn phải, **một dòng** — hẹp quá thì cuộn ngang (ẩn thanh cuộn)
 * chứ không rớt thành 2–3 dòng. `align="start"`: canh trái theo cột chữ (bản vẽ bảng tin). Dùng `ml-auto` ở phần tử đầu (không dùng justify-end) để khi tràn vẫn cuộn tới được chip
 * đầu tiên.
 */
export function ChipRow({ children, align = "end" }: { children: ReactNode; align?: "start" | "end" }) {
  return (
    <div className={cn("mt-2 flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&>*]:shrink-0", align === "end" && "[&>*:first-child]:ml-auto")}>
      {children}
    </div>
  );
}
