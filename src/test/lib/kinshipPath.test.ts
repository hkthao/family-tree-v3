import { describe, expect, it } from "vitest";

import type { KinshipPerson } from "@/lib/kinship";
import { kinshipPath } from "@/lib/kinshipPath";

const p = (
  id: string,
  gender: "M" | "F",
  extra: Partial<KinshipPerson> = {},
): [string, KinshipPerson] => [
  id,
  {
    id,
    full_name: id,
    gender,
    birth_year: null,
    father_id: null,
    mother_id: null,
    ...extra,
  },
];

// Tươi = vợ Ba; Ba, Tòng là con ông Sơn; Tòng → Tú → Trang → Long.
const persons = new Map([
  p("son", "M"),
  p("ba", "M", { father_id: "son", birth_order: 1, spouse_ids: ["tuoi"] }),
  p("tong", "M", { father_id: "son", birth_order: 2 }),
  p("tuoi", "F", { spouse_ids: ["ba"] }),
  p("tu", "M", { father_id: "tong" }),
  p("trang", "F", { father_id: "tu" }),
  p("long", "M", { mother_id: "trang" }),
  p("la", "M"),
]);

const read = (a: string, b: string) =>
  kinshipPath(a, b, persons)?.map((s) => `${s.from.id} ${s.term} ${s.to.id}`);

describe("kinshipPath", () => {
  it("đi qua vợ chồng, anh em rồi xuống con cháu", () => {
    expect(read("tuoi", "long")).toEqual([
      "tuoi vợ ba",
      "ba anh tong",
      "tong cha tu",
      "tu cha trang",
      "trang mẹ long",
    ]);
    expect(kinshipPath("tuoi", "long", persons)![1].shared).toEqual({
      father: "son",
      mother: undefined,
    });
  });

  it("đi ngược lên", () => {
    expect(read("long", "tong")).toEqual([
      "long con trai trang",
      "trang con gái tu",
      "tu con trai tong",
    ]);
  });

  it("vợ chồng là một bước; không liên hệ thì null", () => {
    expect(read("ba", "tuoi")).toEqual(["ba chồng tuoi"]);
    expect(read("ba", "la")).toBeUndefined();
    expect(read("ba", "ba")).toBeUndefined();
  });
});
