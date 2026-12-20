import { describe, expect, it } from "vitest";

import { extendedTerms } from "@/lib/kinshipExtended";

describe("cách gọi mở rộng", () => {
  it("trực hệ có Hán–Việt, Tiều, Khmer", () => {
    expect(extendedTerms("ông nội", "direct_descendant")).toEqual({
      hanViet: "tổ phụ",
      tieu: "a coon",
      khmer: "ta",
    });
    expect(extendedTerms("cháu đời thứ 6", "direct_descendant").hanViet).toBe(
      "côn tôn",
    );
  });

  it("cháu của cô chú là điệt, không phải tôn", () => {
    expect(extendedTerms("cháu gái", "uncle_aunt").hanViet).toBe("điệt nữ");
    expect(extendedTerms("cụ ông", "distant").hanViet).toBeUndefined();
  });

  it("họ xa bỏ Hán–Việt; từ theo chồng vợ không suy", () => {
    expect(extendedTerms("chú họ", "distant")).toEqual({
      tieu: "a chệc",
      khmer: "pu",
    });
    expect(extendedTerms("cha chồng", "in_law")).toEqual({});
    expect(extendedTerms("tổ đời trên thứ 7", "direct_descendant")).toEqual({});
  });
});
