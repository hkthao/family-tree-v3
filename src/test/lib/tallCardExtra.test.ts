import { describe, expect, it } from "vitest";

import { wrapTallExtra } from "@/lib/tree/tallCard";

describe("wrapTallExtra — dòng giỗ / tuổi thọ của thẻ dọc 108px", () => {
  it("mỗi phần cách bằng ' · ' là một dòng", () => {
    expect(wrapTallExtra("Hưởng dương 31 tuổi · Giỗ 12/3")).toEqual([
      "Hưởng dương 31 tuổi",
      "Giỗ 12/3",
    ]);
  });
  it("không dòng nào dài quá giới hạn (trừ một từ đơn lẻ dài hơn)", () => {
    for (const l of wrapTallExtra("Thọ 85 tuổi · Giỗ 15/7 âm lịch hằng năm")) {
      expect(l.length).toBeLessThanOrEqual(19);
    }
  });
  it("chuỗi rỗng → không dòng", () => {
    expect(wrapTallExtra("")).toEqual([]);
  });
});
