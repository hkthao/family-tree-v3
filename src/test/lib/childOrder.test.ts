import { describe, expect, it } from "vitest";

import { compareChildren, familyRankMap, groupFamilyRank } from "@/lib/pdf/childOrder";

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

describe("nhóm con dưới cùng một cha: vợ cả đứng trước vợ hai dù con vợ hai sinh sớm hơn", () => {
  const rank = familyRankMap([
    { id: "f-vo-hai", spouse_order: 2, created_at: "2026-01-01" },
    { id: "f-vo-ca", spouse_order: 1, created_at: "2026-01-02" },
  ]);
  const familyOfChild = { a: "f-vo-hai", b: "f-vo-ca", c: "f-vo-ca" };

  it("thứ bậc nhóm = bà vợ nhỏ nhất trong các con của nhóm", () => {
    expect(groupFamilyRank(["a"], familyOfChild, rank)).toBe(1);
    expect(groupFamilyRank(["b", "c"], familyOfChild, rank)).toBe(0);
  });

  it("sắp nhóm theo thứ bậc: nhóm vợ cả trước nhóm vợ hai", () => {
    const groups = [{ kids: ["a"] }, { kids: ["b", "c"] }];
    const sorted = [...groups].sort(
      (x, y) => groupFamilyRank(x.kids, familyOfChild, rank) - groupFamilyRank(y.kids, familyOfChild, rank),
    );
    expect(sorted.map((g) => g.kids[0])).toEqual(["b", "a"]);
  });

  it("con không có gia đình thì xếp cuối", () => {
    expect(groupFamilyRank(["x"], {}, rank)).toBe(Number.MAX_SAFE_INTEGER);
  });
});

describe("gia đình trùng created_at và chưa ghi spouse_order (nhập hàng loạt)", () => {
  it("giữ thứ tự dữ liệu như cây, không xếp theo id", () => {
    const same = "2026-06-25T01:00:00Z";
    // id đảo ngược so với thứ tự dữ liệu: nếu so theo id thì f-z phải đứng trước f-a.
    const rank = familyRankMap([
      { id: "f-z", spouse_order: null, created_at: same },
      { id: "f-a", spouse_order: null, created_at: same },
    ]);
    expect(rank.get("f-z")).toBe(0);
    expect(rank.get("f-a")).toBe(1);
  });
});
