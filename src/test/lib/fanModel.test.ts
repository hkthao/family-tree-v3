import { describe, expect, it } from "vitest";

import type { TreeData } from "@/lib/queries/tree";
import {
  arcPath,
  buildAncestorFan,
  buildDescendantFan,
  clampFanGens,
  fanGenChoices,
  fanGeometry,
  fanMinScale,
  fanSide,
} from "@/lib/tree/fanModel";

const P = (id: string, extra: Partial<TreeData["persons"][number]> = {}) => ({
  id,
  full_name: id,
  gender: "M" as const,
  is_living: false,
  is_root: false,
  birth_date: null,
  death_date: null,
  generation: null,
  birth_family_id: null,
  branch_id: null,
  photo_path: null,
  ...extra,
});
const F = (id: string, husband_id: string | null, wife_id: string | null) => ({
  id,
  husband_id,
  wife_id,
  spouse_order: null,
  created_at: null,
});

// ông(go) + bà(gm) → bố(f); ông ngoại(mgo) → mẹ(m); f + m → me(root); me → con(c1, c2)
const data: TreeData = {
  persons: [
    P("go"),
    P("gm", { gender: "F" }),
    P("mgo"),
    P("f", { birth_family_id: "f1" }),
    P("m", { gender: "F", birth_family_id: "f2" }),
    P("me", { birth_family_id: "f3" }),
    P("c1", { birth_family_id: "f4", birth_date: "2000-01-01" }),
    P("c2", { birth_family_id: "f4", birth_date: "1998-01-01" }),
  ],
  families: [
    F("f1", "go", "gm"),
    F("f2", "mgo", null),
    F("f3", "f", "m"),
    F("f4", "me", null),
  ],
};

describe("fanModel", () => {
  it("tổ tiên: vòng k có 2^k ô, cha trước mẹ sau, ô thiếu là null", () => {
    const slots = buildAncestorFan(data, "me", 4);
    expect(slots.filter((s) => s.gen === 0)).toHaveLength(1);
    expect(slots.filter((s) => s.gen === 1)).toHaveLength(2);
    expect(slots.filter((s) => s.gen === 3)).toHaveLength(8);
    const g1 = slots.filter((s) => s.gen === 1).map((s) => s.personId);
    expect(g1).toEqual(["f", "m"]);
    const g2 = slots.filter((s) => s.gen === 2).map((s) => s.personId);
    expect(g2).toEqual(["go", "gm", "mgo", null]);
    // Cha chiếm nửa vòng đầu, mẹ nửa sau.
    const f = slots.find((s) => s.personId === "f")!;
    expect([f.a0, f.a1, f.side]).toEqual([0, 180, 0]);
    const m = slots.find((s) => s.personId === "m")!;
    expect([m.a0, m.a1, m.side]).toEqual([180, 360, 1]);
  });

  it("số đời bị kẹp theo hướng: tổ tiên 4–6, con cháu 3–5", () => {
    expect(fanGenChoices("ancestors")).toEqual([4, 5, 6]);
    expect(fanGenChoices("descendants")).toEqual([3, 4, 5]);
    expect(clampFanGens("ancestors", 99)).toBe(6);
    expect(clampFanGens("ancestors", 1)).toBe(4);
    expect(clampFanGens("descendants", 99)).toBe(5);
    expect(clampFanGens("descendants", 1)).toBe(3);
    expect(
      buildAncestorFan(data, "me", 1).filter((s) => s.gen === 3),
    ).toHaveLength(8);
    expect(
      Math.max(...buildAncestorFan(data, "me", 99).map((s) => s.gen)),
    ).toBe(5);
    expect(
      Math.max(...buildDescendantFan(data, "me", 99).map((s) => s.gen)),
    ).toBeLessThanOrEqual(4);
  });

  it("con cháu: anh chị em sắp theo thứ tự, góc của con cộng lại bằng góc của cha", () => {
    const slots = buildDescendantFan(data, "me", 4);
    const root = slots.find((s) => s.gen === 0)!;
    expect([root.a0, root.a1]).toEqual([0, 360]);
    const kids = slots.filter((s) => s.gen === 1);
    expect(kids.map((k) => k.personId)).toEqual(["c2", "c1"]); // sinh 1998 trước 2000
    expect(kids[0].a1).toBeCloseTo(kids[1].a0);
    expect(kids[1].a1).toBeCloseTo(360);
  });

  it("con cháu: gom theo từng vợ (vợ cả trước) rồi mới theo thứ tự con", () => {
    const d: TreeData = {
      persons: [
        P("dad"),
        P("w1", { gender: "F" }),
        P("w2", { gender: "F" }),
        // Con vợ hai sinh sớm hơn con vợ cả, nhưng vẫn xếp sau vì vợ cả đứng trước.
        P("k2", { birth_family_id: "fB", birth_date: "1990-01-01" }),
        P("k1b", { birth_family_id: "fA", birth_date: "1995-01-01" }),
        P("k1a", { birth_family_id: "fA", birth_date: "1993-01-01" }),
      ],
      families: [
        { ...F("fB", "dad", "w2"), spouse_order: 2 },
        { ...F("fA", "dad", "w1"), spouse_order: 1 },
      ],
    };
    const kids = buildDescendantFan(d, "dad", 4).filter((s) => s.gen === 1);
    expect(kids.map((k) => k.personId)).toEqual(["k1a", "k1b", "k2"]);
  });

  it("con cháu: không lặp vô hạn khi dữ liệu có vòng", () => {
    const loop: TreeData = {
      persons: [
        P("a", { birth_family_id: "x" }),
        P("b", { birth_family_id: "y" }),
      ],
      families: [F("y", "a", null), F("x", "b", null)],
    };
    expect(buildDescendantFan(loop, "a", 7).length).toBeLessThanOrEqual(2);
  });

  it("id không có trong cây → rỗng / ô gốc trống", () => {
    expect(buildDescendantFan(data, "nope", 5)).toEqual([]);
    expect(buildAncestorFan(data, "nope", 4)[0].personId).toBeNull();
  });

  it("hình học: bán kính tăng theo đời; path hợp lệ", () => {
    const g = fanGeometry(7);
    expect(g.outer(0)).toBe(g.inner(1));
    expect(g.outer(6)).toBe(g.radius);
    expect(arcPath(0, 56, 0, 360)).toContain("A 56 56");
    expect(arcPath(56, 122, 0, 180)).toMatch(/^M .* Z$/);
  });

  it("tỉ lệ tối thiểu: nhánh thưa chỉ cần cỡ chữ; nhánh đông đòi hình lớn hơn nhiều", () => {
    // Tổ tiên 7 đời: ô vòng ngoài rộng 5,6° → chỉ cần theo cỡ chữ.
    const anc = buildAncestorFan(data, "me", 6);
    expect(fanMinScale(anc, 6)).toBeCloseTo(8 / 11, 5);
    // Con cháu: một cha 400 con → mỗi ô 0,9° ở vòng 1.
    const persons = [P("root")];
    const families = [F("f", "root", null)];
    for (let i = 0; i < 400; i++)
      persons.push(P(`k${i}`, { birth_family_id: "f" }));
    const big = buildDescendantFan({ persons, families }, "root", 4);
    const s = fanMinScale(big, 4);
    expect(s).toBeGreaterThan(1.5);
    expect(fanSide(4) * s).toBeGreaterThan(900);
  });

  it("chỉ có người gốc: không đòi phóng to", () => {
    const only: TreeData = { persons: [P("solo")], families: [] };
    expect(fanMinScale(buildAncestorFan(only, "solo", 5), 5)).toBe(0);
    expect(fanMinScale(buildDescendantFan(only, "solo", 4), 4)).toBe(0);
  });
});

describe("paternalTreeData (phả đồ nội tộc)", () => {
  // root(nam) → con gái g (có chồng h và con c) + con trai s; mẹ của root là m (vợ) với cha mẹ của m là mp.
  const persons = [
    P("root", { is_root: true }),
    P("m", { gender: "F", birth_family_id: "fm" }),
    P("mp"),
    P("g", { gender: "F", birth_family_id: "f1" }),
    P("h"),
    P("c", { birth_family_id: "fg" }),
    P("s", { birth_family_id: "f1" }),
  ];
  const families = [
    F("fm", "mp", null),
    F("f1", "root", "m"),
    F("fg", "h", "g"),
  ];
  const d = { persons, families };

  it("giữ nội tộc và vợ/chồng; bỏ con của con gái; cắt cha mẹ của người ngoài", async () => {
    const { paternalTreeData } = await import("@/lib/tree/paternal");
    const out = paternalTreeData(d);
    const ids = out.persons.map((p) => p.id).sort();
    expect(ids).toEqual(["g", "h", "m", "root", "s"]); // c (con của con gái) bị bỏ
    // m là vợ → còn, nhưng cha mẹ của m bị cắt.
    expect(out.persons.find((p) => p.id === "m")?.birth_family_id).toBeNull();
    // Quạt tổ tiên của s chỉ có cha (root) và mẹ (m); không còn ông ngoại.
    const fan = buildAncestorFan(out, "s", 4).filter((x) => x.personId);
    expect(fan.map((x) => x.personId).sort()).toEqual(["m", "root", "s"]);
  });

  it("chưa đặt Thuỷ tổ thì trả nguyên dữ liệu", async () => {
    const { paternalTreeData } = await import("@/lib/tree/paternal");
    const noRoot = {
      persons: persons.map((p) => ({ ...p, is_root: false })),
      families,
    };
    expect(paternalTreeData(noRoot)).toBe(noRoot);
  });
});
