import { describe, expect, it } from "vitest";
import { addUnknownBranch, UNKNOWN_BRANCH_ID } from "@/lib/familyChartAdapter";
import type { F3Datum } from "@/lib/familyChartAdapter";

const d = (id: string, parents: string[] = [], children: string[] = [], spouses: string[] = []) =>
  ({ id, data: { gender: "M", "full name": id }, rels: { parents, children, spouses } }) as unknown as F3Datum;

describe("addUnknownBranch", () => {
  it("nhánh rời treo dưới một thẻ Chưa rõ là con của thuỷ tổ", () => {
    const data = [d("to", [], ["a"]), d("a", ["to"]), d("x", [], ["y"]), d("y", ["x"])];
    addUnknownBranch(data, "to", "Chưa rõ");
    const m = new Map(data.map((n) => [n.id, n]));
    expect(m.get(UNKNOWN_BRANCH_ID)!.rels).toMatchObject({ parents: ["to"], children: ["x"] });
    expect(m.get("to")!.rels.children).toEqual(["a", UNKNOWN_BRANCH_ID]);
    expect(m.get("x")!.rels.parents).toEqual([UNKNOWN_BRANCH_ID]);
    expect(m.get("y")!.rels.parents).toEqual(["x"]);
  });
  it("vợ/chồng của đầu nhánh hoặc của thuỷ tổ không bị kéo riêng", () => {
    const data = [d("to", [], ["a"], ["vo"]), d("vo", [], ["a"], ["to"]), d("a", ["to", "vo"]), d("x", [], [], ["z"]), d("z", [], [], ["x"])];
    addUnknownBranch(data, "to", "Chưa rõ");
    expect(data.find((n) => n.id === UNKNOWN_BRANCH_ID)!.rels.children).toEqual(["x"]);
    expect(data.find((n) => n.id === "vo")!.rels.parents).toEqual([]);
  });
  it("không có thuỷ tổ hoặc không có nhánh rời thì giữ nguyên", () => {
    const a = [d("to", [], ["a"]), d("a", ["to"])];
    expect(addUnknownBranch(a, "to", "Chưa rõ")).toHaveLength(2);
    const b = [d("x"), d("y")];
    expect(addUnknownBranch(b, null, "Chưa rõ")).toHaveLength(2);
  });
});
