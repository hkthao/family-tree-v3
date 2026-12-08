import { describe, expect, it } from "vitest";

import { BUILTIN_THEMES } from "@/lib/themes/builtin";
import { resolveTheme } from "@/lib/themes/resolve";
import { activeRange, inRange } from "@/lib/themes/schedule";
import {
  hslContrast,
  sanitizeTokens,
  themeToCss,
  validateTokens,
} from "@/lib/themes/tokens";
import type { Theme } from "@/lib/themes/types";
import { solarStringToLunar } from "@/lib/lunarDate";

const mk = (over: Partial<Theme> & Pick<Theme, "slug">): Theme => ({
  id: over.slug,
  name: over.slug,
  status: "published",
  priority: 0,
  schedule: [],
  tokens: { light: {}, dark: {} },
  slots: {},
  greeting: {},
  countdown: {},
  version: 1,
  ...over,
});
const D = (y: number, m: number, d: number) => new Date(y, m - 1, d);

const noel = mk({
  slug: "noel",
  schedule: [
    {
      calendar: "solar",
      from: { m: 12, d: 20 },
      to: { m: 12, d: 26 },
      repeat: "yearly",
    },
  ],
});
const tet = BUILTIN_THEMES[0];
const tao = mk({
  slug: "ong-tao",
  priority: 10,
  schedule: [
    {
      calendar: "lunar",
      from: { m: 12, d: 22 },
      to: { m: 12, d: 23 },
      repeat: "yearly",
    },
  ],
});
const giaothua = mk({
  slug: "giao-thua",
  priority: 20,
  schedule: [
    {
      calendar: "lunar",
      from: { m: 12, d: 30 },
      to: { m: 1, d: 1 },
      repeat: "yearly",
    },
  ],
});

describe("lịch bật chủ đề", () => {
  it("khoảng dương lặp hằng năm", () => {
    expect(inRange(noel.schedule[0], D(2026, 12, 20))).toBe(true);
    expect(inRange(noel.schedule[0], D(2026, 12, 26))).toBe(true);
    expect(inRange(noel.schedule[0], D(2026, 12, 27))).toBe(false);
    expect(inRange(noel.schedule[0], D(2027, 7, 1))).toBe(false);
  });
  it("khoảng âm vắt qua cuối năm (20/12 → 10/1), khớp mùa Tết hiện có", () => {
    // Mùng 1 Tết Đinh Mùi = 06/02/2027
    expect(solarStringToLunar("2027-02-06")).toMatchObject({
      month: 1,
      day: 1,
    });
    expect(inRange(tet.schedule[0], D(2027, 2, 6))).toBe(true);
    expect(inRange(tet.schedule[0], D(2027, 2, 15))).toBe(true); // mùng 10
    expect(inRange(tet.schedule[0], D(2027, 2, 16))).toBe(false); // 11 tháng Giêng
    expect(inRange(tet.schedule[0], D(2027, 5, 1))).toBe(false);
  });
  it("khoảng có năm cụ thể + once chỉ chạy đúng năm đó", () => {
    const once = {
      calendar: "solar" as const,
      from: { y: 2026, m: 12, d: 1 },
      to: { y: 2026, m: 12, d: 5 },
      repeat: "once" as const,
    };
    expect(inRange(once, D(2026, 12, 3))).toBe(true);
    expect(inRange(once, D(2027, 12, 3))).toBe(false);
  });
  it("nhiều khoảng: lấy khoảng ngắn nhất đang trúng", () => {
    const r = activeRange(
      [
        { calendar: "solar", from: { m: 12, d: 1 }, to: { m: 12, d: 31 } },
        { calendar: "solar", from: { m: 12, d: 20 }, to: { m: 12, d: 22 } },
      ],
      D(2026, 12, 21),
    );
    expect(r?.from.d).toBe(20);
  });
});

describe("resolveTheme (bảng quyết định)", () => {
  const all = [noel, tet, tao, giaothua];
  it("tắt → mặc định, bất kể ngày", () => {
    expect(resolveTheme({ mode: "off" }, all, D(2027, 2, 6))).toBeNull();
  });
  it("tự động: ngoài mọi khoảng ngày → mặc định", () => {
    expect(resolveTheme({ mode: "auto" }, all, D(2026, 7, 1))).toBeNull();
  });
  it("tự động: Noel trong 20–26/12 dương", () => {
    expect(resolveTheme({ mode: "auto" }, all, D(2026, 12, 25))?.slug).toBe(
      "noel",
    );
  });
  it("tự động: trong mùa Tết, hết khoảng ngày tự về mặc định sau mùng 10", () => {
    expect(resolveTheme({ mode: "auto" }, all, D(2027, 2, 10))?.slug).toBe(
      "tet",
    );
    expect(resolveTheme({ mode: "auto" }, all, D(2027, 2, 16))).toBeNull();
  });
  it("chồng lấn: Ông Công Ông Táo (22–23 Chạp) thắng Tết; Giao thừa thắng cả hai", () => {
    // 23/12 âm Đinh Mùi ≈ 30/01/2027 hoặc 31/01/2027 tuỳ tháng đủ/thiếu: tìm ngày âm 23/12 bằng thư viện lịch âm.
    const cand = [D(2027, 1, 29), D(2027, 1, 30), D(2027, 1, 31)].find((d) => {
      const l = solarStringToLunar(
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`,
      );
      return l?.month === 12 && l.day === 23;
    });
    expect(cand).toBeDefined();
    expect(resolveTheme({ mode: "auto" }, all, cand!)?.slug).toBe("ong-tao");
    // Mùng 1 Tết: Giao thừa (30 Chạp → mùng 1) thắng Tết
    expect(resolveTheme({ mode: "auto" }, all, D(2027, 2, 6))?.slug).toBe(
      "giao-thua",
    );
  });
  it("hoà ưu tiên → khoảng ngắn hơn thắng", () => {
    const a = mk({
      slug: "a",
      schedule: [
        { calendar: "solar", from: { m: 12, d: 1 }, to: { m: 12, d: 31 } },
      ],
    });
    const b = mk({
      slug: "b",
      schedule: [
        { calendar: "solar", from: { m: 12, d: 20 }, to: { m: 12, d: 22 } },
      ],
    });
    expect(resolveTheme({ mode: "auto" }, [a, b], D(2026, 12, 21))?.slug).toBe(
      "b",
    );
  });
  it("cố định: dùng chủ đề đã chọn bất kể lịch; không còn đăng thì mặc định", () => {
    expect(
      resolveTheme({ mode: "fixed", themeId: "noel" }, all, D(2026, 7, 1))
        ?.slug,
    ).toBe("noel");
    expect(
      resolveTheme(
        { mode: "fixed", themeId: "noel" },
        [{ ...noel, status: "archived" }],
        D(2026, 12, 25),
      ),
    ).toBeNull();
    expect(
      resolveTheme(
        { mode: "fixed", themeId: "khong-co" },
        all,
        D(2026, 12, 25),
      ),
    ).toBeNull();
  });
  it("chủ đề nháp / lưu trữ không bao giờ được chọn tự động", () => {
    expect(
      resolveTheme(
        { mode: "auto" },
        [{ ...noel, status: "draft" }],
        D(2026, 12, 25),
      ),
    ).toBeNull();
  });
});

describe("token và CSS", () => {
  it("bỏ token lạ và giá trị không phải HSL", () => {
    expect(
      sanitizeTokens({
        primary: "0 68% 38%",
        evil: "0 0% 0%",
        accent: "red; background:url(x)",
      }),
    ).toEqual({ primary: "0 68% 38%" });
  });
  it("validateTokens báo lỗi cụ thể", () => {
    expect(
      validateTokens({
        light: { primary: "javascript:alert(1)", zzz: "0 0% 0%" },
        sepia: {},
      }),
    ).toHaveLength(3);
    expect(
      validateTokens({ light: { primary: "0 68% 38%" }, dark: {} }),
    ).toEqual([]);
  });
  it("themeToCss sinh luật sáng + tối, bỏ slug xấu", () => {
    const css = themeToCss(tet);
    expect(css).toContain('html[data-theme="tet"]{--background:38 28% 89%;');
    expect(css).toContain('html.dark[data-theme="tet"]{--background:0 16% 8%;');
    expect(themeToCss({ slug: 'x"] body{', tokens: tet.tokens })).toBe("");
  });
  it("độ tương phản: chữ tối trên nền sáng đạt, hai màu gần nhau không", () => {
    expect(hslContrast("0 0% 10%", "0 0% 98%")!).toBeGreaterThan(7);
    expect(hslContrast("0 0% 50%", "0 0% 55%")!).toBeLessThan(2);
    expect(hslContrast("bad", "0 0% 0%")).toBeNull();
  });
});

describe("chủ đề mùa Tết 2026–27 (scripts/themes/seed-2026-27.json)", async () => {
  const { readFileSync } = await import("node:fs");
  const { validateTokens, hslContrast } = await import("@/lib/themes/tokens");
  const seed = JSON.parse(readFileSync("scripts/themes/seed-2026-27.json", "utf8")) as Array<
    Record<string, unknown> & { slug: string; tokens: never; schedule: never; priority: number; name: string }
  >;
  const themes = [
    ...seed.map((s, i) => ({
      id: `seed-${i}`,
      slug: s.slug,
      name: s.name,
      status: "published" as const,
      priority: s.priority,
      schedule: s.schedule,
      tokens: s.tokens,
      slots: {},
      greeting: {},
      countdown: {},
      version: 1,
    })),
    ...BUILTIN_THEMES,
  ];
  const at = (y: number, m: number, d: number) =>
    resolveTheme({ mode: "auto" }, themes, new Date(y, m - 1, d))?.slug ?? null;

  it("token hợp lệ và chữ/nền đạt tương phản 4.5:1", () => {
    for (const s of seed) {
      expect(validateTokens(s.tokens), s.slug).toEqual([]);
      for (const scheme of ["light", "dark"] as const) {
        const m = (s.tokens as Record<string, Record<string, string>>)[scheme];
        if (m["primary-foreground"] && m.primary)
          expect(hslContrast(m["primary-foreground"], m.primary)!, `${s.slug} ${scheme}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("đúng chủ đề theo ngày", () => {
    expect(at(2026, 12, 19)).toBeNull();
    expect(at(2026, 12, 20)).toBe("noel");
    expect(at(2026, 12, 26)).toBe("noel");
    expect(at(2026, 12, 27)).toBeNull();
    expect(at(2027, 1, 27)).toBe("tet"); // 20 tháng Chạp
    expect(at(2027, 1, 28)).toBe("tet");
    expect(at(2027, 1, 29)).toBe("ong-cong-ong-tao"); // 22 Chạp
    expect(at(2027, 1, 30)).toBe("ong-cong-ong-tao"); // 23 Chạp
    expect(at(2027, 1, 31)).toBe("tet");
    expect(at(2027, 2, 4)).toBe("tet");
    expect(at(2027, 2, 5)).toBe("giao-thua"); // 29 Chạp (ngày cuối tháng Chạp thiếu)
    expect(at(2027, 2, 6)).toBe("giao-thua"); // mùng 1
    expect(at(2027, 2, 7)).toBe("tet");
    expect(at(2027, 2, 15)).toBe("tet");
    expect(at(2027, 2, 16)).toBeNull();
  });
});

describe("planApplyNow", async () => {
  const { planApplyNow } = await import("@/lib/themes/applyNow");
  const mk = (id: string, priority: number, schedule: Theme["schedule"], status: Theme["status"] = "published"): Theme => ({
    id, slug: id, name: id, status, priority, schedule, tokens: {}, slots: {}, greeting: {}, countdown: {}, version: 1,
  });
  const range = (from: [number, number, number], to: [number, number, number]) => ({
    calendar: "solar" as const,
    from: { y: from[0], m: from[1], d: from[2] },
    to: { y: to[0], m: to[1], d: to[2] },
    repeat: "once" as const,
  });
  const today = new Date(2027, 0, 29);

  it("chưa trong lịch → thêm khoảng 7 ngày từ hôm nay", () => {
    const plan = planApplyNow(mk("a", 0, []), [], today);
    expect(plan.addedRange?.from).toEqual({ y: 2027, m: 1, d: 29 });
    expect(plan.addedRange?.to).toEqual({ y: 2027, m: 2, d: 4 });
    expect(plan.raisedPriority).toBe(false);
  });
  it("đang trong lịch và không đối thủ → không đổi gì", () => {
    const self = mk("a", 0, [range([2027, 1, 1], [2027, 1, 31])]);
    const plan = planApplyNow(self, [], today);
    expect(plan.addedRange).toBeNull();
    expect(plan.priority).toBe(0);
  });
  it("đối thủ đang chạy ưu tiên cao → nâng lên trên; nháp / hết hạn không tính", () => {
    const self = mk("a", 0, []);
    const rivals = [
      mk("tet", 0, [range([2027, 1, 27], [2027, 2, 15])]),
      mk("tao", 50, [range([2027, 1, 29], [2027, 1, 30])]),
      mk("nhap", 90, [range([2027, 1, 29], [2027, 1, 30])], "draft"),
      mk("het", 80, [range([2026, 1, 1], [2026, 1, 2])]),
    ];
    const plan = planApplyNow(self, rivals, today);
    expect(plan.priority).toBe(51);
    expect(plan.raisedPriority).toBe(true);
    const th = [{ ...self, priority: plan.priority, schedule: plan.schedule }, ...rivals];
    expect(resolveTheme({ mode: "auto" }, th, today)?.slug).toBe("a");
  });
});

describe("planApplyDefault", async () => {
  const { planApplyDefault } = await import("@/lib/themes/applyNow");
  const mk = (id: string, schedule: Theme["schedule"], status: Theme["status"] = "published"): Theme => ({
    id, slug: id, name: id, status, priority: 0, schedule, tokens: {}, slots: {}, greeting: {}, countdown: {}, version: 1,
  });
  const r = (a: [number, number, number], b: [number, number, number]) => ({
    calendar: "solar" as const, from: { y: a[0], m: a[1], d: a[2] }, to: { y: b[0], m: b[1], d: b[2] }, repeat: "once" as const,
  });
  const today = new Date(2027, 0, 29);

  it("cắt khoảng đang chạy tới hôm qua; bỏ khoảng bắt đầu hôm nay; sau đó không còn chủ đề nào chạy", () => {
    const themes = [mk("tet", [r([2027, 1, 27], [2027, 2, 15])]), mk("tao", [r([2027, 1, 29], [2027, 1, 30])]), mk("nhap", [r([2027, 1, 1], [2027, 2, 1])], "draft")];
    const plan = planApplyDefault(themes, today);
    expect(plan.map((c) => c.themeId).sort()).toEqual(["tao", "tet"]);
    expect(plan.find((c) => c.themeId === "tet")!.schedule[0].to).toEqual({ y: 2027, m: 1, d: 28 });
    expect(plan.find((c) => c.themeId === "tao")!.schedule).toEqual([]);
    const after = themes.map((t) => ({ ...t, schedule: plan.find((c) => c.themeId === t.id)?.schedule ?? t.schedule }));
    expect(resolveTheme({ mode: "auto" }, after, today)).toBeNull();
  });
  it("khoảng lặp hằng năm không cắt được → gỡ về Nháp", () => {
    const yearly = { calendar: "lunar" as const, from: { m: 12, d: 20 }, to: { m: 1, d: 10 }, repeat: "yearly" as const };
    expect(planApplyDefault([mk("tet", [yearly])], today)[0].unpublish).toBe(true);
  });
});
