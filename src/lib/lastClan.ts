/** Dòng họ mở gần nhất trên máy này, để trang chung (Tài khoản, Trợ giúp…) giữ thanh tab dưới trỏ về đúng họ. */
const key = (userId: string) => `lastClanId:${userId}`;

export function rememberClan(userId: string, clanId: string) {
  try {
    localStorage.setItem(key(userId), clanId);
  } catch {
    // Trình duyệt chặn lưu trữ: chỉ mất thanh tab ở trang chung.
  }
}

export function lastClan(userId: string): string | null {
  try {
    return localStorage.getItem(key(userId));
  } catch {
    return null;
  }
}
