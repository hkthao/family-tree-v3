import { describe, expect, it } from "vitest";

import { appReturnUrl, parseAppLinkRequest } from "@/lib/calendarAppLink";
import { buildCalendarPayload } from "../../../supabase/functions/_shared/calendarApi";

const q = (redirect_uri: string, state = "s".repeat(32)) =>
  new URLSearchParams({ redirect_uri, state });
const allowed = "https://lich.example.test";

describe("nối app Lịch", () => {
  it("chỉ nhận địa chỉ đã khai; máy cá nhân chỉ khi chạy dev", () => {
    expect(parseAppLinkRequest(q("https://lich.example.test/app/"), allowed, false)).not.toBeNull();
    expect(parseAppLinkRequest(q("http://localhost:5174/"), "", true)).not.toBeNull();
    for (const bad of [
      "http://localhost:5174/",
      "http://lich.example.test/",
      "https://lich.example.test.evil.test/",
      "https://a@lich.example.test/",
      "javascript:alert(1)",
      "",
    ])
      expect(parseAppLinkRequest(q(bad), allowed, false), bad).toBeNull();
    expect(parseAppLinkRequest(q("https://lich.example.test/", "ngan"), allowed, false)).toBeNull();
  });

  it("app máy tính: chỉ cổng tạm trên 127.0.0.1, đường dẫn gốc", () => {
    expect(parseAppLinkRequest(q("http://127.0.0.1:51234/"), "", false)).not.toBeNull();
    for (const bad of [
      "http://127.0.0.1/",
      "http://127.0.0.1:51234/khac",
      "http://localhost:51234/",
      "http://127.0.0.1.evil.test:51234/",
      "http://lan-host.test:51234/",
    ])
      expect(parseAppLinkRequest(q(bad), "", false), bad).toBeNull();
  });

  it("kết quả nằm sau dấu #, bỏ truy vấn và neo cũ của địa chỉ quay về", () => {
    const req = parseAppLinkRequest(q("https://lich.example.test/app/?a=1#b"), allowed, false)!;
    const url = appReturnUrl(req, { token: "lht_x", api: "https://db.test/api", clan: "Trần", clanId: "c1", role: "admin" });
    expect(url.startsWith("https://lich.example.test/app/#ket-noi&state=")).toBe(true);
    expect(new URLSearchParams(url.split("#ket-noi&")[1]).get("token")).toBe("lht_x");
  });

  it("API giữ ngày giỗ theo âm, sinh nhật kèm năm, có đời và chi", () => {
    const person = { id: "p1", full_name: "Nguyễn Văn A", generation: 3, branch_id: "b1", is_living: false, birth_date: null, birth_date_precision: null, death_anniv_lunar_month: 11, death_anniv_lunar_day: 18, death_anniv_lunar_is_leap: false };
    const out = buildCalendarPayload({
      clan: { id: "c1", name: "Trần", generation_offset: 1 },
      role: "viewer",
      persons: [person, { ...person, id: "p2", is_living: true, birth_date: "1990-03-05", branch_id: null, generation: null }, { ...person, id: "p3", is_living: true, birth_date: "1990-01-01", birth_date_precision: "year" }],
      branches: [{ id: "b1", name: "Chi 2" }],
      events: [{ id: "e1", title: "Một lần", date_solar: null, lunar_year: 2027, lunar_month: 2, lunar_day: 2, lunar_is_leap: false, is_yearly: false, created_at: "2026-01-01T00:00:00Z" }],
      appBaseUrl: "https://app.test",
    });
    expect(out.events[0]).toEqual({ id: "gio-p1", type: "gio", title: "Giỗ Nguyễn Văn A", calendar: "lunar", month: 11, day: 18, leap: false, yearly: true, generation: 2, branch: "Chi 2", url: "https://app.test/clans/c1/people/p1" });
    expect(out.events[1]).toMatchObject({ id: "birthday-p2", calendar: "solar", month: 3, day: 5, year: 1990 });
    expect(out.events.some((e) => e.id === "birthday-p3")).toBe(false);
    expect(out.events[2]).toMatchObject({ id: "event-e1", calendar: "lunar", year: 2027, yearly: false });
  });
});
