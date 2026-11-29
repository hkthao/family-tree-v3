import { describe, expect, it } from "vitest";

import { branchColor, cardRole, linkColor, readableTextOn } from "@/lib/tree/cardColors";

describe("cardColors", () => {
  it("phân vai: con trai / con gái / con dâu / con rể", () => {
    expect(cardRole("M", false)).toBe("son");
    expect(cardRole("F", false)).toBe("daughter");
    expect(cardRole("F", true)).toBe("daughterInLaw");
    expect(cardRole("M", true)).toBe("sonInLaw");
  });
  it("chữ đọc được: nền sáng → chữ tối, nền tối → chữ sáng", () => {
    expect(readableTextOn("#ffffff")).toBe("#292019");
    expect(readableTextOn("#2e211b")).toBe("#FBF7F0");
  });
  it("đường nối theo nhánh: cùng gia đình cùng màu, ổn định giữa các lần", () => {
    expect(branchColor("a+b", false)).toBe(branchColor("a+b", false));
    const colors = new Set(["a+b", "c+d", "e+f", "g+h", "i+j", "k+l"].map((k) => branchColor(k, false)));
    expect(colors.size).toBeGreaterThan(2);
  });
  it("chế độ theo giới giữ màu cũ", () => {
    expect(linkColor({ mode: "gender", dark: false, childGender: "F", familyKey: "x" })).toBe("#C27B6A");
    expect(linkColor({ mode: "gender", dark: false, childGender: "M", familyKey: "x" })).toBe("#B8862A");
  });
});
