import { useContext } from "react";

import { TabSlotContext } from "@/components/ui/tabSlotContext";

/** Đặt ở đầu một dòng công cụ: máy tính thì hàng tab của TabFrame nhảy vào đây, cùng dòng với các ô. */
export function TabSlot() {
  const claim = useContext(TabSlotContext);
  return claim ? <div ref={claim} className="w-max max-w-full shrink-0 empty:hidden" /> : null;
}
