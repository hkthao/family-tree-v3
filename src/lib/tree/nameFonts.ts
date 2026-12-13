import { msg } from "@lingui/core/macro";
import { lazyAs } from "@/lib/i18n/lazy";

/** Font tên trên thẻ cây (2D + 3D). `family` đưa vào CSS / canvas. */
export const NAME_FONTS = lazyAs<readonly { id: string; label: string; family: string }[]>([
  { id: "default", label: msg`Mặc định của app`, family: '"Be Vietnam Pro"' },
  { id: "playfair", label: msg`Trang nhã (Playfair)`, family: '"Playfair Display"' },
  { id: "cormorant", label: msg`Cổ điển (Cormorant)`, family: '"Cormorant Garamond"' },
  { id: "charm", label: msg`Thư pháp (Charm)`, family: '"Charm"' },
  { id: "dancing", label: msg`Thư pháp (Dancing Script)`, family: '"Dancing Script"' },
]);

export const NAME_FONT_KEY = "family-tree:tree-name-font";

export function readNameFontId(): string {
  try {
    const v = localStorage.getItem(NAME_FONT_KEY);
    return NAME_FONTS.some((f) => f.id === v) ? (v as string) : "playfair";
  } catch {
    return "playfair";
  }
}

export function nameFontFamily(id: string): string {
  return (NAME_FONTS.find((f) => f.id === id) ?? NAME_FONTS[0]).family;
}
