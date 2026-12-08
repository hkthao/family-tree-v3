import { describe, expect, it } from "vitest";

import type { AdminCtx } from "../../../mcp-server/src/admin.ts";
import { ADMIN_OPS } from "../../../mcp-server/src/admin.ts";
import { MCP_ADMIN_TOOLS } from "../../../mcp-server/src/specs.ts";
import { contrastProblemTexts, createTheme, publishTheme } from "../../../mcp-server/src/themes.ts";

const ctx = (db: unknown) => ({ db, userId: "u", tokenId: "t" }) as unknown as AdminCtx;

describe("MCP chủ đề giao diện", () => {
  it("mọi tool admin_*_theme có spec và có hàm xử lý", () => {
    const names = MCP_ADMIN_TOOLS.filter((t) => /_theme/.test(t.name)).map((t) => t.name);
    expect(names).toHaveLength(8);
    for (const n of names) expect(ADMIN_OPS[n], n).toBeTypeOf("function");
    expect(MCP_ADMIN_TOOLS.filter((t) => /_theme/.test(t.name)).every((t) => t.needs === "admin")).toBe(true);
  });

  it("từ chối token lạ, giá trị CSS tuỳ ý, slug sai, lịch sai", async () => {
    const c = ctx({});
    const base = { slug: "noel", name: "Noel" };
    await expect(createTheme(c, { ...base, tokens: { light: { "evil": "0 0% 0%" } } })).rejects.toThrow(/không được phép/);
    await expect(createTheme(c, { ...base, tokens: { light: { background: "url(javascript:alert(1))" } } })).rejects.toThrow(/H S% L%/);
    await expect(createTheme(c, { slug: "Bad Slug", name: "x" })).rejects.toThrow(/slug/);
    await expect(createTheme(c, { ...base, schedule: [{ calendar: "lunar", from: { m: 13, d: 1 }, to: { m: 1, d: 1 } }] })).rejects.toThrow(/schedule/);
    await expect(createTheme(c, { ...base, schedule: [{ calendar: "x", from: { m: 1, d: 1 }, to: { m: 1, d: 2 } }] })).rejects.toThrow(/calendar/);
  });

  it("tạo nháp khi hợp lệ", async () => {
    let inserted: Record<string, unknown> | null = null;
    const db = { from: () => ({ insert: (v: Record<string, unknown>) => ((inserted = v), { select: () => ({ single: async () => ({ data: { id: "abc" }, error: null }) }) }) }) };
    const out = await createTheme(ctx(db), {
      slug: "noel",
      name: "Noel",
      schedule: [{ calendar: "solar", from: { m: 12, d: 20 }, to: { m: 12, d: 26 } }],
      tokens: { light: { background: "140 30% 95%", primary: "0 70% 40%" } },
    });
    expect(out).toMatch(/NHÁP/);
    expect(inserted).toMatchObject({ status: "draft", slug: "noel" });
  });

  it("báo tương phản thấp và chặn đăng", async () => {
    const low = { light: { foreground: "0 0% 60%", background: "0 0% 70%" } };
    expect(contrastProblemTexts(low)[0]).toMatch(/light: foreground \/ background/);
    expect(contrastProblemTexts({ light: { foreground: "0 0% 10%", background: "0 0% 95%" } })).toEqual([]);
    const row = { id: "00000000-0000-0000-0000-000000000001", slug: "x", name: "X", status: "draft", schedule: [], tokens: low };
    const db = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: row, error: null }) }) }) }) };
    await expect(publishTheme(ctx(db), { theme_id: row.id })).rejects.toThrow(/tương phản/);
  });
});
