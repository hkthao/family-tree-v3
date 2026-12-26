/** Chỉ nhận đường dẫn nội bộ (bắt đầu "/" nhưng không "//") để chống open-redirect. */
export function safeNext(raw: string | null): string | null {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return null;
  return raw;
}
