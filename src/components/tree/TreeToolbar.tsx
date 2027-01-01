import { TabSlot } from "@/components/ui/TabSlot";
import type { ReactNode } from "react";

/**
 * Nhóm nút cạnh ô chọn người. Máy tính: mọi nút cùng cỡ ở mọi kiểu cây, để đổi tab thì ô chọn và nút đứng yên.
 * Chỉ đặt cỡ cho nút con trực tiếp (hoặc bọc một lớp), không lan vào hộp thoại mở ra từ nút.
 */
export function TreeActions({ children, className = "flex" }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`${className} shrink-0 items-center gap-2 [&_button]:rounded-full [&_button]:bg-card [&_button]:whitespace-nowrap [&_button:hover]:bg-hover sm:[&>button]:h-11 sm:[&>button]:w-[120px] sm:[&>button]:min-h-0 sm:[&>div>button]:h-11 sm:[&>div>button]:w-[120px] sm:[&>div>button]:min-h-0`}
    >
      {children}
    </div>
  );
}

/** Hàng đầu của mọi kiểu cây: ô chọn người + nhóm nút. */
export function TreeToolbar({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="print-hide flex items-center gap-2 lg:flex-wrap">
      <TabSlot />
      <div className="min-w-0 flex-1 lg:min-w-[15rem]">{children}</div>
      {actions}
    </div>
  );
}
