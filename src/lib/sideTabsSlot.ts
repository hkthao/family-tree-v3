/** Phần tử trong cột phụ nhận tab của trang; `SideColumn` gắn vào, `useSideTabsSlot` đọc ra. */
let current: HTMLElement | null = null;
const listeners = new Set<() => void>();

export const sideTabsSlot = {
  set(el: HTMLElement | null) {
    if (el === current) return;
    current = el;
    listeners.forEach((fn) => fn());
  },
  get: () => current,
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => void listeners.delete(fn);
  },
};
