/** Nhớ số đời và hướng cây người xem chọn lần trước (các tuỳ chọn khác nằm ở viewPrefs). */
export const ORIENTATION_KEY = "family-tree:tree-orientation";

export function readSaved(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeSaved(key: string, value: string | number): void {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    /* chế độ riêng tư — bỏ qua */
  }
}

/** Số đời đã nhớ (0 = tất cả) nếu nằm trong các mức cho phép, không thì `fallback`. */
export function readSavedDepth<T extends number>(
  key: string,
  allowed: readonly number[],
  fallback: T,
): T {
  const raw = readSaved(key);
  return raw !== null && allowed.includes(Number(raw))
    ? (Number(raw) as T)
    : fallback;
}
