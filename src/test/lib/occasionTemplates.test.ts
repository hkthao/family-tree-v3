import { describe, expect, it } from "vitest";

import {
  addDays,
  dayChip,
  dayHeading,
  defaultAnchor,
  OCCASION_KINDS,
  OCCASION_TEMPLATES,
  templateItems,
  type Region,
} from "@/lib/occasions/templates";

describe("mẫu Lịch dịp lễ", () => {
  it("mọi mẫu hợp lệ: mốc trong khoảng DB cho phép, tên ≤ 200 ký tự, giờ đúng dạng", () => {
    for (const kind of OCCASION_KINDS) {
      const regions: (Region | null)[] = OCCASION_TEMPLATES[kind].regional
        ? ["bac", "trung", "nam"]
        : [null];
      for (const r of regions)
        for (const it of templateItems(kind, r)) {
          expect(it.offset).toBeGreaterThanOrEqual(-120);
          expect(it.offset).toBeLessThanOrEqual(120);
          expect(it.title.length).toBeGreaterThan(0);
          expect(it.title.length).toBeLessThanOrEqual(200);
          if (it.time) expect(it.time).toMatch(/^[0-2]\d:[0-5]\d$/);
        }
    }
  });
  it("Tết có đủ mốc chính ở cả 3 miền: tất niên, giao thừa, mùng 1, mùng 2, mùng 3", () => {
    for (const r of ["bac", "trung", "nam"] as Region[]) {
      const offs = new Set(templateItems("tet", r).map((x) => x.offset));
      for (const o of [-1, 0, 1, 2]) expect(offs.has(o)).toBe(true);
      expect(templateItems("tet", r).length).toBeGreaterThan(templateItems("tet", null).length - 1);
    }
    // Mỗi miền có việc riêng cộng thêm vào phần chung.
    expect(templateItems("tet", "bac").length).toBeGreaterThan(OCCASION_TEMPLATES.tet.items.length);
  });
  it("xếp theo mốc rồi giờ", () => {
    const list = templateItems("tet", "bac");
    for (let k = 1; k < list.length; k++) expect(list[k].offset).toBeGreaterThanOrEqual(list[k - 1].offset);
  });
  it("ngày chính gợi ý: mùng 1 Tết 2027 = 6/2/2027, Noel 25/12", () => {
    expect(defaultAnchor("tet", 2027)).toBe("2027-02-06");
    expect(defaultAnchor("noel", 2026)).toBe("2026-12-25");
    expect(defaultAnchor("gio", 2026)).toBeNull();
  });
  it("nhãn ngày của Tết", () => {
    expect(dayChip("tet", "2027-02-06", 0)).toBe("Mùng 1");
    expect(dayChip("tet", "2027-02-06", 2)).toBe("Mùng 3");
    expect(dayChip("tet", "2027-02-06", -1)).toBe("Giao thừa");
    expect(dayChip("tet", "2027-02-06", -7)).toMatch(/Chạp$/);
    expect(dayHeading("tet", "2027-02-06", 0)).toBe("Mùng 1 · Thứ Bảy 6/2");
    expect(dayChip("noel", "2026-12-25", -3)).toBe("T-3 · 22/12");
  });
  it("addDays qua tháng / năm", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
  });
});
