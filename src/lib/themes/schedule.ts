import { solarStringToLunar } from "@/lib/lunarDate";

import type { ScheduleRange } from "./types";

const pad = (n: number) => String(n).padStart(2, "0");
const isoOf = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const key = (y: number, m: number, d: number) => y * 10000 + m * 100 + d;
const ord = (m: number, d: number) => m * 100 + d;

/** Ngày `date` theo lịch của khoảng (dương hoặc âm); null khi không tính được hoặc rơi vào tháng nhuận âm. */
function dateIn(
  calendar: "solar" | "lunar",
  date: Date,
): { y: number; m: number; d: number } | null {
  if (calendar === "solar")
    return { y: date.getFullYear(), m: date.getMonth() + 1, d: date.getDate() };
  const l = solarStringToLunar(isoOf(date));
  if (!l || l.isLeap) return null;
  return { y: l.year, m: l.month, d: l.day };
}

/** Ngày `date` có nằm trong khoảng này không (hỗ trợ khoảng vắt qua cuối năm, vd. âm 20/12 → 10/1). */
export function inRange(range: ScheduleRange, date: Date): boolean {
  const cur = dateIn(range.calendar, date);
  if (!cur) return false;
  const { from, to } = range;
  // Có đủ năm ở cả hai đầu và không đặt lặp hằng năm → chỉ chạy đúng khoảng đó.
  if (from.y != null && to.y != null && range.repeat !== "yearly") {
    const k = key(cur.y, cur.m, cur.d);
    return k >= key(from.y, from.m, from.d) && k <= key(to.y, to.m, to.d);
  }
  const c = ord(cur.m, cur.d);
  const a = ord(from.m, from.d);
  const b = ord(to.m, to.d);
  return a <= b ? c >= a && c <= b : c >= a || c <= b;
}

/** Độ dài xấp xỉ của khoảng (ngày), để khoảng ngắn hơn thắng khi hoà ưu tiên. Mỗi tháng tính 30 ngày. */
export function spanDays(range: ScheduleRange): number {
  const a = range.from.m * 30 + range.from.d;
  const b = range.to.m * 30 + range.to.d;
  return ((b - a + 360) % 360) + 1;
}

/** Khoảng đang hiệu lực của `ranges` tại `date` (khoảng ngắn nhất nếu nhiều khoảng cùng trúng), hoặc null. */
export function activeRange(
  ranges: ScheduleRange[],
  date: Date,
): ScheduleRange | null {
  let best: ScheduleRange | null = null;
  for (const r of ranges) {
    if (!inRange(r, date)) continue;
    if (!best || spanDays(r) < spanDays(best)) best = r;
  }
  return best;
}
