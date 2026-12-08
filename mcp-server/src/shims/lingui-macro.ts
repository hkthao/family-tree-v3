/**
 * Thay `@lingui/core/macro` (macro biên dịch của Lingui chỉ chạy được trong Vite/Babel) cho bản server: dòng thời gian và
 * sổ PDF dựng bằng tiếng Việt gốc, nên `t` ghép chuỗi tại chỗ còn `msg` trả mô tả thông điệp {id, message}.
 */
const join = (strings: TemplateStringsArray, values: unknown[]) => strings.reduce((out, s, i) => out + s + (i < values.length ? String(values[i]) : ""), "");

export function t(strings: TemplateStringsArray | { message?: string; id?: string }, ...values: unknown[]): string {
  if (Array.isArray(strings)) return join(strings as unknown as TemplateStringsArray, values);
  const d = strings as { message?: string; id?: string };
  return d.message ?? d.id ?? "";
}

export function msg(strings: TemplateStringsArray | { message?: string; id?: string }, ...values: unknown[]) {
  const message = Array.isArray(strings) ? join(strings as unknown as TemplateStringsArray, values) : ((strings as { message?: string; id?: string }).message ?? (strings as { id?: string }).id ?? "");
  return { id: message, message };
}
