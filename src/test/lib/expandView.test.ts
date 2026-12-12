import { describe, expect, it } from "vitest";

import type { F3Datum } from "@/lib/familyChartAdapter";
import { computeVisible, pruneForExpansion } from "@/lib/tree/expandView";

/** Chuỗi a → b → c → d → e (mỗi người một con), kèm vợ s của c. */
function chain(): F3Datum[] {
  const mk = (
    id: string,
    parents: string[],
    children: string[],
    spouses: string[] = [],
  ): F3Datum => ({
    id,
    data: { gender: "M", "full name": id },
    rels: { parents, children, spouses },
  });
  return [
    mk("a", [], ["b"]),
    mk("b", ["a"], ["c"]),
    mk("c", ["b"], ["d"], ["s"]),
    mk("s", [], ["d"], ["c"]),
    mk("d", ["c", "s"], ["e"]),
    mk("e", ["d"], []),
  ];
}

describe("mở rộng nhánh tại chỗ (dùng chung cây 2D / Chia sẻ)", () => {
  it("trong giới hạn đời: chỉ hiện quanh người trung tâm, nút ở rìa báo còn người ẩn", () => {
    const { visible, hidden } = computeVisible(chain(), "b", 1, []);
    expect([...visible].sort()).toEqual(["a", "b", "c", "s"]);
    expect(hidden.get("c")).toBe(1); // d còn ẩn
    expect(hidden.get("b")).toBe(0);
  });

  it("mở rộng c: hiện thêm d và e (2 đời con cháu), giữ nguyên người trung tâm", () => {
    const { visible, hidden } = computeVisible(chain(), "b", 1, ["c"]);
    expect([...visible].sort()).toEqual(["a", "b", "c", "d", "e", "s"]);
    expect(hidden.get("c")).toBe(0);
  });

  it("dữ liệu cắt không có quan hệ trỏ ra ngoài, và ghi hidden_more", () => {
    const { data } = pruneForExpansion(chain(), "b", 1, []);
    const ids = new Set(data.map((d) => d.id));
    for (const d of data)
      for (const r of [
        ...d.rels.parents!,
        ...d.rels.children!,
        ...d.rels.spouses!,
      ])
        expect(ids.has(r)).toBe(true);
    expect(data.find((d) => d.id === "c")!.data["hidden_more" as never]).toBe(
      1,
    );
  });

  it("depth 0 (tất cả) thì không ẩn ai", () => {
    const { visible } = computeVisible(chain(), "b", 999, []);
    expect(visible.size).toBe(6);
  });
});
