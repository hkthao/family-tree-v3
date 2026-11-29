/**
 * Màu thẻ theo vai trong cây (người xem tự chọn, lưu trên thiết bị) + chế độ tô đường nối.
 *  - Con trai / con gái: người cùng huyết thống.
 *  - Con dâu / con rể: người về làm dâu/rể (không thuộc huyết thống).
 * Ô trống = dùng màu mặc định của giao diện (sáng/tối tự đổi).
 */
export type CardRole = "son" | "daughter" | "daughterInLaw" | "sonInLaw";
export type CardColors = Partial<Record<CardRole, string>>;

export const CARD_COLORS_KEY = "family-tree:card-colors";
export const LINK_MODE_KEY = "family-tree:link-mode";

export const CARD_ROLES: CardRole[] = ["son", "daughter", "daughterInLaw", "sonInLaw"];

const HEX = /^#[0-9a-f]{6}$/i;

export function readCardColors(): CardColors {
  try {
    const raw = JSON.parse(localStorage.getItem(CARD_COLORS_KEY) ?? "{}") as Record<string, unknown>;
    const out: CardColors = {};
    for (const r of CARD_ROLES) {
      const v = raw[r];
      if (typeof v === "string" && HEX.test(v)) out[r] = v.toLowerCase();
    }
    return out;
  } catch {
    return {};
  }
}

export function writeCardColors(c: CardColors): void {
  try {
    localStorage.setItem(CARD_COLORS_KEY, JSON.stringify(c));
  } catch {
    /* private mode — ignore */
  }
}

/** "gender": đường nối tô theo giới người con (như trước). "branch": mỗi gia đình (cặp cha mẹ) một màu để các nhánh không lẫn. */
export type LinkMode = "gender" | "branch";
export function readLinkMode(): LinkMode {
  try {
    return localStorage.getItem(LINK_MODE_KEY) === "gender" ? "gender" : "branch";
  } catch {
    return "branch";
  }
}
export function writeLinkMode(m: LinkMode): void {
  try {
    localStorage.setItem(LINK_MODE_KEY, m);
  } catch {
    /* ignore */
  }
}

/** Vai của một người trong cây. gender: "M" | "F" | khác; inLaw: không thuộc huyết thống. */
export function cardRole(gender: string | undefined, inLaw: boolean): CardRole {
  const female = gender === "F";
  if (inLaw) return female ? "daughterInLaw" : "sonInLaw";
  return female ? "daughter" : "son";
}

/** Màu chữ dễ đọc (đen/trắng ấm) trên nền hex cho trước, theo độ sáng tương đối. */
export function readableTextOn(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const lin = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const L = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  return L > 0.35 ? "#292019" : "#FBF7F0";
}

/** Bảng màu gợi ý (đủ khác nhau, chữ vẫn đọc được). */
export const CARD_COLOR_PRESETS = [
  "#f1e8d3", "#f0d9cc", "#dbeafe", "#fce7f3", "#dcfce7", "#fef3c7",
  "#e9d5ff", "#cffafe", "#fecaca", "#d6d3d1", "#2e211b", "#4b1e1b",
];

/** Màu đường nối theo gia đình: 10 sắc rõ nhau, có bản sáng/tối. */
const BRANCH_LIGHT = ["#B8862A", "#9B3535", "#2F6F8F", "#4F7F3A", "#7A4FA3", "#C2602A", "#1F7A6B", "#A33F7A", "#5A6B2E", "#6B4F3A"];
const BRANCH_DARK = ["#D4A94A", "#E07A7A", "#6FB3D6", "#8CC26B", "#B58AE0", "#E8975A", "#5CC4B2", "#E07AB5", "#B7C46B", "#C9A68A"];

function hash(s: string): number {
  // FNV-1a + trộn cuối để khoá gần giống nhau (id tuần tự) vẫn rơi vào ô màu khác nhau.
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  return h >>> 0;
}

export function branchColor(familyKey: string, dark: boolean): string {
  const pal = dark ? BRANCH_DARK : BRANCH_LIGHT;
  return pal[hash(familyKey) % pal.length];
}

/** Tô nền thẻ + đổi màu chữ cho dễ đọc theo vai; chưa chọn màu thì trả về mặc định của giao diện. */
export function applyCardColor(cardG: Element, colors: CardColors, role: CardRole): void {
  const rect = cardG.querySelector<SVGElement>(".card-body rect");
  const texts = cardG.querySelectorAll<SVGElement>(".card-text text, .card-text tspan");
  const hex = colors[role];
  if (!hex) {
    rect?.style.removeProperty("fill");
    texts.forEach((el) => el.style.removeProperty("fill"));
    return;
  }
  rect?.style.setProperty("fill", hex);
  const tc = readableTextOn(hex);
  texts.forEach((el) => el.style.setProperty("fill", tc));
}

/** Màu đường nối cha/mẹ → con theo chế độ: giới người con, hoặc mỗi gia đình (cặp cha mẹ) một màu. */
export function linkColor(opts: {
  mode: LinkMode;
  dark: boolean;
  childGender: string | undefined;
  /** Khoá gia đình: id cha + id mẹ (hoặc id người đứng đầu cặp). */
  familyKey: string;
}): string {
  if (opts.mode === "branch") return branchColor(opts.familyKey, opts.dark);
  const MALE = opts.dark ? "#D4A94A" : "#B8862A";
  const FEMALE = opts.dark ? "#D99A8C" : "#C27B6A";
  return opts.childGender === "F" ? FEMALE : MALE;
}
