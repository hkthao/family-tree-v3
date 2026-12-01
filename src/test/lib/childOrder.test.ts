import { describe, expect, it } from "vitest";

import { compareChildren, familyRankMap } from "@/lib/pdf/childOrder";

describe("thứ tự con trong sổ: theo từng bà vợ rồi tới con thứ mấy", () => {
  const families = [
    { id: "f2", spouse_order: 2, created_at: "2026-01-02" },
    { id: "f1", spouse_order: 1, created_at: "2026-01-05" },
    { id: "f3", spouse_order: null, created_at: "2026-01-01" },
  ];
  const rank = familyRankMap(families);

  it("spouse_order thắng created_at; không ghi spouse_order xếp sau", () => {
    expect(rank.get("f1")).toBe(0);
    expect(rank.get("f2")).toBe(1);
    expect(rank.get("f3")).toBe(2);
  });

  it("con vợ cả (1,2,3) và vợ hai (1,2) KHÔNG xen kẽ nhau như khi chỉ xếp theo con thứ mấy", () => {
    const kids = [
      { id: "b1", birth_order: 1 }, // vợ hai
      { id: "a1", birth_order: 1 }, // vợ cả
      { id: "a2", birth_order: 2 },
      { id: "b2", birth_order: 2 },
      { id: "a3", birth_order: 3 },
    ];
    const fam: Record<string, string> = { a1: "f1", a2: "f1", a3: "f1", b1: "f2", b2: "f2" };
    const byOrder = (x: { birth_order: number }, y: { birth_order: number }) => x.birth_order - y.birth_order;
    const naive = [...kids].sort(byOrder).map((k) => k.id);
    expect(naive.slice(0, 4)).not.toEqual(["a1", "a2", "a3", "b1"]); // lỗi cũ: xen kẽ
    const fixed = [...kids].sort((x, y) => compareChildren(x, y, rank, fam, byOrder)).map((k) => k.id);
    expect(fixed).toEqual(["a1", "a2", "a3", "b1", "b2"]);
  });
});
