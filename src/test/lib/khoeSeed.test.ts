import { describe, expect, it } from "vitest";

import { EMPTY_KHOE_SEED, khoeNewPath, parseKhoeSeed } from "@/lib/cards/khoeSeed";

describe("khoeSeed", () => {
  it("không có state → thiệp trống", () => {
    expect(parseKhoeSeed(null)).toEqual(EMPTY_KHOE_SEED);
    expect(parseKhoeSeed({})).toEqual(EMPTY_KHOE_SEED);
  });
  it("đọc đủ trường, bỏ giá trị sai kiểu", () => {
    const s = parseKhoeSeed({ seed: { initialTitle: "Cụ Tổ", initialExcerpt: 5, photoPaths: ["a.jpg"], photoUrls: [1], defaultGenre: "personal", publish: { personId: "p1", subtitle: "Đời 3" } } });
    expect(s).toMatchObject({ initialTitle: "Cụ Tổ", initialExcerpt: "", photoPaths: ["a.jpg"], defaultGenre: "personal", publish: { personId: "p1", subtitle: "Đời 3" } });
    expect(s.photoUrls).toBeUndefined();
  });
  it("địa chỉ trang", () => expect(khoeNewPath("c1")).toBe("/clans/c1/thiep/khoe/new"));
});
