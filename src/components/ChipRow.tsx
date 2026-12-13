import type { ReactNode } from "react";

/**
 * Hàng chip cuối một dòng danh sách: luôn là dòng riêng, dồn phải, **một dòng** — hẹp quá thì cuộn ngang (ẩn thanh cuộn)
 * chứ không rớt thành 2–3 dòng. Dùng `ml-auto` ở phần tử đầu (không dùng justify-end) để khi tràn vẫn cuộn tới được chip
 * đầu tiên.
 */
export function ChipRow({ children }: { children: ReactNode }) {
  return (
    <div className="mt-2 flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&>*:first-child]:ml-auto [&>*]:shrink-0">
      {children}
    </div>
  );
}
