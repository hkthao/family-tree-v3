import { describe, expect, it } from "vitest";

import { setLadderPoints } from "../../../mcp-server/src/admin";
import { getAncestors } from "../../../mcp-server/src/ops";

/** Client giả: mọi bộ lọc trả lại chính nó, `await` ra dữ liệu của bảng. */
function fakeDb(tables: Record<string, unknown[]>, writes: unknown[] = []) {
  const chain = (data: unknown[]) => {
    const q: Record<string, unknown> = {
      then: (ok: (v: unknown) => unknown) => ok({ data, error: null }),
    };
    for (const m of ["select", "eq", "is", "limit"]) q[m] = () => q;
    q.update = () => chain(data);
    q.upsert = (row: unknown) => {
      writes.push(row);
      return chain([row]);
    };
    return q;
  };
  return { from: (t: string) => chain(tables[t] ?? []) } as never;
}

const id = (n: number) => `00000000-0000-0000-0000-00000000000${n}`;
const person = (
  n: number,
  name: string,
  gender: string,
  fam: string | null,
) => ({
  id: id(n),
  full_name: name,
  gender,
  generation: null,
  birth_date: null,
  death_date: null,
  birth_family_id: fam,
});

describe("MCP get_ancestors", () => {
  // Mẹ bị lưu ở ô chồng; chỉ phía mẹ có ông bà.
  const db = fakeDb({
    persons: [
      person(1, "Ông ngoại", "M", null),
      person(2, "Mẹ", "F", "f1"),
      person(3, "Cha", "M", null),
      person(4, "Con", "F", "f2"),
    ],
    families: [
      { id: "f1", husband_id: id(1), wife_id: null },
      { id: "f2", husband_id: id(2), wife_id: id(3) },
    ],
  });
  const c = { db, clanId: "c", userId: "u" } as never;

  it("tự chọn bên có ông bà, và gọi người nữ là mẹ", async () => {
    const out = await getAncestors(c, { person_id: id(4) });
    expect(out).toContain("bên ngoại");
    expect(out).toMatch(/1\. Mẹ · Mẹ/);
    expect(out).toMatch(/2\. Ông \/ cha · Ông ngoại/);
  });

  it("chọn bên nội thì đi theo cha", async () => {
    const out = await getAncestors(c, { person_id: id(4), side: "noi" });
    expect(out).toContain("· Cha (");
    expect(out).not.toContain("Ông ngoại");
  });
});

describe("MCP admin_set_ladder_points", () => {
  const writes: unknown[] = [];
  const c = { db: fakeDb({}, writes), userId: id(9) } as never;
  const coords = "[[1,2],[3,4]]";

  it("phải có confirm; sai chủ đề thì từ chối", async () => {
    await expect(
      setLadderPoints(c, { theme: "tet", kind: "doc", coords }),
    ).rejects.toThrow();
    await expect(
      setLadderPoints(c, { theme: "x", kind: "doc", coords, confirm: true }),
    ).rejects.toThrow(/theme/);
    expect(writes).toHaveLength(0);
  });

  it("lưu đúng khoá mà app đọc", async () => {
    await setLadderPoints(c, {
      theme: "tet",
      kind: "doc",
      coords,
      confirm: true,
      reason: "thử lưu toạ độ",
    });
    expect(writes[0]).toMatchObject({ key: "bac_thang.diem.tet-doc" });
  });
});
