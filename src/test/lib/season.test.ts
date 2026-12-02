import { describe, expect, it } from "vitest";

import {
  setClanSeasonPolicy,
  daysToTet,
  daysUntilNextTet,
  isTetSeasonDate,
  seasonActive,
} from "@/lib/season";

// Mùng 1 Tết Đinh Mùi = 6/2/2027 (thứ Bảy).
describe("season Tết", () => {
  it("trong mùa từ 20 Chạp đến mùng 10 tháng Giêng", () => {
    expect(isTetSeasonDate(new Date(2027, 0, 27))).toBe(true); // 20 tháng Chạp (tháng Chạp 29 ngày)
    expect(isTetSeasonDate(new Date(2027, 0, 26))).toBe(false); // 19 tháng Chạp
    expect(isTetSeasonDate(new Date(2027, 1, 15))).toBe(true); // mùng 10
    expect(isTetSeasonDate(new Date(2027, 1, 16))).toBe(false); // mùng 11
    expect(isTetSeasonDate(new Date(2026, 11, 2))).toBe(false);
  });
  it("đếm ngược tới mùng 1", () => {
    expect(daysToTet(new Date(2027, 0, 27))).toBe(10);
    expect(daysToTet(new Date(2027, 1, 6))).toBe(0);
    expect(daysToTet(new Date(2027, 1, 8))).toBe(-2);
    expect(daysToTet(new Date(2026, 11, 2))).toBeNull();
  });
  it("chế độ off/tet ghi đè auto", () => {
    const out = new Date(2026, 11, 2);
    expect(seasonActive("auto", out)).toBe(false);
    expect(seasonActive("tet", out)).toBe(true);
    expect(seasonActive("off", new Date(2027, 1, 6))).toBe(false);
  });
  it("đếm ngược tới Tết sắp tới kể cả ngoài mùa", () => {
    expect(daysUntilNextTet(new Date(2026, 11, 2))).toBe(66); // 2/12/2026 → 6/2/2027
    expect(daysUntilNextTet(new Date(2027, 1, 6))).toBe(0);
    expect(daysUntilNextTet(new Date(2027, 1, 20))).toBeGreaterThan(300); // sau Tết → Tết năm sau
  });
  it("admin dòng họ tắt giao diện theo dịp thì thắng cả chế độ ép bật", () => {
    const inSeason = new Date(2027, 1, 6);
    setClanSeasonPolicy("off");
    expect(seasonActive("auto", inSeason)).toBe(false);
    expect(seasonActive("tet", inSeason)).toBe(false);
    setClanSeasonPolicy("auto");
    expect(seasonActive("auto", inSeason)).toBe(true);
    setClanSeasonPolicy(undefined);
    expect(seasonActive("tet", new Date(2026, 11, 2))).toBe(true);
  });
  it("admin ép bật 'tet' cho cả họ: khách (chế độ auto) thấy Tết ngoài mùa; ai tự chọn Tắt vẫn tắt được; 'off' của họ vẫn thắng", () => {
    const out = new Date(2026, 11, 2);
    setClanSeasonPolicy("tet");
    expect(seasonActive("auto", out)).toBe(true);
    expect(seasonActive("off", out)).toBe(false);
    setClanSeasonPolicy("off");
    expect(seasonActive("tet", out)).toBe(false);
    setClanSeasonPolicy("auto");
    expect(seasonActive("auto", out)).toBe(false);
  });
});
