import { useContext, type ReactNode } from "react";

import { InSidePanelContext } from "@/components/panel/context";
import { TabSlotContext } from "@/components/ui/tabSlotContext";

/**
 * Ô tìm kiếm của trang có tab: trên máy tính (hàng tab ≤ 3 mục) nhận hàng tab về đứng cùng hàng, còn lại chỉ là ô tìm.
 */
export function SearchWithTabs({ children }: { children: ReactNode }) {
  const tabSlot = useContext(TabSlotContext);
  const inPanel = useContext(InSidePanelContext);
  if (!tabSlot || inPanel) return <>{children}</>;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div ref={tabSlot} className="w-max max-w-full shrink-0 empty:hidden" />
      <div className="min-w-[13rem] flex-1">{children}</div>
    </div>
  );
}
