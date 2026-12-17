import { describe, expect, it } from "vitest";
import type { F3Datum } from "@/lib/familyChartAdapter";
import { UNKNOWN_PREFIX, VIRTUAL_ROOT_ID, withUnknownAncestors } from "@/features/community-tree/toF3";

const d = (id: string, parents: string[] = [], children: string[] = [], spouses: string[] = []) =>
  ({ id, data: { gender: "M", "full name": id }, rels: { parents, children, spouses } }) as unknown as F3Datum;

describe("withUnknownAncestors", () => {
  it("thuỷ tổ chưa nối được thì treo dưới thẻ Chưa rõ rồi gốc chung", () => {
    const out = withUnknownAncestors([d("to", [], ["con"]), d("con", ["to"])], "root");
    const byId = new Map(out.map((x) => [x.id, x]));
    expect(byId.get("to")!.rels.parents).toEqual([UNKNOWN_PREFIX + "to"]);
    expect(byId.get(UNKNOWN_PREFIX + "to")!.rels.parents).toEqual([VIRTUAL_ROOT_ID]);
    expect(byId.get(VIRTUAL_ROOT_ID)!.rels.children).toEqual([UNKNOWN_PREFIX + "to"]);
    expect(byId.get("con")!.rels.parents).toEqual(["to"]);
  });
  it("vợ/chồng của người đã có cha mẹ không bị coi là thuỷ tổ", () => {
    const out = withUnknownAncestors(
      [d("to", [], ["con"]), d("con", ["to"], [], ["dau"]), d("dau", [], [], ["con"])],
      null,
    );
    expect(out.filter((x) => x.id.startsWith(UNKNOWN_PREFIX)).map((x) => x.id)).toEqual([UNKNOWN_PREFIX + "to"]);
  });
  it("cây đã chứa người gốc thì giữ nguyên", () => {
    const data = [d("root", [], ["a"]), d("a", ["root"])];
    expect(withUnknownAncestors(data, "root")).toBe(data);
  });
});
