/**
 * Hình nền có sẵn trong bản build (tranh thật từ Wikimedia Commons / ảnh Tết CC0 — nguồn ở docs/credits.md và public/tet/CREDITS.md):
 * file ở public/backgrounds/<id>-{light,dark}-{lg,sm}.webp. Từ giai đoạn 2 của chủ đề, hình nền thuộc về CHỦ ĐỀ
 * (clans.theme_background chọn trong số nền của chủ đề); người dùng không còn tự chọn nền riêng.
 */
export const BUILTIN_BACKGROUNDS = [
  "nui-suong",
  "son-thuy",
  "tung-nui",
  "truc",
  "sen",
  "mai",
  "tet-hoa-dao",
  "tet-hoa-mai",
  "tet-cau-doi",
  "tet-mam-ngu-qua",
  "tet-banh-chung",
  "tet-sum-hop",
] as const;

export type BuiltinBackgroundId = (typeof BUILTIN_BACKGROUNDS)[number];

export const isBuiltinBackground = (id: string): id is BuiltinBackgroundId =>
  (BUILTIN_BACKGROUNDS as readonly string[]).includes(id);

/** Tiết kiệm dữ liệu / tương phản cao → không tải tranh. */
export function backgroundSuppressed(): boolean {
  if (typeof window === "undefined") return true;
  const conn = (
    navigator as Navigator & { connection?: { saveData?: boolean } }
  ).connection;
  return (
    !!conn?.saveData ||
    !!window.matchMedia?.("(prefers-contrast: more)").matches
  );
}

export function backgroundUrl(
  id: BuiltinBackgroundId,
  dark: boolean,
  desktop: boolean,
): string {
  return `/backgrounds/${id}-${dark ? "dark" : "light"}-${desktop ? "lg" : "sm"}.webp`;
}
