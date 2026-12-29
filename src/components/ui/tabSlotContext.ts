import { createContext } from "react";

/** Máy tính: ô tìm kiếm trong TabFrame "nhận" hàng tab về cùng hàng với nó qua ref này; null = không nhận. */
export const TabSlotContext = createContext<((el: HTMLElement | null) => void) | null>(null);
