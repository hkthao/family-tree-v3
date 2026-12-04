import { readGedcomVn, validateGedcom } from "gedcom-vn";
import { describe, expect, it } from "vitest";

import { buildGedcomVn } from "@/lib/gedcomVn/exportClan";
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

describe("cảnh báo", () => {
  it("báo ngày đủ trước 1582 chưa rõ lịch", () => {
    const d = sample();
    d.persons[3] = person({ id: U(4), full_name: "Cổ Nhân", birth_date: "1400-02-03", birth_date_precision: "day" });
    expect(buildGedcomVn(clan, d).warnings.map((w) => w.code)).toContain("pre-1582-date");
  });
});
