import { describe, expect, it } from "vitest";

import { tallChipShift, tallMetrics, tallNameLines } from "@/lib/tree/tallCard";

describe("thẻ dọc", () => {
  it("giữ mỗi tiếng một dòng tới 4 dòng, dài hơn thì gộp", () => {
    expect(tallNameLines("nguyễn thị nhạc")).toEqual(["Nguyễn", "Thị", "Nhạc"]);
    const long = tallNameLines("Công Tằng Tôn Nữ Ngọc Anh");
    expect(long).toHaveLength(4);
    expect(long.join(" ")).toBe("Công Tằng Tôn Nữ Ngọc Anh");
  });

  it("một tên rất dài không kéo mọi thẻ cao quá 4 dòng", () => {
    const names = ["Công Tằng Tôn Nữ Ngọc Anh", "Lê Na"];
    expect(tallMetrics(names, { showAvatar: false }).nameLines).toBe(4);
  });

  it("chỉ đẩy chữ khi phía trên tên không còn đủ chỗ cho chip", () => {
    expect(tallChipShift(0, false)).toBe(19);
    expect(tallChipShift(26, false)).toBe(0);
    expect(tallChipShift(0, true)).toBe(0);
  });
});
