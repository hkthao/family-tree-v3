import type { Theme, ThemeScheme, ThemeTokenMap } from "./types";

/**
 * Danh sách token màu CHO PHÉP (khớp CHECK `theme_tokens_valid` trong DB): admin chỉ chỉnh được các token này, giá trị là HSL
 * "H S% L%" — không nhận chuỗi CSS tuỳ ý nên không chèn được CSS/JS.
 */
export const THEME_TOKEN_NAMES = [
  "background",
  "foreground",
  "card",
  "card-foreground",
  "popover",
  "popover-foreground",
  "primary",
  "primary-foreground",
  "secondary",
  "secondary-foreground",
  "muted",
  "muted-foreground",
  "accent",
  "accent-foreground",
  "destructive",
  "destructive-foreground",
  "border",
  "input",
  "ring",
  "gold",
] as const;

const NAME_SET = new Set<string>(THEME_TOKEN_NAMES);
const HSL = /^\d{1,3}(\.\d+)? \d{1,3}(\.\d+)?% \d{1,3}(\.\d+)?%$/;
const SLUG = /^[a-z0-9][a-z0-9-]{1,40}$/;

export const isValidTokenValue = (v: unknown): v is string =>
  typeof v === "string" && HSL.test(v);
export const isValidThemeSlug = (v: unknown): v is string =>
  typeof v === "string" && SLUG.test(v);

/** Giữ lại đúng các token hợp lệ (bỏ tên lạ / giá trị sai). */
export function sanitizeTokens(input: unknown): ThemeTokenMap {
  const out: ThemeTokenMap = {};
  if (!input || typeof input !== "object") return out;
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (NAME_SET.has(k) && isValidTokenValue(v)) out[k] = v;
  }
  return out;
}

/** Hợp lệ hoàn toàn (dùng cho màn quản trị: báo lỗi thay vì lặng lẽ bỏ). */
export function validateTokens(input: unknown): string[] {
  const errors: string[] = [];
  if (!input || typeof input !== "object") return ["tokens phải là đối tượng"];
  for (const [scheme, map] of Object.entries(
    input as Record<string, unknown>,
  )) {
    if (scheme !== "light" && scheme !== "dark") {
      errors.push(`chế độ "${scheme}" không hợp lệ`);
      continue;
    }
    if (!map || typeof map !== "object") {
      errors.push(`${scheme}: phải là đối tượng`);
      continue;
    }
    for (const [k, v] of Object.entries(map as Record<string, unknown>)) {
      if (!NAME_SET.has(k))
        errors.push(`${scheme}: token "${k}" không được phép`);
      else if (!isValidTokenValue(v))
        errors.push(`${scheme}: giá trị của "${k}" phải dạng "H S% L%"`);
    }
  }
  return errors;
}

const rule = (selector: string, map: ThemeTokenMap | undefined) => {
  if (!map) return "";
  const decl = Object.entries(map)
    .map(([k, v]) => `--${k}:${v};`)
    .join("");
  return decl ? `${selector}{${decl}}` : "";
};

/**
 * CSS của một chủ đề: `html[data-theme="slug"]` cho sáng, `html.dark[data-theme="slug"]` cho tối (chỉ token đã kiểm định).
 * Đặt chuỗi này vào một thẻ <style> rồi gán data-theme lên <html>; đổi sáng/tối không phải áp lại.
 */
export function themeToCss(theme: Pick<Theme, "slug" | "tokens">): string {
  if (!isValidThemeSlug(theme.slug)) return "";
  const sel = `html[data-theme="${theme.slug}"]`;
  const light = sanitizeTokens(theme.tokens.light);
  const dark = sanitizeTokens(theme.tokens.dark);
  return rule(sel, light) + rule(`html.dark[data-theme="${theme.slug}"]`, dark);
}

/** Độ tương phản WCAG giữa hai màu HSL "H S% L%" (dùng kiểm khi admin đăng chủ đề). */
export function hslContrast(a: string, b: string): number | null {
  const lum = (v: string) => {
    if (!isValidTokenValue(v)) return null;
    const [h, s, l] = v.replace(/%/g, "").split(" ").map(Number);
    const S = s / 100;
    const L = l / 100;
    const c = (1 - Math.abs(2 * L - 1)) * S;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = L - c / 2;
    const [r1, g1, b1] =
      h < 60
        ? [c, x, 0]
        : h < 120
          ? [x, c, 0]
          : h < 180
            ? [0, c, x]
            : h < 240
              ? [0, x, c]
              : h < 300
                ? [x, 0, c]
                : [c, 0, x];
    const f = (n: number) => {
      const u = n + m;
      return u <= 0.03928 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * f(r1) + 0.7152 * f(g1) + 0.0722 * f(b1);
  };
  const la = lum(a);
  const lb = lum(b);
  if (la === null || lb === null) return null;
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}


/** Cặp (chữ, nền) phải đạt tương phản AA khi cả hai cùng được chủ đề đặt. */
export const CONTRAST_PAIRS: [string, string][] = [
  ["foreground", "background"],
  ["card-foreground", "card"],
  ["primary-foreground", "primary"],
  ["muted-foreground", "muted"],
];

export interface ContrastProblem {
  scheme: ThemeScheme;
  fg: string;
  bg: string;
  ratio: number;
}

/** Các cặp chữ/nền chưa đạt 4.5:1 (chỉ xét cặp mà chủ đề đặt đủ cả hai). Dùng chung cho màn quản trị, MCP và nút "Áp dụng ngay". */
export function contrastProblems(
  tokens: Partial<Record<ThemeScheme, ThemeTokenMap>>,
): ContrastProblem[] {
  const out: ContrastProblem[] = [];
  for (const scheme of ["light", "dark"] as const) {
    const m = tokens[scheme];
    if (!m) continue;
    for (const [fg, bg] of CONTRAST_PAIRS) {
      if (!m[fg] || !m[bg]) continue;
      const ratio = hslContrast(m[fg], m[bg]);
      if (ratio != null && ratio < 4.5) out.push({ scheme, fg, bg, ratio });
    }
  }
  return out;
}
