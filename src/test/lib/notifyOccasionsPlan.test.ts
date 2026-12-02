import { describe, expect, it } from "vitest";

import { addDaysIso, buildPushPlans, vnToday } from "../../../supabase/functions/notify-occasions/plan";

describe("notify-occasions (phần tính)", () => {
  it("ngày VN = UTC+7: 20:00 VN hôm nay vẫn là hôm nay, 17:30 UTC (00:30 VN) đã sang hôm sau", () => {
    expect(vnToday(new Date("2027-02-05T13:00:00Z"))).toBe("2027-02-05");
    expect(vnToday(new Date("2027-02-05T17:30:00Z"))).toBe("2027-02-06");
  });
  it("addDaysIso qua tháng/năm", () => {
    expect(addDaysIso("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDaysIso("2027-03-01", -1)).toBe("2027-02-28");
  });
  it("gom việc theo (người, lịch): một thông báo, tiêu đề đúng số việc, khoá chống trùng theo ngày mai", () => {
    const mk = (title: string, userId = "u1", time: string | null = null) => ({ planId: "p1", planTitle: "Tết", clanId: "c1", title, time, userId });
    const out = buildPushPlans([mk("Dọn bàn thờ", "u1", "06:30"), mk("Mua hoa"), mk("Nấu cỗ"), mk("Việc người khác", "u2")], "2027-02-06", "https://app.example");
    expect(out).toHaveLength(2);
    const u1 = out.find((x) => x.userId === "u1")!;
    expect(u1.title).toBe("Mai bạn có 3 việc dịp lễ");
    expect(u1.eventKey).toBe("occasion:p1:2027-02-06");
    expect(u1.body).toContain("06:30 Dọn bàn thờ");
    expect(u1.body).toContain("và 1 việc khác");
    expect(u1.body.length).toBeLessThanOrEqual(90);
    expect(u1.url).toBe("https://app.example/clans/c1/dip-le?muc=lich");
    expect(out.find((x) => x.userId === "u2")!.title).toBe("Mai bạn có 1 việc dịp lễ");
  });
});
