/**
 * Julian ↔ Gregorian cho ngày dương trong GEDCOM-VN (SPEC §6.4).
 *
 * QUY ƯỚC LƯU TRỮ CỦA APP: cột `date` trước 15/10/1582 chứa chữ số của lịch **Julian** (đúng như sử liệu và như
 * thư viện âm lịch trả về), từ 15/10/1582 trở đi là Gregorian. Đã kiểm trên prod (06/12/2026): 12/12 ngày đủ
 * ngày trước 1582 của các dòng họ lịch sử khớp ngày âm đã lưu khi đọc là Julian, 0/12 khi đọc là Gregorian.
 */
import type { DateValue } from "gedcom-vn";

/** JDN của 15/10/1582 Gregorian — ngày đầu tiên của lịch Gregorian. */
export const GREGORIAN_START_JDN = 2299161;

const floor = Math.floor;

export function gregorianToJdn(y: number, m: number, d: number): number {
  const a = floor((14 - m) / 12);
  const yy = y + 4800 - a;
  const mm = m + 12 * a - 3;
  return d + floor((153 * mm + 2) / 5) + 365 * yy + floor(yy / 4) - floor(yy / 100) + floor(yy / 400) - 32045;
}

export function julianToJdn(y: number, m: number, d: number): number {
  const a = floor((14 - m) / 12);
  const yy = y + 4800 - a;
  const mm = m + 12 * a - 3;
  return d + floor((153 * mm + 2) / 5) + 365 * yy + floor(yy / 4) - 32083;
}

function fromJdn(jdn: number, gregorian: boolean): [number, number, number] {
  let b = 0;
  let c: number;
  if (gregorian) {
    const a = jdn + 32044;
    b = floor((4 * a + 3) / 146097);
    c = a - floor((146097 * b) / 4);
  } else {
    c = jdn + 32082;
  }
  const d = floor((4 * c + 3) / 1461);
  const e = c - floor((1461 * d) / 4);
  const m = floor((5 * e + 2) / 153);
  return [100 * b + d - 4800 + floor(m / 10), m + 3 - 12 * floor(m / 10), e - floor((153 * m + 2) / 5) + 1];
}

export const jdnToGregorian = (jdn: number) => fromJdn(jdn, true);
export const jdnToJulian = (jdn: number) => fromJdn(jdn, false);

/**
 * Giá trị đã lưu (chữ số `y-m-d` theo quy ước trên) → lịch cần ghi ra tệp.
 * Trước 15/10/1582 → "julian". Năm/tháng thiếu ngày: xét theo thành phần đang có; tháng 10/1582 thiếu ngày thì để Gregorian.
 */
export function storedCalendar(y: number, m?: number, d?: number): "julian" | "gregorian" {
  if (y < 1582) return "julian";
  if (y > 1582) return "gregorian";
  if (m === undefined) return "gregorian"; // cả năm 1582: chung chung, giữ mặc định
  if (m < 10) return "julian";
  if (m === 10 && d !== undefined && d < 15) return "julian";
  return "gregorian";
}

/**
 * Ngày trong tệp (kèm lịch của nó) → chữ số cần lưu theo quy ước của app.
 * Chỉ ngày đủ năm-tháng-ngày mới cần đổi; thiếu ngày thì chữ số giữ nguyên (không có gì để quy đổi).
 */
export function toStored(v: Pick<DateValue, "year" | "month" | "day" | "calendar">): { year: number; month?: number; day?: number } | null {
  if (!v.year || v.year <= 0) return null;
  if (!v.month || !v.day) return { year: v.year, ...(v.month ? { month: v.month } : {}) };
  const jdn = v.calendar === "julian" ? julianToJdn(v.year, v.month, v.day) : gregorianToJdn(v.year, v.month, v.day);
  const [year, month, day] = jdn < GREGORIAN_START_JDN ? jdnToJulian(jdn) : jdnToGregorian(jdn);
  return { year, month, day };
}
