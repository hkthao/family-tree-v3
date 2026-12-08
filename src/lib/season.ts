import { lunarToSolarString, solarStringToLunar } from "@/lib/lunarDate";
import { TET_FAMILY, useActiveTheme } from "@/lib/themes/runtime";

/**
 * Tiện ích ngày Tết (âm lịch) cho đếm ngược và lịch Tết. Việc CHỌN chủ đề nào đang chạy nằm ở lib/themes (resolveTheme,
 * runtime); `useTetSeason` chỉ cho biết chủ đề Tết có đang chạy không.
 */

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

/** Trạng thái mùa Tết cho giao diện: chủ đề đang chạy có phải Tết không + còn mấy ngày (null ngoài mùa). */
export function useTetSeason(): { active: boolean; days: number | null } {
  const theme = useActiveTheme();
  return { active: !!theme && TET_FAMILY.includes(theme.slug), days: daysToTet(new Date()) };
}
