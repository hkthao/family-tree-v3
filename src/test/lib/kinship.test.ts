import { describe, expect, it } from "vitest";

import { computeKinship, type KinshipPerson } from "@/lib/kinship";

/**
 * Build a small fixture clan. IDs are mnemonic:
 *   - ON, BN = ông nội, bà nội
 *   - OG, BG = ông ngoại, bà ngoại
 *   - F = bố
 *   - M = mẹ
 *   - BR_F_OLDER, BR_F_YOUNGER = anh/em ruột của bố (paternal uncles)
 *   - SIS_F = chị/em gái của bố (paternal aunt)
 *   - BR_M = cậu (maternal uncle)
 *   - SIS_M = dì (maternal aunt)
 *   - ME, SIB = self + sibling
 *   - CHILD = self's son
 *   - COUSIN_P = cousin via father's brother
 */
function buildClan(): Map<string, KinshipPerson> {
  const p = (
    id: string,
    full_name: string,
    gender: "M" | "F",
    birth_year: number | null,
    father_id: string | null,
    mother_id: string | null,
  ): KinshipPerson => ({
    id,
    full_name,
    gender,
    birth_year,
    father_id,
    mother_id,
  });

  const arr: KinshipPerson[] = [
    p("ON", "Ông nội", "M", 1920, null, null),
    p("BN", "Bà nội", "F", 1925, null, null),
    p("OG", "Ông ngoại", "M", 1922, null, null),
    p("BG", "Bà ngoại", "F", 1927, null, null),

    p("F", "Bố", "M", 1955, "ON", "BN"),
    p("BR_F_OLDER", "Bác trai", "M", 1950, "ON", "BN"),
    p("BR_F_YOUNGER", "Chú", "M", 1960, "ON", "BN"),
    p("SIS_F", "Cô", "F", 1958, "ON", "BN"),

    p("M", "Mẹ", "F", 1957, "OG", "BG"),
    p("BR_M", "Cậu", "M", 1960, "OG", "BG"),
    p("SIS_M", "Dì", "F", 1963, "OG", "BG"),

    p("ME", "Tôi", "M", 1985, "F", "M"),
    p("SIB_YOUNGER", "Em gái ruột", "F", 1990, "F", "M"),
    p("CHILD", "Con trai", "M", 2015, "ME", null),

    // first cousin via paternal uncle
    p("COUSIN_P", "Anh họ", "M", 1980, "BR_F_OLDER", null),
    // first cousin via maternal aunt (younger than ME)
    p("COUSIN_M", "Em họ", "F", 1992, null, "SIS_M"),

    // half-sibling: same father, different mother
    p("HALF", "Em cùng cha", "M", 2000, "F", null),
  ];
  return new Map(arr.map((x) => [x.id, x]));
}

describe("computeKinship — direct lineage", () => {
  const clan = buildClan();

  it("ME → F: father", () => {
    const r = computeKinship("ME", "F", clan);
    expect(r.kind).toBe("direct_descendant");
    expect(r.aCallsB).toBe("cha");
    expect(r.bCallsA).toBe("con trai");
  });

  it("ME → M: mother", () => {
    const r = computeKinship("ME", "M", clan);
    expect(r.aCallsB).toBe("mẹ");
    expect(r.bCallsA).toBe("con trai");
  });

  it("ME → ON: paternal grandfather", () => {
    const r = computeKinship("ME", "ON", clan);
    expect(r.kind).toBe("direct_descendant");
    expect(r.aCallsB).toBe("ông nội");
    expect(r.bCallsA).toBe("cháu trai");
  });

  it("ME → BG: maternal grandmother", () => {
    const r = computeKinship("ME", "BG", clan);
    expect(r.aCallsB).toBe("bà ngoại");
  });

  it("ME → CHILD: son", () => {
    const r = computeKinship("ME", "CHILD", clan);
    expect(r.kind).toBe("direct_descendant");
    expect(r.aCallsB).toBe("con trai");
    expect(r.bCallsA).toBe("cha");
  });
});

describe("computeKinship — siblings", () => {
  const clan = buildClan();

  it("ME → SIB_YOUNGER: full younger sister", () => {
    const r = computeKinship("ME", "SIB_YOUNGER", clan);
    expect(r.kind).toBe("sibling");
    expect(r.aCallsB).toBe("em gái ruột");
    expect(r.bCallsA).toBe("anh ruột");
  });

  it("ME → HALF: half-sibling (same father)", () => {
    const r = computeKinship("ME", "HALF", clan);
    expect(r.kind).toBe("sibling");
    expect(r.aCallsB).toBe("em trai cùng cha");
    expect(r.bCallsA).toBe("anh cùng cha");
  });
});

describe("computeKinship — uncle/aunt", () => {
  const clan = buildClan();

  it("ME → BR_F_OLDER: bác (older paternal uncle)", () => {
    const r = computeKinship("ME", "BR_F_OLDER", clan);
    expect(r.kind).toBe("uncle_aunt");
    expect(r.aCallsB).toBe("bác");
    expect(r.bCallsA).toBe("cháu trai");
  });

  it("ME → BR_F_YOUNGER: chú (younger paternal uncle)", () => {
    const r = computeKinship("ME", "BR_F_YOUNGER", clan);
    expect(r.aCallsB).toBe("chú");
  });

  it("ME → SIS_F: cô (paternal aunt, gender-only)", () => {
    const r = computeKinship("ME", "SIS_F", clan);
    expect(r.aCallsB).toBe("cô");
  });

  it("ME → BR_M: cậu (maternal uncle)", () => {
    const r = computeKinship("ME", "BR_M", clan);
    expect(r.aCallsB).toBe("cậu");
  });

  it("ME → SIS_M: dì (maternal aunt)", () => {
    const r = computeKinship("ME", "SIS_M", clan);
    expect(r.aCallsB).toBe("dì");
  });

  it("BR_F_OLDER → ME: cháu trai (reverse direction)", () => {
    const r = computeKinship("BR_F_OLDER", "ME", clan);
    expect(r.kind).toBe("uncle_aunt");
    expect(r.aCallsB).toBe("cháu trai");
    expect(r.bCallsA).toBe("bác");
  });
});

describe("computeKinship — cousins", () => {
  const clan = buildClan();

  it("ME → COUSIN_P: anh họ (paternal first cousin, older)", () => {
    const r = computeKinship("ME", "COUSIN_P", clan);
    expect(r.kind).toBe("cousin");
    expect(r.aCallsB).toBe("anh họ");
    expect(r.bCallsA).toBe("em trai họ");
  });

  it("ME → COUSIN_M: em họ (maternal first cousin, younger female)", () => {
    const r = computeKinship("ME", "COUSIN_M", clan);
    expect(r.kind).toBe("cousin");
    expect(r.aCallsB).toBe("em gái họ");
    expect(r.bCallsA).toBe("anh họ");
  });
});

describe("computeKinship — edges", () => {
  const clan = buildClan();

  it("same person", () => {
    const r = computeKinship("ME", "ME", clan);
    expect(r.kind).toBe("same");
  });

  it("unrelated (different roots)", () => {
    const unrelated = new Map(clan);
    unrelated.set("STRANGER", {
      id: "STRANGER",
      full_name: "Người ngoài",
      gender: "M",
      birth_year: 1980,
      father_id: null,
      mother_id: null,
    });
    const r = computeKinship("ME", "STRANGER", unrelated);
    expect(r.kind).toBe("unrelated");
  });

  it("missing person id", () => {
    const r = computeKinship("ME", "DOES_NOT_EXIST", clan);
    expect(r.kind).toBe("unrelated");
  });

  it("falls back to bác/chú when ages unknown", () => {
    const partial = new Map(clan);
    const oldUncle = clan.get("BR_F_OLDER")!;
    partial.set("BR_F_OLDER", { ...oldUncle, birth_year: null });
    const fatherNoYear = clan.get("F")!;
    partial.set("F", { ...fatherNoYear, birth_year: null });
    const r = computeKinship("ME", "BR_F_OLDER", partial);
    expect(r.aCallsB).toBe("bác/chú");
  });
});

describe("computeKinship — nhiều đời, hai chi", () => {
  type Extra = Partial<KinshipPerson>;
  const m = new Map<string, KinshipPerson>();
  const p = (
    id: string,
    gender: "M" | "F",
    year: number,
    father_id: string | null = null,
    extra: Extra = {},
  ) =>
    m.set(id, {
      id,
      full_name: id,
      gender,
      birth_year: year,
      father_id,
      mother_id: null,
      ...extra,
    });
  p("to", "M", 1880);
  p("ong", "M", 1900, "to");
  p("ongEm", "M", 1905, "to");
  p("baCo", "F", 1910, "to");
  p("bo", "M", 1930, "ong");
  p("chuRuot", "M", 1935, "ong");
  p("conChu", "M", 1955, "chuRuot");
  p("chuHo", "M", 1925, "ongEm"); // chi dưới nhưng nhiều tuổi hơn bố
  p("toi", "M", 1960, "bo");
  p("con", "M", 1990, "toi");
  let prev = "to";
  for (let i = 1; i <= 12; i++) {
    p(`d${i}`, "M", 1880 + i * 25, prev);
    prev = `d${i}`;
  }
  const terms = (a: string, b: string) => {
    const r = computeKinship(a, b, m);
    return [r.aCallsB, r.bCallsA];
  };

  it("em của ông nội là ông chú / bà cô, không phải ông bà nội", () => {
    expect(terms("toi", "ongEm")).toEqual(["ông chú", "cháu trai"]);
    expect(terms("toi", "baCo")).toEqual(["bà cô", "cháu trai"]);
    expect(terms("ongEm", "toi")).toEqual(["cháu trai", "ông chú"]);
  });

  it("con của chú là em dù nhiều tuổi hơn (trọng chi)", () => {
    expect(terms("toi", "conChu")).toEqual(["em trai họ", "anh họ"]);
  });

  it("anh em họ của bố: chú họ theo chi, không theo tuổi", () => {
    expect(terms("toi", "chuHo")).toEqual(["chú họ", "cháu trai họ"]);
    expect(terms("con", "chuHo")).toEqual(["ông chú họ", "cháu trai họ"]);
    expect(computeKinship("toi", "chuHo", m).reason).toContain("tạm tính");
  });

  it("thứ tự con trong nhà thắng năm sinh", () => {
    const n = new Map(m);
    n.set("ong", { ...m.get("ong")!, birth_order: 2 });
    n.set("ongEm", { ...m.get("ongEm")!, birth_order: 1 });
    expect(computeKinship("toi", "ongEm", n).aCallsB).toBe("ông bác");
  });

  it("tổ tiên xa hơn 8 đời vẫn nhận ra", () => {
    expect(terms("d3", "to")).toEqual(["cụ ông", "chắt trai"]);
    expect(terms("d12", "to")).toEqual([
      "tổ đời trên thứ 12",
      "cháu đời thứ 12",
    ]);
  });
});

describe("computeKinship — qua hôn nhân", () => {
  const m = new Map<string, KinshipPerson>();
  const p = (
    id: string,
    gender: "M" | "F",
    year: number,
    father_id: string | null = null,
    spouse_ids: string[] = [],
  ) =>
    m.set(id, {
      id,
      full_name: id,
      gender,
      birth_year: year,
      father_id,
      mother_id: null,
      spouse_ids,
    });
  p("ong", "M", 1900);
  p("bo", "M", 1930, "ong", ["me"]);
  p("me", "F", 1932, null, ["bo"]);
  p("chu", "M", 1935, "ong", ["thim"]);
  p("thim", "F", 1938, null, ["chu"]);
  p("toi", "M", 1960, "bo", ["vo"]);
  p("vo", "F", 1962, null, ["toi"]);
  p("em", "F", 1965, "bo", ["emRe"]);
  p("emRe", "M", 1960, null, ["em"]);
  p("conChu", "M", 1955, "chu", ["vanBe"]);
  p("vanBe", "F", 1958, null, ["conChu"]);
  const terms = (a: string, b: string) => {
    const r = computeKinship(a, b, m);
    return [r.aCallsB, r.bCallsA];
  };

  it("vợ chồng", () => {
    expect(terms("toi", "vo")).toEqual(["vợ", "chồng"]);
  });

  it("vợ của chú là thím, em rể theo vai em gái", () => {
    expect(terms("toi", "thim")).toEqual(["thím", "cháu trai"]);
    expect(terms("toi", "emRe")).toEqual(["em rể", "anh vợ"]);
    expect(terms("toi", "vanBe")).toEqual(["em dâu họ", "anh họ"]);
  });

  it("dâu gọi theo chồng", () => {
    expect(terms("vo", "bo")).toEqual(["cha chồng", "con dâu"]);
    expect(terms("vo", "chu")).toEqual(["chú", "cháu dâu"]);
  });

  it("cả hai đều là dâu / rể", () => {
    expect(terms("vo", "thim")).toEqual(["thím", "cháu dâu"]);
    expect(terms("vo", "emRe")).toEqual(["em rể", "chị dâu"]);
  });

  it("người ngoài vẫn không liên hệ", () => {
    p("la", "M", 1970);
    expect(computeKinship("toi", "la", m).kind).toBe("unrelated");
  });
});
