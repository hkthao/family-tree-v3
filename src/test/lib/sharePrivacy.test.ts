import { describe, expect, it } from "vitest";

import { visibleHonor } from "../../../supabase/functions/share-view/parts";
import { canShowPerson, knownAdult, stripMedia } from "../../../supabase/functions/share-view/privacy";

const adult = { is_living: true, birth_date: "1960-01-01" };
const child = { is_living: true, birth_date: `${new Date().getFullYear() - 8}-01-01` };
const unknown = { is_living: true, birth_date: null };
const dead = { is_living: false, birth_date: null };

describe("quy tắc người còn sống khi xem công khai", () => {
  it("không rõ năm sinh thì không coi là người lớn", () => {
    expect(knownAdult(adult)).toBe(true);
    expect(knownAdult(child)).toBe(false);
    expect(knownAdult(unknown)).toBe(false);
    expect(knownAdult({ is_living: true, birth_lunar_year: 1960 })).toBe(true);
  });

  it("người còn sống chỉ hiện khi dòng họ cho phép và đủ tuổi; người đã mất luôn hiện", () => {
    expect(canShowPerson(adult, false)).toBe(false);
    expect(canShowPerson(adult, true)).toBe(true);
    expect(canShowPerson(child, true)).toBe(false);
    expect(canShowPerson(dead, false)).toBe(true);
  });

  it("vinh danh: tên ghi tự do coi như người còn sống", () => {
    const rows = [
      { id: "tu-do", person: null },
      { id: "da-mat", person: dead },
      { id: "tre-em", person: child },
      { id: "nguoi-lon", person: adult },
    ];
    expect(visibleHonor(rows, false).map((r) => r.id)).toEqual(["da-mat"]);
    expect(visibleHonor(rows, true).map((r) => r.id)).toEqual(["tu-do", "da-mat", "nguoi-lon"]);
    expect(visibleHonor(rows, false)[0]).not.toHaveProperty("person");
  });

  it("bỏ ảnh, video nhúng trong bài viết", () => {
    const body = 'Họp họ\n![cả nhà](https://a.vn/1.jpg)\n<img src="x.png">\n```heritage-video\nhttps://youtu.be/a\n```\nHết';
    expect(stripMedia(body)).not.toMatch(/a\.vn|x\.png|youtu/);
    expect(stripMedia(body)).toContain("Họp họ");
  });
});
