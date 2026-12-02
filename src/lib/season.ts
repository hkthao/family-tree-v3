import { useSyncExternalStore } from "react";

import { lunarToSolarString, solarStringToLunar } from "@/lib/lunarDate";

/**
 * Giao diện theo mùa (hiện có: Tết). `auto` bật từ 20 tháng Chạp đến mùng 10 tháng Giêng (âm lịch);
 * `off` luôn tắt; `tet` ép bật để xem thử. Lưu theo thiết bị (localStorage), như lib/theme.ts.
 * Ghi `data-season="tet"` lên <html> để index.css đổi token màu (xem khối "Mùa Tết" trong index.css).
 * Plan: docs/plan-tet-2027.md › P1-A.
 */
export type SeasonMode = "auto" | "off" | "tet";

const KEY = "family-tree:season";
const listeners = new Set<() => void>();

const pad = (n: number) => String(n).padStart(2, "0");
const isoOf = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dayNumber = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
};

/** Mùa Tết theo ngày: 20/12 âm → 10/1 âm. */
export function isTetSeasonDate(date: Date): boolean {
  const l = solarStringToLunar(isoOf(date));
  if (!l || l.isLeap) return false;
  return (l.month === 12 && l.day >= 20) || (l.month === 1 && l.day <= 10);
}

/**
 * Số ngày tới mùng 1 Tết gần nhất sắp tới (0 = hôm nay là mùng 1; âm = đã qua mùng 1 trong mùa).
 * null khi không trong mùa Tết.
 */
export function daysToTet(date: Date): number | null {
  if (!isTetSeasonDate(date)) return null;
  const l = solarStringToLunar(isoOf(date))!;
  const tetYear = l.month === 12 ? l.year + 1 : l.year;
  const tet = lunarToSolarString({
    year: tetYear,
    month: 1,
    day: 1,
    isLeap: false,
  });
  return tet ? dayNumber(tet) - dayNumber(isoOf(date)) : null;
}

/** Số ngày tới mùng 1 Tết sắp tới (luôn có, kể cả ngoài mùa; 0 = hôm nay là mùng 1). */
export function daysUntilNextTet(date: Date): number | null {
  const l = solarStringToLunar(isoOf(date));
  if (!l) return null;
  const inSeason = daysToTet(date);
  if (inSeason !== null && inSeason >= 0) return inSeason;
  const tet = lunarToSolarString({
    year: l.year + 1,
    month: 1,
    day: 1,
    isLeap: false,
  });
  return tet ? dayNumber(tet) - dayNumber(isoOf(date)) : null;
}

/** 0 giờ sáng mùng 1 Tết sắp tới (= hết đêm Giao thừa), giờ máy người xem. null khi không tính được. */
export function nextTetStart(now: Date): Date | null {
  const days = daysUntilNextTet(now);
  if (days === null) return null;
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
}

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

/** Tách số mili giây còn lại thành ngày/giờ/phút/giây (âm → 0). */
export function splitCountdown(ms: number): CountdownParts {
  const total = Math.max(0, Math.floor(ms / 1000));
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  };
}

/**
 * Quản trị dòng họ có thể TẮT giao diện theo dịp (clans.season_theme = "off"): khi đó app và trang chia sẻ của họ
 * dùng giao diện mặc định, thắng cả lựa chọn "Luôn bật" của từng người. Đặt bởi ClanLayout / ClanSiteRoot theo dòng họ đang xem.
 */
export type ClanSeasonPolicy = "auto" | "off" | "tet";
let clanPolicy: ClanSeasonPolicy = "auto";

export function setClanSeasonPolicy(p: ClanSeasonPolicy | null | undefined) {
  const next: ClanSeasonPolicy = p === "off" || p === "tet" ? p : "auto";
  if (next === clanPolicy) return;
  clanPolicy = next;
  apply();
  for (const l of listeners) l();
}

/** Áp dụng chế độ cho một ngày: có bật giao diện Tết hay không. */
export function seasonActive(mode: SeasonMode, date: Date): boolean {
  if (clanPolicy === "off") return false;
  // Admin ép bật cho cả dòng họ: người xem (kể cả khách) đều thấy Tết; riêng ai tự chọn "Tắt" ở Tài khoản thì vẫn tắt được.
  if (clanPolicy === "tet" && mode !== "off") return true;
  if (mode === "tet") return true;
  if (mode === "off") return false;
  return isTetSeasonDate(date);
}

function read(): SeasonMode {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "auto" || v === "off" || v === "tet") return v;
  } catch {
    /* chế độ riêng tư */
  }
  return "auto";
}

let mode: SeasonMode = typeof window === "undefined" ? "auto" : read();

function apply() {
  if (typeof document === "undefined") return;
  if (seasonActive(mode, new Date()))
    document.documentElement.dataset.season = "tet";
  else delete document.documentElement.dataset.season;
}

export function initSeason() {
  apply();
}

export function getSeasonMode(): SeasonMode {
  return mode;
}

export function setSeasonMode(next: SeasonMode) {
  mode = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    /* ignore */
  }
  apply();
  for (const l of listeners) l();
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useSeasonMode(): SeasonMode {
  return useSyncExternalStore(subscribe, getSeasonMode, () => "auto");
}

function getClanPolicy(): ClanSeasonPolicy {
  return clanPolicy;
}

/** Trạng thái mùa Tết cho giao diện: có đang bật không + còn mấy ngày (null khi ép bật ngoài mùa). */
export function useTetSeason(): { active: boolean; days: number | null } {
  const m = useSeasonMode();
  // Đăng ký theo chính sách của dòng họ để đổi (admin tắt/bật) là giao diện cập nhật ngay.
  useSyncExternalStore(subscribe, getClanPolicy, () => "auto");
  const now = new Date();
  return { active: seasonActive(m, now), days: daysToTet(now) };
}
