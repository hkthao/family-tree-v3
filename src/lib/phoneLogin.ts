/** Mở ngăn kéo "Đăng nhập trên điện thoại" từ bất cứ đâu (menu tài khoản đóng ngay sau khi bấm nên không tự giữ được). */
let open = false;
const listeners = new Set<() => void>();

export const phoneLogin = {
  set(next: boolean) {
    open = next;
    listeners.forEach((fn) => fn());
  },
  get: () => open,
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => void listeners.delete(fn);
  },
};
