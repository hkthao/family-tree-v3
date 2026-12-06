import { readGedcomVn, validateGedcom } from "gedcom-vn";
import { describe, expect, it } from "vitest";

import { GREGORIAN_START_JDN, gregorianToJdn, jdnToGregorian, jdnToJulian, julianToJdn, storedCalendar } from "@/lib/gedcomVn/calendar";
import { buildGedcomVn } from "@/lib/gedcomVn/exportClan";
import { treeToPayload } from "@/lib/gedcomVn/importClan";
import type { ClanBookData } from "@/lib/queries/clan-book";
import type { PersonDetail } from "@/lib/queries/persons";

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

function person(over: Partial<ClanBookData["persons"][number]> & { id: string; full_name: string }) {
  return {
    clan_id: "c1", gender: "M", is_living: true, is_root: false,
    birth_date: null, birth_date_precision: null, death_date: null, death_date_precision: null,
    generation: null, branch_id: null, courtesy_name: null, posthumous_name: null, nickname: null,
    bio: null, birth_place: null, burial_place: null, photo_path: null,
    birth_lunar_year: null, birth_lunar_month: null, birth_lunar_day: null,
    death_lunar_year: null, death_lunar_month: null, death_lunar_day: null,
    death_anniv_lunar_month: null, death_anniv_lunar_day: null,
    todo_excluded: false, birth_order: null, lifespan_years: null,
    ...over,
  } as PersonDetail & ClanBookData["persons"][number];
}

const clan = { name: "Họ Nguyễn", description: null };

function sample(): ClanBookData {
  return {
    persons: [
      person({
        id: U(1), full_name: "Nguyễn Văn Tổ", is_living: false, is_root: true, generation: 1, branch_id: U(90),
        death_date: "1950-03-01", death_date_precision: "day",
        death_anniv_lunar_month: 4, death_anniv_lunar_day: 15, death_anniv_lunar_is_leap: true,
        death_lunar_year: 1950, death_lunar_month: 1, death_lunar_day: 14, death_lunar_is_leap: false,
        birth_date: "1880-01-01", birth_date_precision: "year", birth_date_qualifier: "circa",
        burial_place: "Nghĩa trang X", courtesy_name: "Tự Y",
      }),
      person({ id: U(2), full_name: "Trần Thị Vợ Cả", gender: "F", is_living: false }),
      person({ id: U(3), full_name: "Lê Thị Vợ Hai", gender: "F", is_living: false }),
      person({ id: U(4), full_name: "Nguyễn Văn Con", birth_date: "1990-05-05", birth_date_precision: "day", birth_order: 1 }),
      person({ id: U(5), full_name: "Nguyễn Văn Nuôi", adoptive_family_id: U(11) }),
    ],
    families: [
      { id: U(10), husband_id: U(1), wife_id: U(2), spouse_order: 1, union_type: "marriage" },
      { id: U(11), husband_id: U(1), wife_id: U(3), spouse_order: 2, union_type: "remarriage" },
    ],
    branches: [{ id: U(90), name: "Chi nhất", ancestral_house: "Nhà thờ chi" }],
    restingPlaces: [], heritage: [], honor: [],
    childToFamily: { [U(4)]: U(10) },
  };
}

describe.each(["7.0", "5.5.1"] as const)("xuất GEDCOM-VN (%s)", (profile) => {
  const { text } = buildGedcomVn(clan, sample(), { profile });
  const back = readGedcomVn(text);
  const byId = (id: string) => back.tree.persons.find((p) => p.uid === id)!;

  it("tệp ghi ra qua validateGedcom và không có lỗi đọc", () => {
    const v = validateGedcom(text);
    expect(v.issues.filter((i) => i.severity === "error")).toEqual([]);
    expect(back.issues.filter((i) => i.code === "uid-generated")).toEqual([]);
  });

  it("giữ UID = id trong DB", () => {
    expect(back.tree.persons.map((p) => p.uid).sort()).toEqual([U(1), U(2), U(3), U(4), U(5)]);
  });

  it("giữ cờ tháng nhuận của ngày giỗ (lỗi cũ: mất is_leap)", () => {
    expect(byId(U(1)).anniversary).toEqual({ month: 4, day: 15, leap: true });
    expect(byId(U(1)).death?.lunar).toEqual({ year: 1950, month: 1, day: 14 });
  });

  it("giữ ABT, chi, thứ tự con, mộ táng", () => {
    const t = byId(U(1));
    expect(t.birth?.date).toMatchObject({ year: 1880, qualifier: "ABT" });
    expect(t.branchUid).toBe(U(90));
    expect(t.burial?.place).toBe("Nghĩa trang X");
    expect(byId(U(4)).birthOrder).toBe(1);
    expect(back.tree.branches[0]).toMatchObject({ uid: U(90), name: "Chi nhất", house: "Nhà thờ chi" });
  });

  it("giữ thứ tự vợ, loại hôn nhân, con nuôi", () => {
    const f1 = back.tree.families.find((f) => f.uid === U(10))!;
    const f2 = back.tree.families.find((f) => f.uid === U(11))!;
    expect(f1).toMatchObject({ spouseOrder: 1, union: "marriage" });
    expect(f2).toMatchObject({ spouseOrder: 2, union: "remarriage" });
    expect(f1.children).toEqual([{ personUid: U(4), pedigree: "birth" }]);
    expect(f2.children).toEqual([{ personUid: U(5), pedigree: "adopted" }]);
  });

  it("xuất hai lần cho kết quả giống nhau", () => {
    const now = (d: ReturnType<typeof buildGedcomVn>) => d.text.replace(/\n1 DATE .*/, "").replace(/\n2 TIME .*/, "");
    expect(now(buildGedcomVn(clan, sample(), { profile }))).toBe(now(buildGedcomVn(clan, sample(), { profile })));
  });
});

describe("ẩn người còn sống", () => {
  it("không để lọt tên, ngày hay nơi sinh của người còn sống", () => {
    const { text } = buildGedcomVn(clan, sample(), { hideLiving: true });
    expect(text).not.toContain("Nguyễn Văn Con");
    expect(text).not.toContain("1990");
    expect(text).toContain("/Nguyễn/ Văn Tổ"); // người đã mất vẫn còn
    expect(text).toContain("RESN PRIVACY");
  });
});

describe("ngày trước 1582 (lịch Julian)", () => {
  const withBirth = (iso: string, precision: "day" | "month" | "year") => {
    const d = sample();
    d.persons[3] = person({ id: U(4), full_name: "Cổ Nhân", is_living: false, birth_date: iso, birth_date_precision: precision });
    return d;
  };

  it("đánh dấu Julian ở cả hai hồ sơ, đúng cú pháp từng hồ sơ", () => {
    const d = withBirth("0974-03-08", "day");
    expect(buildGedcomVn(clan, d, { profile: "7.0" }).text).toContain("DATE JULIAN 8 MAR 974");
    expect(buildGedcomVn(clan, d, { profile: "5.5.1" }).text).toContain("@#DJULIAN@ 8 MAR 974");
  });

  it("đọc lại ra Julian và nhập về đúng chữ số đã lưu (vòng khép kín)", () => {
    for (const profile of ["7.0", "5.5.1"] as const) {
      const { text } = buildGedcomVn(clan, withBirth("1128-01-15", "day"), { profile });
      const tree = readGedcomVn(text).tree;
      expect(tree.persons.find((p) => p.uid === U(4))!.birth!.date).toMatchObject({ year: 1128, month: 1, day: 15, calendar: "julian" });
      const row = (treeToPayload(tree) as unknown as { persons: Record<string, unknown>[] }).persons.find((p) => p.uid === U(4))!;
      expect(row).toMatchObject({ birth_date: "1128-01-15", birth_date_precision: "day" });
    }
  });

  it("chỉ có năm trước 1582 vẫn được đánh dấu; sau 1582 thì không", () => {
    expect(buildGedcomVn(clan, withBirth("1400-01-01", "year")).text).toContain("DATE JULIAN 1400");
    expect(buildGedcomVn(clan, withBirth("1990-05-05", "day")).text).not.toContain("JULIAN 5 MAY 1990");
  });

  it("tệp ghi Gregorian trước 1582 được quy về chữ số Julian khi nhập; Julian sau cắt ngày thành Gregorian", () => {
    const stored = (date: string) => {
      const ged = `0 HEAD\n1 GEDC\n2 VERS 7.0\n1 _GEDCOMVN 0.1\n0 @I1@ INDI\n1 UID ${U(1)}\n1 NAME /A/ B\n1 BIRT\n2 DATE ${date}\n0 TRLR\n`;
      const p = (treeToPayload(readGedcomVn(ged).tree) as unknown as { persons: Record<string, unknown>[] }).persons[0];
      return p.birth_date;
    };
    expect(stored("13 MAR 974")).toBe("0974-03-08"); // Gregorian tiên đoán → Julian
    expect(stored("JULIAN 8 MAR 974")).toBe("0974-03-08");
    expect(stored("JULIAN 1 FEB 1700")).toBe("1700-02-11"); // Julian sau 1582 → Gregorian
    expect(stored("20 OCT 1582")).toBe("1582-10-20");
    expect(stored("JULIAN 10 OCT 1582")).toBe("1582-10-20");
  });
});

describe("calendar.ts", () => {
  it("mốc JDN đã biết", () => {
    expect(gregorianToJdn(2000, 1, 1)).toBe(2451545);
    expect(gregorianToJdn(1582, 10, 15)).toBe(GREGORIAN_START_JDN);
    expect(julianToJdn(1582, 10, 5)).toBe(GREGORIAN_START_JDN);
    expect(jdnToGregorian(GREGORIAN_START_JDN)).toEqual([1582, 10, 15]);
    expect(jdnToJulian(GREGORIAN_START_JDN - 1)).toEqual([1582, 10, 4]);
  });
  it("khứ hồi Julian/Gregorian trên nhiều năm", () => {
    for (const y of [1, 500, 974, 1066, 1400, 1581, 1700, 2024]) {
      for (const [m, d] of [[1, 1], [2, 28], [3, 1], [12, 31]] as const) {
        expect(jdnToGregorian(gregorianToJdn(y, m, d))).toEqual([y, m, d]);
        expect(jdnToJulian(julianToJdn(y, m, d))).toEqual([y, m, d]);
      }
    }
  });
  it("storedCalendar", () => {
    expect(storedCalendar(974)).toBe("julian");
    expect(storedCalendar(1582, 10, 4)).toBe("julian");
    expect(storedCalendar(1582, 10, 15)).toBe("gregorian");
    expect(storedCalendar(1582, 9)).toBe("julian");
    expect(storedCalendar(1582)).toBe("gregorian");
    expect(storedCalendar(1990, 5, 5)).toBe("gregorian");
  });
});
