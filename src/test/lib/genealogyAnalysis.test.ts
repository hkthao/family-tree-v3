import { describe, expect, it } from "vitest";

import {
  computeStats,
  estimateBirthYears,
  findAnomalies,
  hoiAncestors,
  patrilinealIds,
  pickYear,
  type GFamily,
  type GPerson,
} from "@/lib/genealogy/analysis";

const P = (id: string, over: Partial<GPerson> = {}): GPerson => ({
  id,
  full_name: id.toUpperCase(),
  gender: "M",
  is_living: false,
  ...over,
});

describe("pickYear", () => {
  it("ưu tiên ngày dương, rồi năm âm lịch", () => {
    expect(pickYear("1816-03-04", 1900)).toBe(1816);
    expect(pickYear("1816", null)).toBe(1816);
    expect(pickYear(null, 1731)).toBe(1731);
    expect(pickYear(null, null)).toBeNull();
  });
});

describe("estimateBirthYears — ví dụ trong giáo trình tr.68", () => {
  // con thứ ba sinh 1818 → anh cả 1816 → cha 1731 (cha sinh con đầu lòng lúc 25 tuổi).
  const fams: GFamily[] = [
    { id: "f0", husband_id: "cha", wife_id: "me" },
    { id: "f1", husband_id: "cha2", wife_id: null },
  ];
  it("anh em: lệch 2 năm mỗi thứ tự", () => {
    const persons = [
      P("cha", { birth_year: 1731 }),
      P("me"),
      P("a", { birth_order: 1, birth_family_id: "f0" }),
      P("b", { birth_order: 3, birth_year: 1818, birth_family_id: "f0" }),
    ];
    const est = estimateBirthYears(persons, fams);
    const a = est.filter((e) => e.personId === "a");
    expect(a).toHaveLength(1);
    expect(a[0]).toMatchObject({
      personId: "a",
      year: 1814,
      basis: "sibling",
      fromId: "b",
      confidence: "high",
    });
  });
  it("con trưởng theo cha: +25; con đầu lòng suy ngược cho cha: −25", () => {
    const persons = [
      P("cha", { birth_year: 1731 }),
      P("me"),
      P("a", { birth_order: 1, birth_family_id: "f0" }),
    ];
    expect(estimateBirthYears(persons, fams)[0]).toMatchObject({
      personId: "a",
      year: 1756,
      basis: "parent",
    });
    const rev = [
      P("cha"),
      P("me"),
      P("a", { birth_year: 1756, birth_family_id: "f0" }),
    ];
    expect(
      estimateBirthYears(rev, fams).find((e) => e.personId === "cha"),
    ).toMatchObject({ year: 1731, basis: "child" });
  });
  it("không chồng ước tính lên ước tính", () => {
    const persons = [P("cha"), P("me"), P("a", { birth_family_id: "f0" })];
    expect(estimateBirthYears(persons, fams)).toEqual([]);
  });
});

describe("findAnomalies", () => {
  const fams: GFamily[] = [{ id: "f0", husband_id: "cha", wife_id: "me" }];
  it("con sinh trước cha; cha mẹ quá trẻ; sinh sau khi cha mất", () => {
    const base = [
      P("cha", { birth_year: 1900, death_year: 1950 }),
      P("me", { gender: "F", birth_year: 1905 }),
    ];
    const a = findAnomalies(
      [...base, P("c", { birth_year: 1890, birth_family_id: "f0" })],
      fams,
    );
    expect(a.map((x) => x.kind)).toContain("child_before_parent");
    const young = findAnomalies(
      [...base, P("c", { birth_year: 1910, birth_family_id: "f0" })],
      fams,
    );
    expect(young.map((x) => x.kind)).toEqual(
      expect.arrayContaining(["parent_too_young"]),
    );
    const posthumous = findAnomalies(
      [...base, P("c", { birth_year: 1960, birth_family_id: "f0" })],
      fams,
    );
    expect(posthumous.map((x) => x.kind)).toContain("born_after_father_death");
  });
  it("mất trước sinh, thọ quá mức, còn sống quá già, trùng thứ tự con", () => {
    const list = findAnomalies(
      [
        P("x", { birth_year: 1900, death_year: 1890 }),
        P("y", { birth_year: 1800, death_year: 1930 }),
        P("z", { birth_year: 1800, is_living: true }),
        P("s1", { birth_order: 1, birth_family_id: "f0" }),
        P("s2", { birth_order: 1, birth_family_id: "f0" }),
      ],
      fams,
      2026,
    );
    const kinds = list.map((x) => x.kind);
    expect(kinds).toEqual(
      expect.arrayContaining([
        "death_before_birth",
        "lifespan_too_long",
        "living_too_old",
        "duplicate_birth_order",
      ]),
    );
    expect(kinds.filter((k) => k === "duplicate_birth_order")).toHaveLength(1);
  });
  it("dữ liệu bình thường không báo gì", () => {
    const ok = findAnomalies(
      [
        P("cha", { birth_year: 1900, death_year: 1970 }),
        P("me", { gender: "F", birth_year: 1905 }),
        P("c", { birth_year: 1928, birth_family_id: "f0" }),
      ],
      fams,
    );
    expect(ok).toEqual([]);
  });
});

describe("computeStats", () => {
  it("đếm đúng các chỉ số của mục VIII", () => {
    const fams: GFamily[] = [
      { id: "f0", husband_id: "a", wife_id: "b" },
      { id: "f1", husband_id: "a", wife_id: "c" },
    ];
    const s = computeStats(
      [
        P("a", {
          birth_year: 1900,
          death_year: 1985,
          has_anniversary: true,
          education: "Cử nhân",
        }),
        P("b", { gender: "F", birth_year: 1905, death_year: 1960 }),
        P("c", { gender: "F", is_living: true }),
        P("d", { birth_year: 1940, death_year: 1947 }),
        P("e", {
          death_circumstance: "hy_sinh",
          lifespan_years: 21,
          occupation: "Giáo viên",
        }),
      ],
      fams,
    );
    expect(s).toMatchObject({
      total: 5,
      living: 1,
      deceased: 4,
      male: 3,
      female: 2,
      lifespanKnown: 4,
      lived60: 1,
      lived80: 1,
      diedYoung: 1,
      killedInAction: 1,
      educated: 1,
      withOccupation: 1,
      remarried: 1,
      multipleWives: 1,
      marriages: 2,
      withAnniversary: 1,
    });
  });
});

describe("computeStats — hôn nhân", () => {
  it("bỏ gia đình chỉ có một người và bản ghi trùng cặp; đếm theo vợ/chồng khác nhau", () => {
    const fams: GFamily[] = [
      { id: "f0", husband_id: "a", wife_id: "b" },
      { id: "f1", husband_id: "a", wife_id: "b" }, // trùng cặp
      { id: "f2", husband_id: "a", wife_id: null }, // chỉ có cha
      { id: "f3", husband_id: "c", wife_id: "d" },
      { id: "f4", husband_id: "c", wife_id: "e" }, // c có hai vợ
    ];
    const s = computeStats([P("a"), P("b", { gender: "F" }), P("c"), P("d", { gender: "F" }), P("e", { gender: "F" })], fams);
    expect(s.remarried).toBe(1); // chỉ c
    expect(s.multipleWives).toBe(1);
    expect(s.marriages).toBe(3); // a-b, c-d, c-e
  });
  it("bỏ cặp có người đã xoá (gia đình còn trỏ tới người không còn trong cây)", () => {
    const fams: GFamily[] = [
      { id: "f0", husband_id: "a", wife_id: "b" },
      { id: "f1", husband_id: "a", wife_id: "da-xoa" },
    ];
    const s = computeStats([P("a"), P("b", { gender: "F" })], fams);
    expect(s.marriages).toBe(1);
    expect(s.remarried).toBe(0);
  });
});

describe("patrilinealIds", () => {
  it("không gồm con của con gái", () => {
    const persons = [
      { id: "to", gender: "M" as const, is_root: true },
      { id: "con-trai", gender: "M" as const, birth_family_id: "f0" },
      { id: "con-gai", gender: "F" as const, birth_family_id: "f0" },
      { id: "chau-noi", gender: "M" as const, birth_family_id: "f1" },
      { id: "chau-ngoai", gender: "M" as const, birth_family_id: "f2" },
    ];
    const fams: GFamily[] = [
      { id: "f0", husband_id: "to", wife_id: null },
      { id: "f1", husband_id: "con-trai", wife_id: null },
      { id: "f2", husband_id: "re", wife_id: "con-gai" },
    ];
    const s = patrilinealIds(persons, fams) as Set<string>;
    expect([...s].sort()).toEqual(["chau-noi", "con-gai", "con-trai", "to"]);
    expect(patrilinealIds([{ id: "x", gender: "M" as const }], [])).toBeNull();
  });
});

describe("hoiAncestors", () => {
  it("tổ tiên quá 4 đời tính từ thế hệ trẻ nhất còn sống", () => {
    const persons = [
      { id: "g1", full_name: "Tổ", is_living: false, generation: 1 },
      { id: "g2", full_name: "Cụ", is_living: false, generation: 2 },
      { id: "g3", full_name: "Ông", is_living: false, generation: 3 },
      { id: "g6", full_name: "Con", is_living: true, generation: 6 },
      { id: "g5", full_name: "Cha", is_living: true, generation: 5 },
    ];
    const r = hoiAncestors(persons);
    expect(r.maxLivingGeneration).toBe(6);
    expect(r.ancestors.map((a) => a.id)).toEqual(["g1", "g2"]);
    expect(
      hoiAncestors([
        { id: "x", full_name: "X", is_living: false, generation: 1 },
      ]).ancestors,
    ).toEqual([]);
  });
});
