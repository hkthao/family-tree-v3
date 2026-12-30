/** Mở hộp "Tài khoản" / "Đổi mật khẩu" giữa màn hình từ bất cứ đâu (menu tài khoản đóng ngay sau khi bấm nên không tự giữ được). */
export type AccountDialog = "account" | "password";

let current: AccountDialog | null = null;
const listeners = new Set<() => void>();

export const accountDialog = {
  set(next: AccountDialog | null) {
    current = next;
    listeners.forEach((fn) => fn());
  },
  get: () => current,
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => void listeners.delete(fn);
  },
};
