import { describe, expect, it } from "vitest";

import { describeDay } from "@/lib/almanac";
import {
  chiOfCanChi,
  hourCanChi,
  isGoodHourChi,
  lunarToSolarChecked,
  quoteOfDay,
  QUOTES,
  dayNumber,
  yearCanChi,
  festivalShort,
} from "@/lib/calendarView";

describe("calendarView", () => {
  it("con giáp của ngày", () => {
    expect(chiOfCanChi("Tân Dậu")).toEqual({ chi: "Dậu", animal: "Gà" });
    expect(chiOfCanChi("Giáp Tý")?.animal).toBe("Chuột");
    expect(chiOfCanChi("xyz")).toBeNull();
  });

  it("giờ can chi: ngày Giáp bắt đầu giờ Tý bằng Giáp Tý, 23h cũng là giờ Tý", () => {
    expect(hourCanChi("Giáp Tý", 0)?.name).toBe("Giáp Tý");
    expect(hourCanChi("Giáp Tý", 23)?.name).toBe("Giáp Tý");
    expect(hourCanChi("Giáp Tý", 1)?.name).toBe("Ất Sửu");
    expect(hourCanChi("Giáp Tý", 9.5)?.chi).toBe("Tỵ");
    // Ngày Kỷ: giờ Tý là Giáp Tý (Giáp/Kỷ khởi Giáp Tý), ngày Ất: Bính Tý.
    expect(hourCanChi("Kỷ Mão", 0)?.name).toBe("Giáp Tý");
    expect(hourCanChi("Ất Sửu", 0)?.name).toBe("Bính Tý");
    expect(hourCanChi("???", 5)).toBeNull();
  });

  it("giờ hoàng đạo khớp danh sách của ngày", () => {
    const info = describeDay("2026-12-13")!;
    const goodChi = info.aus.goodHours.map((h) => h.split(" (")[0]);
    expect(goodChi.length).toBe(6);
    for (const c of goodChi) expect(isGoodHourChi(info, c)).toBe(true);
    const bad = info.aus.badHours.map((h) => h.split(" (")[0]);
    for (const c of bad) expect(isGoodHourChi(info, c)).toBe(false);
  });

  it("câu trong ngày: ổn định theo ngày, ngày liền nhau khác nhau", () => {
    expect(quoteOfDay("2026-12-13")).toEqual(quoteOfDay("2026-12-13"));
    expect(quoteOfDay("2026-12-13").text).not.toBe(quoteOfDay("2026-12-14").text);
    expect(quoteOfDay("1969-12-31")).toBeTruthy(); // ngày trước 1970 không làm chỉ số âm
    expect(new Set(QUOTES.map((q) => q.text)).size).toBe(QUOTES.length);
    expect(dayNumber("1970-01-02")).toBe(1);
  });

  it("đổi âm → dương có kiểm tra", () => {
    // Mùng 1 Tết Đinh Mùi = 6/2/2027.
    expect(lunarToSolarChecked({ day: 1, month: 1, year: 2027, isLeap: false })).toBe("2027-02-06");
    // Tháng nhuận không tồn tại → từ chối.
    expect(lunarToSolarChecked({ day: 1, month: 1, year: 2027, isLeap: true })).toBeNull();
    expect(lunarToSolarChecked({ day: 31, month: 1, year: 2027, isLeap: false })).toBeNull();
    expect(lunarToSolarChecked({ day: 0, month: 1, year: 2027, isLeap: false })).toBeNull();
  });

  it("năm can chi và nhãn lễ ngắn", () => {
    expect(yearCanChi(2027)).toBe("Đinh Mùi");
    expect(festivalShort("giao-thua", "Tất niên · Giao thừa")).toBe("Giao Thừa");
    expect(festivalShort("khong-co", "Lễ A · Lễ Dài")).toBe("Lễ Dài");
  });
});
