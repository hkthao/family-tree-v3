import { describe, expect, it } from "vitest";

import { readTreeTab, writeTreeTab } from "@/lib/tree/treeTabs";

describe("tree tab URLs", () => {
  it("opens the legacy lineage deep link for members only", () => {
    const params = new URLSearchParams("view=lineage");
    expect(readTreeTab(params, true)).toBe("lineage");
    expect(readTreeTab(params, false)).toBe("2d");
  });

  it("preserves legacy mode precedence and the ladder permission", () => {
    expect(readTreeTab(new URLSearchParams("mode=3d&view=lineage"), true)).toBe("3d");
    expect(readTreeTab(new URLSearchParams("mode=ladder"), false)).toBe("2d");
  });

  it("switches tabs while preserving focal, depth and open panel links", () => {
    const params = new URLSearchParams("mode=fan&p=p1&depth=3&panel=person-view");
    const lineage = writeTreeTab(params, "lineage");
    expect(lineage.toString()).toBe("p=p1&depth=3&panel=person-view&view=lineage");
    const folder = writeTreeTab(lineage, "folder");
    expect(folder.toString()).toBe("p=p1&depth=3&panel=person-view&mode=folder");
    expect(writeTreeTab(folder, "2d").toString()).toBe("p=p1&depth=3&panel=person-view");
    expect(params.get("mode")).toBe("fan");
  });
});
