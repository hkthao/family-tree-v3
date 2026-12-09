import { t } from "@lingui/core/macro";

import { formatDateOnly } from "@/lib/formatDate";
import { formatCanChiShort, formatLunarDate, getCanChiForSolarDate, solarStringToLunar } from "@/lib/lunarDate";
import type { UpcomingEvent } from "@/lib/upcomingEvents";

/**
 * Mã ổn định của một sự kiện / ngày giỗ để đặt trong đường dẫn: `<loại>~<id nguồn>` (không kèm ngày, vì ngày đổi mỗi năm).
 * Khoá của UpcomingEvent có dạng `loại:id:yyyy-mm-dd`.
 */
export function eventRef(ev: Pick<UpcomingEvent, "key">): string {
  const parts = ev.key.split(":");
  return `${parts[0]}~${parts.slice(1, -1).join(":")}`;
}

/** Lần diễn ra gần nhất của mã `ref` trong danh sách đã sắp theo ngày. */
export function findEventByRef(events: UpcomingEvent[], ref: string): UpcomingEvent | null {
  return events.find((e) => eventRef(e) === ref) ?? null;
}

/** Các dòng ngày hiển thị: dương lịch, âm lịch, can chi, còn mấy ngày. */
export function eventDateLines(ev: UpcomingEvent): string[] {
  const lines: string[] = [];
  const solar = formatDateOnly(ev.date) ?? ev.date;
  lines.push(t`${solar} (dương lịch)`);
  const lunar = formatLunarDate(solarStringToLunar(ev.date));
  if (lunar) lines.push(lunar);
  const cc = getCanChiForSolarDate(ev.date);
  if (cc) lines.push(formatCanChiShort(cc));
  lines.push(ev.daysUntil === 0 ? t`Hôm nay` : ev.daysUntil === 1 ? t`Ngày mai` : t`Còn ${ev.daysUntil} ngày`);
  return lines;
}

/** Bỏ dấu + hạ chữ thường để tìm không phân biệt dấu. */
export const foldVi = (v: string) =>
  v
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase();
