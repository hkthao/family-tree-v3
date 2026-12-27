import { describe, expect, it } from "vitest";

import {
  buildLadder,
  descendantLine,
  defaultLadderSide,
  isMidLineTop,
  estimateBirthYears,
  pickSprite,
  spriteKind,
} from "@/lib/ladder/ladder";
import {
  buildRelationsIndex,
  type RelFamily,
  type RelPerson,
} from "@/lib/relations";

const P = (
  id: string,
  gender: "M" | "F",
  birth: string | null,
  fam: string | null,
  extra: Partial<RelPerson> = {},
): RelPerson => ({
  id,
  full_name: id,
  gender,
  is_living: false,
  is_root: false,
  birth_date: birth,
  death_date: null,
  generation: null,
  birth_family_id: fam,
  birth_order: null,
  birth_place: null,
  burial_place: null,
  lifespan_years: null,
  ...extra,
});
const F = (id: string, h: string | null, w: string | null): RelFamily => ({
  id,
  husband_id: h,
  wife_id: w,
  spouse_order: 1,
  created_at: null,
});

describe("bậc thang tổ tông", () => {
  // ông(1900) → cha(không năm) → tôi(1990, còn sống) → con(không năm)
  const persons = [
    P("ong", "M", "1900", null),
    P("ba", "F", null, null),
    P("cha", "M", null, "f1"),
    P("me", "F", null, null),
    P("toi", "M", "1990", "f2", { is_living: true }),
    P("con", "F", null, "f3", { is_living: true }),
  ];
  const families = [
    F("f1", "ong", "ba"),
    F("f2", "cha", "me"),
    F("f3", "toi", null),
  ];
  const idx = buildRelationsIndex(persons, families);

  it("ước tính năm sinh thiếu từ người thân", () => {
    const m = estimateBirthYears(idx, 2026);
    expect(m.get("toi")).toEqual({ year: 1990, estimated: false });
    expect(m.get("cha")).toMatchObject({ estimated: true });
    expect(m.get("cha")!.year).toBeGreaterThan(1920);
    expect(m.get("cha")!.year).toBeLessThan(1970);
    expect(m.get("con")!.year).toBeGreaterThan(1990);
  });

  it("dựng 18 bậc: bản thân ở bậc 10, tổ tiên bên trên, con bên dưới", () => {
    const s = buildLadder(idx, "toi", "noi", 2026);
    expect(s).toHaveLength(18);
    expect(s[9].person?.id).toBe("toi");
    expect(s[8].person?.id).toBe("cha");
    expect(s[7].person?.id).toBe("ong");
    expect(s[6].empty).toBe(true);
    expect(s[10].person?.id).toBe("con");
    expect(s[11].empty).toBe(true);
  });

  it("chọn hình theo tuổi + giới, trang phục cổ chỉ từ 45 tuổi", () => {
    expect(pickSprite("M", 1, 2025)).toBe("nhi-ton-nam");
    expect(pickSprite("F", 10, 2016)).toBe("chau-nu");
    expect(pickSprite("M", 22, 2004)).toBe("thanh-nien-nam");
    expect(pickSprite("F", 36, 1990)).toBe("ban-than-nu");
    expect(pickSprite("M", 70, 1890)).toBe("to-nam-3");
    expect(pickSprite("M", 70, 1500)).toBe("to-nam-1");
    expect(pickSprite("M", 30, 1500)).toBe("trung-nien-nam-co"); // mất sớm vẫn mặc cổ trang, không thành áo sơ mi
    expect(pickSprite("M", 10, 1500)).toBe("hoang-tu-be"); // trẻ thời cổ: hình hoàng tử nhỏ
    expect(pickSprite("M", 10, 1500, 1)).toBe("chau-nam");
    expect(pickSprite("F", 80, 1960)).toBe("to-nu-3");
  });

  it("người cổ trang dưới 60 tuổi xoay vòng quan lại / võ tướng / hoàng tộc", () => {
    const m = [0, 1, 2, 3].map((r) => pickSprite("M", 40, 1700, r));
    expect(new Set(m).size).toBe(4);
    expect(m).toContain("vo-tuong-nam");
    const f = [0, 1, 2, 3].map((r) => pickSprite("F", 40, 1700, r));
    expect(f).toContain("hoang-toc-nu");
  });

  it("người hiện đại 30–54 tuổi xen kẽ hình hiện đại theo bậc", () => {
    expect(pickSprite("M", 40, 1980, 0)).toBe("ban-than-nam");
    expect(pickSprite("M", 40, 1980, 1)).toBe("hien-dai-nam");
    expect(pickSprite("F", 50, 1970, 1)).toBe("hien-dai-nu");
    expect(pickSprite("M", 10, 2010, 1)).toBe("chau-nam");
  });

  it("trẻ và người trẻ thời cổ dùng hình hoàng tử / công chúa", () => {
    expect(pickSprite("M", 20, 1700, 0)).toBe("hoang-tu");
    expect(pickSprite("F", 20, 1700, 1)).toBe("trung-nien-nu-co");
    expect(pickSprite("F", 15, 1700, 1)).toBe("cong-chua");
    expect(pickSprite("M", 8, 1700, 0)).toBe("hoang-tu-be");
    expect(pickSprite("F", 8, 1700, 2)).toBe("cong-chua-be");
    expect(pickSprite("F", 8, 1700, 1)).toBe("chau-nu");
    expect(pickSprite("M", 8, 1980, 0)).toBe("chau-nam");
  });

  it("nhóm hình theo vai trò / nghề nghiệp", () => {
    expect(spriteKind("vua", null)).toBe("hoang");
    expect(spriteKind(null, "Tri huyện")).toBe("quan");
    expect(spriteKind(null, "Phan Quang")).toBeNull(); // "quan" không khớp "Quang"
    expect(spriteKind(null, "Thầy giáo")).toBe("nho");
    expect(spriteKind(null, "Kế toán")).toBeNull();
    expect(spriteKind(null, "Đại tướng")).toBe("vo");
    expect(spriteKind("danh_tuong", "")).toBe("vo");
  });

  it("người thời cổ có vai trò: mặc đúng trang phục, bất kể tuổi", () => {
    expect(pickSprite("M", 70, 1500, 0, { role: "danh_tuong" })).toBe(
      "vo-tuong-nam",
    );
    expect(pickSprite("F", 30, 1700, 0, { occupation: "Hoàng hậu" })).toBe(
      "hoang-toc-nu",
    );
    expect(pickSprite("M", 50, 1700, 0, { occupation: "Quan tri phủ" })).toBe(
      "quan-lai-nam",
    );
  });

  it("hình theo nghề: đúng thời đại và giới tính", () => {
    expect(pickSprite("M", 30, 1980, 0, { occupation: "Bộ đội" })).toBe(
      "bo-doi-nam",
    );
    expect(pickSprite("F", 40, 1975, 0, { occupation: "Bác sĩ" })).toBe(
      "bac-si-nu",
    );
    expect(pickSprite("F", 45, 1970, 0, { occupation: "Cô giáo" })).toBe(
      "giao-vien-nu",
    );
    expect(pickSprite("M", 50, 1700, 0, { occupation: "Thầy đồ" })).toBe(
      "nho-si-nam",
    );
    expect(pickSprite("M", 50, 1700, 0, { occupation: "Làm ruộng" })).toBe(
      "nong-dan-nam",
    );
    expect(pickSprite("F", 50, 1990, 0, { occupation: "Nông dân" })).toBe(
      "nong-dan-nu",
    );
    expect(pickSprite("F", 30, 1700, 0, { occupation: "Nữ quan" })).toBe(
      "nu-quan",
    );
    // nhóm chỉ có hình nam: nữ rơi về cách chọn theo tuổi
    expect(pickSprite("F", 30, 1700, 0, { occupation: "Thầy cúng" })).not.toBe(
      "thay-cung",
    );
    // nghề chưa có hình thời hiện đại (quan lại): chọn theo tuổi
    expect(pickSprite("M", 40, 1980, 0, { occupation: "Tri huyện" })).toBe(
      "ban-than-nam",
    );
  });

  it("hình xen kẽ cho người hiện đại lớn tuổi, thiếu nữ và bé gái thời cổ", () => {
    expect(pickSprite("M", 80, 1940, 1)).toBe("cu-ong-hien-dai");
    expect(pickSprite("F", 80, 1940, 0)).toBe("to-nu-3");
    expect(pickSprite("F", 22, 2000, 1)).toBe("thanh-nien-nu-hai");
    expect(pickSprite("F", 1, 1700, 0)).toBe("be-gai-co");
  });
});

describe("isMidLineTop — chỉ người đầu dòng mới là Thuỷ tổ", () => {
  const p = (generation: number | null) =>
    ({ generation }) as Parameters<typeof isMidLineTop>[0]["person"];

  it("còn tổ tiên phía trên, hoặc đời lớn hơn 1, thì gọi là Tiên tổ", () => {
    expect(isMidLineTop({ index: 0, person: p(8), moreAbove: true }, 0)).toBe(
      true,
    );
    expect(isMidLineTop({ index: 0, person: p(8), top: true }, 0)).toBe(true);
    expect(isMidLineTop({ index: -3, person: p(5) }, 0)).toBe(true);
  });

  it("người đầu dòng đời 1 hoặc chưa ghi đời, và bậc dưới, giữ nhãn cũ", () => {
    expect(isMidLineTop({ index: -7, person: p(1), top: true }, 0)).toBe(false);
    expect(isMidLineTop({ index: 0, person: p(null), top: true }, 0)).toBe(
      false,
    );
    expect(isMidLineTop({ index: 1, person: p(8) }, 0)).toBe(false);
  });
});

describe("bậc thang lấy hết đời lên trên", () => {
  // d1 → d2 → … → d20, mỗi đời một con trai.
  const persons = Array.from({ length: 20 }, (_, i) =>
    P(`d${i + 1}`, "M", null, i ? `f${i}` : null, { generation: i + 1 }),
  );
  const idx = buildRelationsIndex(
    persons,
    Array.from({ length: 19 }, (_, i) => F(`f${i + 1}`, `d${i + 1}`, null)),
  );
  const people = (id: string) =>
    buildLadder(idx, id, "noi").filter((x) => x.person);

  it("đời 17 thấy tới đời 1, phần con cháu nhường chỗ", () => {
    const l = people("d17");
    expect(l[0].person?.id).toBe("d1");
    expect(l[0].top).toBe(true);
    expect(l).toHaveLength(18); // 16 tổ tiên + bản thân + 1 con
  });

  it("quá 17 đời thì giữ 17 đời gần nhất và đánh dấu còn nữa", () => {
    const l = people("d20");
    expect(l[0].person?.id).toBe("d3");
    expect(l[0].moreAbove).toBe(true);
    expect(l).toHaveLength(18);
  });
});

describe("cha mẹ theo giới tính, không theo ô chồng / vợ", () => {
  const persons = [
    P("ongngoai", "M", "1949", null),
    P("me", "F", "1979", "f1"),
    P("cha", "M", null, null),
    P("con", "F", "2012", "f2", { is_living: true }),
  ];
  // Mẹ bị lưu ở ô chồng, cha ở ô vợ.
  const idx = buildRelationsIndex(persons, [
    F("f1", "ongngoai", null),
    F("f2", "me", "cha"),
  ]);
  const at = (side: "noi" | "ngoai", i: number) =>
    buildLadder(idx, "con", side)[i].person?.id;

  it("bên nội lấy người nam làm cha, bên ngoại lấy người nữ làm mẹ", () => {
    expect(at("noi", 8)).toBe("cha");
    expect(at("ngoai", 8)).toBe("me");
    expect(at("ngoai", 7)).toBe("ongngoai");
  });

  it("phía cha không có ông bà thì mặc định xem theo mẹ", () => {
    expect(defaultLadderSide(idx, "con")).toBe("ngoai");
    expect(defaultLadderSide(idx, "me")).toBe("noi");
  });
});

describe("dòng họ lịch sử mặc theo địa vị, không lẫn nông dân", () => {
  // 20 đời xen nam nữ theo dòng cha, con út là nữ.
  const persons = Array.from({ length: 12 }, (_, i) =>
    P(`v${i}`, i === 11 ? "F" : "M", null, i ? `g${i - 1}` : null),
  );
  const idx = buildRelationsIndex(
    persons,
    Array.from({ length: 11 }, (_, i) => F(`g${i}`, `v${i}`, null)),
  );
  const plain =
    /^(nong-dan|to-nu-[234]|trung-nien|hien-dai|ban-than|thanh-nien)/;

  it.each(["royal", "official", "military"] as const)("%s", (category) => {
    const sprites = buildLadder(idx, "v11", "noi", 2026, category)
      .filter((x) => x.person)
      .map((x) => x.sprite);
    expect(sprites).toHaveLength(12);
    expect(sprites.filter((x) => plain.test(x))).toEqual([]);
  });

  it("ghi rõ nghề thì theo nghề; người sinh sau 1900 giữ hình hiện đại", () => {
    expect(
      pickSprite("M", 40, 1700, 0, {
        category: "royal",
        occupation: "nông dân",
      }),
    ).toBe("nong-dan-nam");
    expect(pickSprite("F", 40, 1980, 0, { category: "royal" })).toBe(
      "ban-than-nu",
    );
  });
});

describe("đời trên không trông trẻ hơn đời dưới", () => {
  it.each([
    ["năm sinh gần đây", "2025", { is_living: true }, 2025, false],
    [
      "năm sinh suy từ vợ rồi kẹp về hiện tại",
      null,
      { is_living: true },
      2026,
      true,
    ],
    ["ngày mất trước ngày sinh", "2025", { death_date: "2024" }, 2025, false],
    ["tuổi thọ thấp", "2025", { lifespan_years: 1 }, 2025, false],
  ] as const)(
    "vẽ cha và ông nội trưởng thành khi %s",
    (_, birth, extra, year, estimated) => {
      const idx = buildRelationsIndex(
        [
          P("ông", "M", "2026", null, { is_living: true }),
          P("cha", "M", birth, "f1", extra),
          P("mẹ", "F", "2100", null, { is_living: true }),
          P("bé", "M", "2025", "f2", { is_living: true }),
        ],
        [F("f1", "ông", null), F("f2", "cha", "mẹ")],
      );
      const slots = buildLadder(idx, "bé", "noi", 2026);
      // Ông đã có cháu: vẽ người cao tuổi.
      expect(slots[7]).toMatchObject({ scale: 1 });
      expect(slots[7].sprite).toMatch(/^to-nam/);
      expect(slots[8]).toMatchObject({
        birthYear: year,
        estimated,
        scale: 1,
      });
      // Người đã có con mà tuổi không tin được: vẽ tuổi trung niên, không phải trẻ con.
      expect(slots[8].sprite).toMatch(/^(ban-than-nam|hien-dai-nam)/);
      expect(slots[9]).toMatchObject({ sprite: "nhi-ton-nam", scale: 0.34 });
    },
  );

  it("không có ngày sinh nào trong nhà thì người đang chọn không bị vẽ thành em bé", () => {
    // Anh chị em sinh gần đây kéo năm đoán của cả nhà về hiện tại.
    const idx = buildRelationsIndex(
      [
        P("cha", "M", null, null, { is_living: true }),
        P("tôi", "M", null, "f1", { is_living: true }),
        P("em", "M", "2025", "f1", { is_living: true }),
      ],
      [F("f1", "cha", null)],
    );
    const slots = buildLadder(idx, "tôi", "noi", 2026);
    expect(slots[9].sprite).not.toBe("nhi-ton-nam");
    expect(slots[9].scale).toBe(1);
    expect(slots[8].scale).toBe(1);
  });

  it("không biết tuổi thì càng nhiều đời con cháu càng vẽ lớn tuổi", () => {
    const idx = buildRelationsIndex(
      [
        P("cụ", "M", null, null, { is_living: true }),
        P("ông", "M", null, "f0", { is_living: true }),
        P("cha", "M", null, "f1", { is_living: true }),
        P("tôi", "M", null, "f2", { is_living: true }),
        P("con", "M", "2025", "f3", { is_living: true }),
      ],
      [
        F("f0", "cụ", null),
        F("f1", "ông", null),
        F("f2", "cha", null),
        F("f3", "tôi", null),
      ],
    );
    const slots = buildLadder(idx, "tôi", "noi", 2026);
    // tôi (có 1 đời con) trung niên; cha (có cháu) và ông, cụ (có chắt) là người cao tuổi.
    expect(slots[9].sprite).not.toBe("nhi-ton-nam");
    expect(slots[8].sprite).not.toBe(slots[9].sprite);
    expect([slots[6].scale, slots[7].scale, slots[8].scale]).toEqual([1, 1, 1]);
  });

  it("tính cả con ngoài nhánh đang xem khi chọn hình cho mẹ", () => {
    const idx = buildRelationsIndex(
      [
        P("mẹ", "F", "2026", null, { is_living: true }),
        P("bé", "M", "2025", "f1", { is_living: true }),
        P("anh", "M", "1986", "f1", { is_living: true }),
      ],
      [F("f1", null, "mẹ")],
    );
    const slots = buildLadder(idx, "mẹ", "ngoai", 2026, null, {
      only: true,
      childId: "bé",
    });
    expect(slots[9]).toMatchObject({
      birthYear: 2026,
      age: 0,
      sprite: "to-nu-5",
      scale: 1,
    });
    expect(slots[10]).toMatchObject({ sprite: "nhi-ton-nam", scale: 0.34 });
  });

  // Nhiều đời liền cùng thọ 65 (cùng ra một hình): trước đây hình trùng bị đổi sang hình trung niên.
  const persons = Array.from({ length: 15 }, (_, i) =>
    P(`d${i + 1}`, "M", String(1900 + i), i ? `f${i}` : null, {
      death_date: `${1965 + i}-01-01`,
    }),
  );
  const idx = buildRelationsIndex(
    persons,
    Array.from({ length: 14 }, (_, i) => F(`f${i + 1}`, `d${i + 1}`, null)),
  );

  it("cụ ông chỉ dùng hình người già, hai bậc liền nhau vẫn khác hình", () => {
    const slots = buildLadder(idx, "d15", "noi", 2026).filter((x) => x.person);
    for (const x of slots) expect(x.sprite).not.toBe("to-nam-6");
    for (let i = 1; i < slots.length; i++)
      expect(slots[i].sprite).not.toBe(slots[i - 1].sprite);
  });
});

describe("đường con cháu", () => {
  const person = (id: string, birth_family_id: string | null) =>
    ({
      id,
      full_name: id,
      gender: "M",
      is_living: false,
      birth_family_id,
    }) as RelPerson;
  // g có hai con: a (không con) và b (có con c).
  const idx = buildRelationsIndex(
    [
      person("g", null),
      person("a", "f1"),
      person("b", "f1"),
      person("c", "f2"),
    ],
    [
      { id: "f1", husband_id: "g", wife_id: null },
      { id: "f2", husband_id: "b", wife_id: null },
    ] as Parameters<typeof buildRelationsIndex>[1],
  );

  it("đi theo nhánh sâu nhất, hoặc nhánh người xem chọn", () => {
    expect(descendantLine(idx, "g").map((p) => p.id)).toEqual(["b", "c"]);
    expect(descendantLine(idx, "g", "a").map((p) => p.id)).toEqual(["a"]);
  });
  it("chỉ xem con cháu thì bỏ tổ tiên", () => {
    const slots = buildLadder(idx, "b", "noi", 2000, null, { only: true });
    expect(slots.filter((x) => !x.empty).map((x) => x.person?.id)).toEqual([
      "b",
      "c",
    ]);
  });
});

describe("descendantLine khi người xem bỏ chọn nhánh", () => {
  it("childId rỗng thì không đi xuống", () => {
    expect(descendantLine({} as never, "a", "")).toEqual([]);
  });
});
