import { describe, expect, it } from "vitest";
import { addUnknownBranch, UNKNOWN_BRANCH_ID } from "@/lib/familyChartAdapter";
import type { F3Datum } from "@/lib/familyChartAdapter";
import { computeVisible } from "@/lib/tree/expandView";

const d = (
  id: string,
  parents: string[] = [],
  children: string[] = [],
  spouses: string[] = [],
) =>
  ({
    id,
    data: { gender: "M", "full name": id },
    rels: { parents, children, spouses },
  }) as unknown as F3Datum;

describe("addUnknownBranch", () => {
  it("nhánh rời treo dưới một thẻ Chưa rõ là con của thuỷ tổ", () => {
    const data = [
      d("to", [], ["a"]),
      d("a", ["to"]),
      d("x", [], ["y"]),
      d("y", ["x"]),
    ];
    addUnknownBranch(data, "to", "Chưa rõ");
    const m = new Map(data.map((n) => [n.id, n]));
    expect(m.get(UNKNOWN_BRANCH_ID)!.rels).toMatchObject({
      parents: ["to"],
      children: ["x"],
    });
    expect(m.get("to")!.rels.children).toEqual(["a", UNKNOWN_BRANCH_ID]);
    expect(m.get("x")!.rels.parents).toEqual([UNKNOWN_BRANCH_ID]);
    expect(m.get("y")!.rels.parents).toEqual(["x"]);
  });
  it("vợ/chồng của đầu nhánh hoặc của thuỷ tổ không bị kéo riêng", () => {
    const data = [
      d("to", [], ["a"], ["vo"]),
      d("vo", [], ["a"], ["to"]),
      d("a", ["to", "vo"]),
      d("x", [], [], ["z"]),
      d("z", [], [], ["x"]),
    ];
    addUnknownBranch(data, "to", "Chưa rõ");
    expect(data.find((n) => n.id === UNKNOWN_BRANCH_ID)!.rels.children).toEqual(
      ["x"],
    );
    expect(data.find((n) => n.id === "vo")!.rels.parents).toEqual([]);
  });
  it("không có thuỷ tổ hoặc không có nhánh rời thì giữ nguyên", () => {
    const a = [d("to", [], ["a"]), d("a", ["to"])];
    expect(addUnknownBranch(a, "to", "Chưa rõ")).toHaveLength(2);
    const b = [d("x"), d("y")];
    expect(addUnknownBranch(b, null, "Chưa rõ")).toHaveLength(2);
  });
});

describe("nhánh Chưa rõ thu gọn sẵn", () => {
  const make = () => {
    const data = [
      d("to", [], ["a"]),
      d("a", ["to"]),
      d("x", [], ["y"]),
      d("y", ["x"], ["z"]),
      d("z", ["y"], ["w"]),
      d("w", ["z"]),
    ];
    return addUnknownBranch(data, "to", "Chưa rõ");
  };
  const see = (focal: string, expanded: string[] = []) =>
    computeVisible(make(), focal, 999, expanded);

  it("mặc định chỉ hiện thẻ Chưa rõ kèm số nhánh còn ẩn", () => {
    const r = see("to");
    expect([...r.visible].sort()).toEqual(
      ["a", "to", UNKNOWN_BRANCH_ID].sort(),
    );
    expect(r.hidden.get(UNKNOWN_BRANCH_ID)).toBe(1);
  });
  it("mở ra thì thấy cả nhánh, không chỉ vài đời", () => {
    expect(see("to", [UNKNOWN_BRANCH_ID]).visible.has("w")).toBe(true);
  });
  it("chọn người trong nhánh làm tâm vẫn thấy người đó và đường lên thuỷ tổ", () => {
    const v = see("y").visible;
    for (const id of ["y", "z", "w", "x", "to"])
      expect(v.has(id), id).toBe(true);
  });
});

describe("duyệt đời không nhân lên khi có nhiều đường tới một người", () => {
  it("cưới trong họ qua nhiều đời và vòng lặp dữ liệu đều chạy xong", () => {
    // Mỗi đời hai anh em, cả hai cùng là cha mẹ của cả hai người đời sau → số đường đi nhân đôi mỗi đời.
    const gens = 40;
    const data = Array.from({ length: gens }, (_, i) =>
      ["a", "b"].map((k) =>
        d(
          `${k}${i}`,
          i ? [`a${i - 1}`, `b${i - 1}`] : [`a${gens - 1}`],
          i < gens - 1 ? [`a${i + 1}`, `b${i + 1}`] : ["a0"],
        ),
      ),
    ).flat();
    expect(computeVisible(data, "a20", 999, []).visible.size).toBe(gens * 2);
  });
});

describe("trần số thẻ", () => {
  // Gốc → 3 con, mỗi con 4 cháu (16 người).
  const data = [
    d("g", [], ["a", "b", "c"]),
    ...["a", "b", "c"].flatMap((k) => {
      const kids = [1, 2, 3, 4].map((n) => `${k}${n}`);
      return [d(k, ["g"], kids), ...kids.map((x) => d(x, [k]))];
    }),
  ];

  it("không vượt trần, chừa cả nhà và đếm +N", () => {
    const r = computeVisible(data, "g", 999, [], 9);
    expect(r.capped).toBe(true);
    expect(r.visible.size).toBe(8); // gốc + 3 con + 4 cháu của một nhà
    expect(r.hidden.get("b")).toBe(4);
  });
  it("bấm +N thì mở thêm nhà đó", () => {
    expect(computeVisible(data, "g", 999, ["b"], 9).visible.has("b4")).toBe(
      true,
    );
  });
  it("con ruột của người làm tâm luôn hiện đủ, họ nhỏ thì không cắt", () => {
    expect(computeVisible(data, "g", 999, [], 2).visible.size).toBe(4);
    expect(computeVisible(data, "g", 999, [], 300).capped).toBe(false);
  });
});

describe("thẻ vợ / chồng", () => {
  // Gốc → con; vợ của con có một con riêng.
  const data = [
    d("g", [], ["c"]),
    d("c", ["g"], [], ["v"]),
    d("v", [], ["x"], ["c"]),
    d("x", ["v"]),
  ];
  it("con riêng không mở được dưới thẻ vợ nên +N chỉ là nhãn", () => {
    const r = computeVisible(data, "g", 1, []);
    expect(r.hidden.get("v")).toBe(1);
    expect(r.labelOnly.has("v")).toBe(true);
    expect(r.labelOnly.has("c")).toBe(false);
  });
});
