import { describe, expect, it } from "vitest";

import { linkRelation, unlinkRelation } from "../../../mcp-server/src/ops";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const CLAN = "33333333-3333-4333-8333-333333333333";

type Fam = { id: string; husband_id: string | null; wife_id: string | null };

/** DB giả vừa đủ cho linkRelation/unlinkRelation(spouse): đếm cuộc gọi RPC và các lệnh xoá/sửa gia đình. */
function fakeCtx(families: Fam[], kidsByFamily: Record<string, number> = {}) {
  const log = {
    rpc: [] as string[],
    deleted: [] as string[],
    updated: [] as string[],
  };
  const people = {
    [A]: { id: A, full_name: "Ông A", gender: "M", birth_family_id: null },
    [B]: { id: B, full_name: "Bà B", gender: "F", birth_family_id: null },
  } as Record<string, unknown>;
  const from = (table: string) => {
    let op: "select" | "delete" | "update" = "select";
    let eqId: string | null = null;
    let bfam: string | null = null;
    let head = false;
    const q: Record<string, unknown> = {
      select: (_c?: string, o?: { head?: boolean }) => ((head = !!o?.head), q),
      delete: () => ((op = "delete"), q),
      update: () => ((op = "update"), q),
      eq: (col: string, v: string) => {
        if (col === "id") eqId = v;
        if (col === "birth_family_id") bfam = v;
        return q;
      },
      is: () => q,
      or: () => q,
      maybeSingle: async () => ({
        data: eqId ? people[eqId] : null,
        error: null,
      }),
      then: (res: (v: unknown) => unknown) => {
        if (table === "families" && op === "delete") log.deleted.push(eqId!);
        if (table === "families" && op === "update") log.updated.push(eqId!);
        if (table === "persons" && head)
          return res({ count: kidsByFamily[bfam ?? ""] ?? 0, error: null });
        if (table === "families" && op === "select")
          return res({ data: families, error: null });
        return res({ data: [], error: null });
      },
    };
    return q;
  };
  const db = {
    from,
    rpc: async (fn: string) => (
      log.rpc.push(fn),
      { data: "fam-new", error: null }
    ),
  };
  return { c: { db, clanId: CLAN, userId: "u" } as never, log };
}

describe("MCP link/unlink vợ chồng không sinh / bỏ sót bản trùng", () => {
  it("đã là vợ chồng thì không gọi RPC nữa (tránh gia đình trống trùng)", async () => {
    const { c, log } = fakeCtx([{ id: "f1", husband_id: A, wife_id: B }]);
    const msg = await linkRelation(c, {
      person_id: A,
      other_person_id: B,
      relation: "spouse",
    });
    expect(log.rpc).toEqual([]);
    expect(msg).toMatch(/đã là vợ chồng/);
  });

  it("chưa là vợ chồng thì gọi RPC ghép đúng một lần", async () => {
    const { c, log } = fakeCtx([]);
    await linkRelation(c, {
      person_id: A,
      other_person_id: B,
      relation: "spouse",
    });
    expect(log.rpc).toEqual(["assign_existing_spouse"]);
  });

  it("gỡ vợ chồng xoá MỌI gia đình trống của cặp (kể cả bản trùng)", async () => {
    const { c, log } = fakeCtx([
      { id: "f1", husband_id: A, wife_id: B },
      { id: "f2", husband_id: A, wife_id: B },
    ]);
    const msg = await unlinkRelation(c, {
      person_id: A,
      other_person_id: B,
      relation: "spouse",
    });
    expect(log.deleted.sort()).toEqual(["f1", "f2"]);
    expect(msg).toMatch(/2 bản ghi trùng/);
  });

  it("gia đình đã có con thì giữ lại và chỉ bỏ người kia; bản trống vẫn bị xoá", async () => {
    const { c, log } = fakeCtx(
      [
        { id: "f1", husband_id: A, wife_id: B },
        { id: "f2", husband_id: A, wife_id: B },
      ],
      { f1: 3 },
    );
    await unlinkRelation(c, {
      person_id: A,
      other_person_id: B,
      relation: "spouse",
    });
    expect(log.updated).toEqual(["f1"]);
    expect(log.deleted).toEqual(["f2"]);
  });
});
