/** Một chỗ trong cột phụ nhận nội dung của trang: `SideColumn` gắn phần tử vào, trang đọc ra rồi portal tới. */
function createSlot() {
  let current: HTMLElement | null = null;
  const listeners = new Set<() => void>();
  return {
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
}

/** Nút mở hướng dẫn của trang. */
export const sideGuideSlot = createSlot();
