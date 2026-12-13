import { describe, expect, it } from "vitest";

import { ADMIN_OPS } from "../../../mcp-server/src/admin";
import {
  COMMUNITY_OPS,
  dgpSetRoles,
  dgpTree,
  dgpUpsert,
} from "../../../mcp-server/src/community";
import { MCP_ADMIN_TOOLS, toolsForScope } from "../../../mcp-server/src/specs";

const ctx = (rpc: (fn: string, args?: Record<string, unknown>) => unknown) =>
  ({
    db: {
      rpc: async (fn: string, args?: Record<string, unknown>) => ({
        data: rpc(fn, args),
        error: null,
      }),
    },
  }) as never;

describe("MCP Đại gia phả (admin_dgp_*)", () => {
  const specs = MCP_ADMIN_TOOLS.filter((t) =>
    t.name.startsWith("admin_dgp_"),
  ).map((t) => t.name);

  it("mỗi tool khai báo đều có hàm thực thi và ngược lại", () => {
    expect(new Set(specs)).toEqual(new Set(Object.keys(COMMUNITY_OPS)));
    for (const n of specs) expect(ADMIN_OPS[n]).toBeTypeOf("function");
  });

  it("chỉ gói admin thấy; gói write / read / propose không thấy", () => {
    for (const s of ["read", "propose", "write"] as const)
      expect(
        toolsForScope(s).some((t) => t.name.startsWith("admin_dgp_")),
      ).toBe(false);
    expect(
      toolsForScope("admin").filter((t) => t.name.startsWith("admin_dgp_"))
        .length,
    ).toBe(specs.length);
  });

  it("thao tác phá huỷ đều bắt buộc confirm + reason", () => {
    for (const n of [
      "admin_dgp_unlink",
      "admin_dgp_delete",
      "admin_dgp_merge",
    ]) {
      const t = MCP_ADMIN_TOOLS.find((x) => x.name === n)!;
      const req = (t.inputSchema as { required: string[] }).required;
      expect(req).toEqual(expect.arrayContaining(["confirm", "reason"]));
    }
  });

  it("dgpSetRoles giữ mục xoá vai trò và báo lỗi riêng từng mục", async () => {
    const items = [
      { key: "hb.au-co", role: null },
      { key: "sai", role: "vua" },
    ];
    const out = await dgpSetRoles(
      ctx((fn, args) => {
        expect(fn).toBe("community_admin_set_roles");
        expect(args).toEqual({ p_items: items });
        return {
          applied: 1,
          errors: [{ index: 1, key: "sai", error: "community_person_missing" }],
        };
      }),
      { items },
    );
    expect(out).toContain("Đã xử lý 1 mục.");
    expect(out).toContain("Mục 2 (sai)");
  });

  it("dgpUpsert: gửi đúng payload, báo lỗi từng nút và bảng khoá → id", async () => {
    let sent: Record<string, unknown> | undefined;
    const out = await dgpUpsert(
      ctx((fn, a) => {
        sent = { fn, ...a };
        return {
          created: 2,
          updated: 0,
          links: 1,
          ids: { a: "id-a", b: "id-b" },
          errors: [{ key: "c", error: "nút mới cần name" }],
        };
      }),
      { nodes: [{ key: "a", name: "A", gender: "M" }] },
    );
    expect(sent).toMatchObject({
      fn: "community_admin_upsert_nodes",
      p_lock: true,
    });
    expect(out).toContain("Tạo 2");
    expect(out).toContain("c: nút mới cần name");
    expect(out).toContain("a → id-a");
  });

  it("dgpUpsert từ chối mảng rỗng hoặc quá 500", async () => {
    await expect(
      dgpUpsert(
        ctx(() => ({})),
        { nodes: [] },
      ),
    ).rejects.toThrow();
    await expect(
      dgpUpsert(
        ctx(() => ({})),
        { nodes: new Array(501).fill({ key: "x" }) },
      ),
    ).rejects.toThrow();
  });

  it("dgpTree dựng cây thụt lề có vợ/chồng và con", async () => {
    const A = "11111111-1111-4111-8111-111111111111";
    const B = "22222222-2222-4222-8222-222222222222";
    const C = "33333333-3333-4333-8333-333333333333";
    const p = (id: string, n: string, g: "M" | "F") => ({
      id,
      full_name: n,
      gender: g,
      birth_year: null,
      death_year: null,
      birth_place: null,
      source: "x",
      children_count: 0,
      parent_count: 0,
    });
    const out = await dgpTree(
      ctx(() => ({
        center: A,
        truncated: false,
        persons: [
          p(A, "Lạc Long Quân", "M"),
          p(B, "Âu Cơ", "F"),
          p(C, "Hùng Vương", "M"),
        ],
        parents: [{ child_id: C, parent_id: A, role: "father" }],
        spouses: [{ a_id: A, b_id: B }],
      })),
      { person_id: A, up: 0, down: 2 },
    );
    expect(out).toMatch(/Lạc Long Quân.*⚭ Âu Cơ/);
    expect(out).toMatch(/\n {2}♂ Hùng Vương/);
  });
});
