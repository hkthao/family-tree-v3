import { useSyncExternalStore } from "react";

import { supabase } from "@/lib/supabase";
import { backgroundUrl, isBuiltinBackground } from "@/lib/background";
import {
  listPublishedThemeAssets,
  listPublishedThemes,
} from "@/lib/queries/themes";

import { BUILTIN_THEMES } from "./builtin";
import { resolveTheme } from "./resolve";
import { themeToCss } from "./tokens";
import type { ClanThemeChoice, Theme } from "./types";

/**
 * Chủ đề đang áp lên app (docs/plan-chu-de-giao-dien.md, giai đoạn 2). Một nơi duy nhất:
 *  - danh sách chủ đề ĐÃ ĐĂNG (cache localStorage; chưa tải được thì dùng chủ đề gốc trong bản build);
 *  - lựa chọn của dòng họ đang xem (ClanLayout / ClanSiteRoot đặt); ngoài dòng họ = Tự động theo lịch (như hành vi cũ);
 *  - công tắc trợ năng "tắt chủ đề trên thiết bị này".
 * Áp: một thẻ <style id="theme-css"> chứa token của MỌI chủ đề đã đăng theo `html[data-theme="slug"]`, và gán data-theme
 * (+ data-season="tet" cho phần trang trí Tết còn viết bằng CSS) lên <html>. Đổi sáng/tối không phải áp lại.
 */

/** Các chủ đề thuộc mùa Tết: dùng chung phần trang trí Tết viết bằng CSS (data-season="tet"), đếm ngược, lịch Tết. */
export const TET_FAMILY = ["tet", "ong-cong-ong-tao", "giao-thua"];

const CACHE_KEY = "family-tree:themes:v1";
const OFF_KEY = "family-tree:theme-off";

export type AssetMap = Record<
  string,
  { path: string; kind: string; themeId: string }
>;

interface State {
  themes: Theme[];
  assets: AssetMap;
  choice: ClanThemeChoice;
  /** Nền người quản trị dòng họ chọn: null = nền đầu tiên của chủ đề, "none" = không hình, hoặc khoá nền. */
  background: string | null;
  deviceOff: boolean;
  /** Đã tải được danh sách từ máy chủ chưa (chưa thì chủ đề cố định theo id chưa tìm thấy được). */
  loaded: boolean;
  /** Tăng mỗi lần đổi để useSyncExternalStore thấy snapshot mới. */
  rev: number;
}

const OFF_CHOICE: ClanThemeChoice = { mode: "off" };
/** Ngoài dòng họ (và trước khi biết dòng họ): Tự động theo lịch — giữ đúng hành vi cũ, trang công khai thấy Tết đúng dịp. */
const AUTO_CHOICE: ClanThemeChoice = { mode: "auto" };
const listeners = new Set<() => void>();

const safeGet = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const safeSet = (k: string, v: string | null) => {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch {
    /* chế độ riêng tư */
  }
};

function readJson<T>(k: string): T | null {
  const raw = safeGet(k);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function initialState(): State {
  const cached =
    typeof window === "undefined"
      ? null
      : readJson<{ themes: Theme[]; assets: AssetMap }>(CACHE_KEY);
  return {
    themes: cached?.themes?.length ? cached.themes : BUILTIN_THEMES,
    assets: cached?.assets ?? {},
    choice: AUTO_CHOICE,
    background: null,
    loaded: false,
    deviceOff: typeof window !== "undefined" && safeGet(OFF_KEY) === "1",
    rev: 0,
  };
}

let state: State = initialState();

export function getActiveTheme(now: Date = new Date()): Theme | null {
  if (state.deviceOff) return null;
  const hit = resolveTheme(state.choice, state.themes, now);
  // Dòng họ chọn cố định chủ đề Tết nhưng danh sách chưa tải (id máy chủ ≠ id chủ đề gốc): dùng Tết gốc, khỏi mất Tết lúc mới mở.
  if (!hit && state.choice.mode === "fixed" && !state.loaded)
    return state.themes.find((t) => t.slug === "tet") ?? null;
  return hit;
}

let styleEl: HTMLStyleElement | null = null;
function apply() {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (!styleEl) {
    styleEl = document.getElementById("theme-css") as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = "theme-css";
      document.head.appendChild(styleEl);
    }
  }
  const css = state.themes.map(themeToCss).join("");
  if (styleEl.textContent !== css) styleEl.textContent = css;
  const active = getActiveTheme();
  if (active) root.dataset.theme = active.slug;
  else delete root.dataset.theme;
  // Phần trang trí Tết (TetSections, banner…) vẫn viết bằng CSS theo data-season; chỉ bật khi chủ đề đang chạy thuộc mùa Tết (Tết, Ông Công Ông Táo, Giao thừa).
  if (active && TET_FAMILY.includes(active.slug)) root.dataset.season = "tet";
  else delete root.dataset.season;
}

function emit() {
  state = { ...state, rev: state.rev + 1 };
  apply();
  listeners.forEach((l) => l());
}

/** Áp lại theo ngày hiện tại (qua nửa đêm / mở lại tab mà trang không tải lại). */
export function reapplyThemes() {
  emit();
}

/** Gọi một lần khi khởi động: dọn khoá cũ, áp chủ đề từ cache rồi cập nhật từ máy chủ. */
export function initThemes() {
  // Khoá cũ: "off" của chủ đề theo thiết bị → công tắc trợ năng; hình nền riêng của từng người bị bỏ (gộp vào chủ đề).
  if (safeGet("family-tree:season") === "off") safeSet(OFF_KEY, "1");
  safeSet("family-tree:season", null);
  safeSet("family-tree:bg", null);
  state = initialState();
  apply();
  void refreshThemes();
  if (typeof document !== "undefined")
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") reapplyThemes();
    });
}

export async function refreshThemes(): Promise<void> {
  try {
    const [themes, assets] = await Promise.all([
      listPublishedThemes(),
      listPublishedThemeAssets(),
    ]);
    if (!themes.length) return;
    safeSet(CACHE_KEY, JSON.stringify({ themes, assets }));
    state = { ...state, themes, assets, loaded: true };
    emit();
  } catch {
    /* mất mạng: giữ cache / chủ đề gốc */
  }
}

/** Dòng họ đang xem đặt lựa chọn; null khi rời dòng họ (về giao diện mặc định). */
export function setClanThemeChoice(
  choice: {
    mode?: string | null;
    themeId?: string | null;
    background?: string | null;
  } | null,
) {
  const next: ClanThemeChoice = !choice
    ? AUTO_CHOICE
    : choice.mode === "fixed"
      ? { mode: "fixed", themeId: choice.themeId ?? null }
      : choice.mode === "off"
        ? OFF_CHOICE
        : { mode: "auto" };
  const bg = choice?.background ?? null;
  if (
    JSON.stringify(next) === JSON.stringify(state.choice) &&
    bg === state.background
  )
    return;
  state = { ...state, choice: next, background: bg };
  emit();
}

export function setThemeDeviceOff(off: boolean) {
  state = { ...state, deviceOff: off };
  safeSet(OFF_KEY, off ? "1" : null);
  emit();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const getRev = () => state.rev;

/** Chủ đề đang chạy (hoặc null = giao diện mặc định). */
export function useActiveTheme(): Theme | null {
  useSyncExternalStore(subscribe, getRev, () => 0);
  return getActiveTheme();
}
export function useDeviceThemeOff(): boolean {
  useSyncExternalStore(subscribe, getRev, () => 0);
  return state.deviceOff;
}
export function usePublishedThemes(): { themes: Theme[]; assets: AssetMap } {
  useSyncExternalStore(subscribe, getRev, () => 0);
  return { themes: state.themes, assets: state.assets };
}

export interface ThemeBackground {
  /** Khoá lưu vào clans.theme_background: id hình tải lên hoặc "builtin:<id>". */
  key: string;
  url: (dark: boolean, desktop: boolean) => string;
}

export const assetPublicUrl = (path: string): string =>
  supabase.storage.from("theme-assets").getPublicUrl(path).data.publicUrl;

/** Các nền của một chủ đề (hình tải lên + hình có sẵn trong bản build). */
export function themeBackgrounds(
  theme: Theme,
  assets: AssetMap,
): ThemeBackground[] {
  const raw = (
    theme.slots as { backgrounds?: { asset_id?: string; builtin?: string }[] }
  ).backgrounds;
  if (!Array.isArray(raw)) return [];
  const out: ThemeBackground[] = [];
  for (const b of raw) {
    if (b.builtin && isBuiltinBackground(b.builtin)) {
      const id = b.builtin;
      out.push({
        key: `builtin:${id}`,
        url: (dark, desktop) => backgroundUrl(id, dark, desktop),
      });
    } else if (b.asset_id && assets[b.asset_id]) {
      const url = assetPublicUrl(assets[b.asset_id].path);
      out.push({ key: b.asset_id, url: () => url });
    }
  }
  return out;
}

/**
 * Nền đang dùng: nền quản trị dòng họ đã chọn (còn trong chủ đề); "none" = không hình.
 * Chưa chọn: dùng hình ĐÃ TẢI LÊN đầu tiên của chủ đề (admin hệ thống đã tải hình thì chủ đề phải hiện hình). Hình có sẵn
 * trong bản build (nền Tết) chỉ hiện khi dòng họ tự chọn — giữ đúng hành vi cũ.
 */
export function pickBackground(
  theme: Theme | null,
  assets: AssetMap,
  chosen: string | null,
): ThemeBackground | null {
  if (!theme || chosen === "none") return null;
  const list = themeBackgrounds(theme, assets);
  if (chosen) return list.find((b) => b.key === chosen) ?? null;
  return list.find((b) => !b.key.startsWith("builtin:")) ?? null;
}

/**
 * Độ nổi của hình nền so với nội dung — cách các app chuyên nghiệp (iOS, Telegram, Notion) làm hình nền không lấn chữ:
 * phủ một lớp màu nền (dim) + làm mờ + giảm bão hoà, và CHỈNH THEO SÁNG/TỐI: nền tối cần phủ dày (hình rực dễ chói),
 * nền sáng chỉ phủ nhẹ (phủ dày làm hình nhạt như không có). Chủ đề chỉnh được qua slots.dim / blur / saturate
 * (kẹp trong khoảng an toàn để chữ luôn đủ tương phản; thẻ nội dung vẫn là nền đặc).
 */
export const BACKGROUND_DEFAULTS = {
  light: { dim: 0.4, blur: 3, saturate: 0.9 },
  dark: { dim: 0.82, blur: 6, saturate: 0.7 },
};

export function useActiveBackground(dark = false): {
  background: ThemeBackground | null;
  dim: number;
  blur: number;
  saturate: number;
} {
  useSyncExternalStore(subscribe, getRev, () => 0);
  const theme = getActiveTheme();
  const slots = (theme?.slots ?? {}) as {
    dim?: number;
    blur?: number;
    saturate?: number;
  };
  const d = BACKGROUND_DEFAULTS[dark ? "dark" : "light"];
  const num = (v: unknown, def: number, lo: number, hi: number) =>
    v != null && Number.isFinite(Number(v))
      ? Math.min(hi, Math.max(lo, Number(v)))
      : def;
  return {
    background: pickBackground(theme, state.assets, state.background),
    dim: num(slots.dim, d.dim, 0.2, 0.95),
    blur: num(slots.blur, d.blur, 0, 16),
    saturate: num(slots.saturate, d.saturate, 0.3, 1),
  };
}

/** Ảnh của chủ đề đang chạy ở ô `hero` (ảnh bìa trang chủ chia sẻ) hoặc `footer` (nền chân trang): URL công khai hoặc null. */
export function themeSlotUrl(
  theme: Theme | null,
  assets: AssetMap,
  kind: "hero" | "footer" | "corner",
): string | null {
  const slot = (
    theme?.slots as
      Record<string, { asset_id?: string } | undefined> | undefined
  )?.[kind];
  const a = slot?.asset_id ? assets[slot.asset_id] : undefined;
  return a ? assetPublicUrl(a.path) : null;
}

export function useThemeImages(): {
  theme: Theme | null;
  hero: string | null;
  /** Ảnh trang trí chân trang góc dưới TRÁI. */
  footer: string | null;
  /** Ảnh trang trí chân trang góc trên PHẢI. */
  corner: string | null;
} {
  useSyncExternalStore(subscribe, getRev, () => 0);
  const theme = getActiveTheme();
  return {
    theme,
    hero: themeSlotUrl(theme, state.assets, "hero"),
    footer: themeSlotUrl(theme, state.assets, "footer"),
    corner: themeSlotUrl(theme, state.assets, "corner"),
  };
}
