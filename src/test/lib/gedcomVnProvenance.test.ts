import { readGedcomVn, validateGedcom } from "gedcom-vn";
import { describe, expect, it } from "vitest";

import { buildGedcomVn } from "@/lib/gedcomVn/exportClan";
import { countUnsupported, dateToYears, treeToProvenancePayload } from "@/lib/gedcomVn/importClan";
import { applyProvenance, yearsToDate, type Provenance } from "@/lib/gedcomVn/provenance";
import { clanBookToTree } from "@/lib/gedcomVn/toTree";
import type { ClanBookData } from "@/lib/queries/clan-book";
import type { PersonDetail } from "@/lib/queries/persons";

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const S1 = U(900);
const S2 = U(901);

function person(over: Partial<ClanBookData["persons"][number]> & { id: string; full_name: string }) {
  return {
    clan_id: "c1", gender: "M", is_living: false, is_root: false,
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

const book = (): ClanBookData => ({
  persons: [
    person({ id: U(1), full_name: "Trần Thái Tổ" }),
    person({ id: U(2), full_name: "Lê Thị Vợ", gender: "F" }),
    person({ id: U(3), full_name: "Trần Con", external_key: U(333) }),
  ],
  families: [{ id: U(10), husband_id: U(1), wife_id: U(2), spouse_order: 1, union_type: "marriage" }],
  branches: [], restingPlaces: [], heritage: [], honor: [],
  childToFamily: { [U(3)]: U(10) },
});

const prov = (): Provenance => ({
  sources: [
    { id: S1, code: "DVSKTT", title: "Đại Việt sử ký toàn thư", author: "Ngô Sĩ Liên", edition: "Bản khắc 1697", translator: "Cao Huy Giu", published_year: 1993, tier: "A", url: "https://example.org/dvsk", notes: null },
    { id: S2, code: "KHONG_DUNG", title: "Nguồn không ai trích", author: null, edition: null, translator: null, published_year: null, tier: "C", url: null, notes: null },
  ],
  titles: [
    { person_id: U(1), title: "Thái uý", from_year: 1428, to_year: 1433, sort: 0 },
    { person_id: U(1), title: "Quận công", from_year: 1440, to_year: null, sort: 1 },
    { person_id: U(1), title: "Tước một năm", from_year: 1450, to_year: 1450, sort: 2 },
  ],
  reigns: [
    { person_id: U(1), dynasty: "Nhà Trần", role: "emperor", ordinal: 1, temple_name: "Thái Tông", era_names: ["Kiến Trung", "Thiên Ứng"], reign_start_year: 1225, reign_end_year: 1258, notes: null, sort: 0 },
  ],
  citations: [
    { person_id: U(1), family_id: null, field: "birth", source_id: S1, locator: "Quyển 1, tờ 2", quote: "Sinh năm …", confidence: "confirmed" },
    { person_id: U(1), family_id: null, field: "death", source_id: S1, locator: "tờ 9", quote: "", confidence: "disputed" },
    { person_id: U(1), family_id: null, field: "title:0", source_id: S1, locator: "tờ 4", quote: "Làm Thái uý", confidence: "single_source" },
    { person_id: U(1), family_id: null, field: "title:1", source_id: S1, locator: "", quote: "", confidence: "legendary" },
    { person_id: U(1), family_id: null, field: "reign:0", source_id: S1, locator: "tờ 5", quote: "Lên ngôi", confidence: "confirmed" },
    { person_id: U(1), family_id: null, field: "bio", source_id: S1, locator: "tờ 1", quote: "Tiểu sử", confidence: "confirmed" },
    { person_id: U(1), family_id: null, field: "parents", source_id: S1, locator: "tờ 1", quote: "Con của …", confidence: "single_source" },
    { person_id: null, family_id: U(10), field: "union", source_id: S1, locator: "tờ 6", quote: "Kết hôn", confidence: "confirmed" },
    { person_id: U(999), family_id: null, field: "bio", source_id: S1, locator: "", quote: "", confidence: "confirmed" }, // người không có trong sổ
  ],
});

function withProv() {
  const { tree } = clanBookToTree({ name: "Họ Trần", description: null }, book());
  return applyProvenance(tree, book(), prov());
}

describe("applyProvenance", () => {
  const t = withProv();
  const to = t.persons.find((p) => p.uid === U(1))!;

  it("chức tước theo thứ tự sort, khoảng năm đúng dạng", () => {
    expect(to.titles!.map((x) => [x.text, x.date])).toEqual([
      ["Thái uý", { raw: "FROM 1428 TO 1433" }],
      ["Quận công", { raw: "FROM 1440" }],
      ["Tước một năm", { year: 1450 }],
    ]);
  });

  it("trích dẫn đặt đúng vị trí theo trường", () => {
    expect(to.birth!.citations).toEqual([{ sourceUid: S1, page: "Quyển 1, tờ 2", text: "Sinh năm …", confidence: "confirmed" }]);
    expect(to.death!.citations).toEqual([{ sourceUid: S1, page: "tờ 9", confidence: "disputed" }]);
    expect(to.titles![0]!.citations).toHaveLength(1);
    expect(to.titles![1]!.citations).toEqual([{ sourceUid: S1, confidence: "legendary" }]);
    expect(to.citations!.map((c) => c.text)).toEqual(["Tiểu sử", "Con của …"]); // bio, parents → cấp người
    expect(t.families[0]!.citations).toEqual([{ sourceUid: S1, page: "tờ 6", text: "Kết hôn", confidence: "confirmed" }]);
  });

  it("trị vì thành sự kiện EVEN kèm niên hiệu, vai trò, và trích dẫn reign:0", () => {
    const f = to.facts![0]!;
    expect(f).toMatchObject({ tag: "EVEN", type: "Trị vì", value: "Nhà Trần, Thái Tông", date: { raw: "FROM 1225 TO 1258" } });
    expect(f.notes).toContain("Hoàng đế");
    expect(f.notes).toContain("Kiến Trung, Thiên Ứng");
    expect(f.citations).toHaveLength(1);
  });

  it("chỉ mang nguồn được trích; không sửa đầu vào", () => {
    expect(t.sources!.map((s) => s.uid)).toEqual([S1]);
    expect(t.sources![0]).toMatchObject({ abbreviation: "DVSKTT", author: "Ngô Sĩ Liên" });
    expect(t.sources![0]!.publication).toContain("Cao Huy Giu");
    const base = clanBookToTree({ name: "x", description: null }, book()).tree;
    applyProvenance(base, book(), prov());
    expect(base.persons[0]!.titles).toBeUndefined();
  });

  it("UID của người nhập từ tệp (external_key) được giữ", () => {
    const p = { ...prov(), citations: [{ person_id: U(3), family_id: null, field: "bio", source_id: S1, locator: "x", quote: "", confidence: "confirmed" }] };
    const { tree } = clanBookToTree({ name: "x", description: null }, book());
    expect(applyProvenance(tree, book(), p).persons.find((x) => x.uid === U(333))!.citations).toHaveLength(1);
  });
});

describe.each(["7.0", "5.5.1"] as const)("qua tệp và đọc lại (%s)", (profile) => {
  const data = book();
  const { text } = buildGedcomVn({ name: "Họ Trần", description: null }, data, { profile, provenance: prov() });
  const back = readGedcomVn(text);

  it("tệp hợp lệ và đọc lại không lỗi", () => {
    expect(validateGedcom(text).issues.filter((i) => i.severity === "error")).toEqual([]);
    expect(back.issues.filter((i) => i.code === "uid-generated" || i.code === "dangling-pointer")).toEqual([]);
  });

  it("đọc lại giữ chức tước, trị vì, trích dẫn", () => {
    const to = back.tree.persons.find((p) => p.uid === U(1))!;
    expect(to.titles).toHaveLength(3);
    expect(to.facts![0]!.type).toBe("Trị vì");
    expect(to.birth!.citations![0]).toMatchObject({ page: "Quyển 1, tờ 2", confidence: "confirmed" });
    expect(back.tree.sources).toHaveLength(1);
  });

  it("đổi ngược ra dòng person_citations/person_titles đúng trường (khép vòng)", () => {
    const { titles, citations } = treeToProvenancePayload(back.tree) as { titles: Record<string, unknown>[]; citations: Record<string, unknown>[] };
    expect(titles).toEqual([
      { person_uid: U(1), title: "Thái uý", from_year: 1428, to_year: 1433, sort: 0 },
      { person_uid: U(1), title: "Quận công", from_year: 1440, to_year: null, sort: 1 },
      { person_uid: U(1), title: "Tước một năm", from_year: 1450, to_year: 1450, sort: 2 },
    ]);
    const fields = citations.map((c) => `${c.person_uid ?? c.family_uid}|${c.field}`).sort();
    expect(fields).toEqual([
      `${U(1)}|birth`, `${U(1)}|death`, `${U(1)}|existence`, `${U(1)}|existence`, `${U(1)}|title:0`, `${U(1)}|title:1`, `${U(10)}|union`,
    ].sort());
    expect(citations.every((c) => (c.source as { code: string }).code === "DVSKTT")).toBe(true);
  });
});

describe("khoảng năm", () => {
  it("yearsToDate / dateToYears khứ hồi", () => {
    for (const [from, to] of [[1428, 1433], [1440, null], [null, 1500], [1450, 1450]] as const) {
      const d = yearsToDate(from, to);
      expect(dateToYears(d)).toEqual({ from, to });
    }
    expect(yearsToDate(null, null)).toBeUndefined();
    expect(dateToYears(undefined)).toEqual({ from: null, to: null });
    expect(dateToYears({ raw: "FROM 3 JAN 1428 TO 5 FEB 1433" })).toEqual({ from: 1428, to: 1433 }); // ngày đủ → lấy năm
    expect(dateToYears({ raw: "BET 1795 AND 1800" })).toEqual({ from: null, to: null }); // dạng khác: không đoán
  });
});

describe("nghề nghiệp, nơi ở, sự kiện khác (person_facts)", () => {
  const factsProv = (): Provenance => ({
    ...prov(),
    facts: [
      { person_id: U(1), tag: "OCCU", fact_type: null, value: "Làm ruộng", place: "Làng Mẫu", from_year: 1420, to_year: 1440, note: "Ghi chú nghề", sort: 0 },
      { person_id: U(1), tag: "EVEN", fact_type: "Lập chi", value: "Chi nhất", place: null, from_year: 1450, to_year: 1450, note: null, sort: 1 },
      { person_id: U(1), tag: "RELI", fact_type: null, value: "Phật giáo", place: null, from_year: null, to_year: null, lunar_year: null, lunar_month: 4, lunar_day: 15, lunar_is_leap: true, note: null, sort: 2 },
      { person_id: U(999), tag: "OCCU", fact_type: null, value: "Người không có trong sổ", place: null, from_year: null, to_year: null, note: null, sort: 0 },
    ],
  });

  it("ghép vào facts của người (sau trị vì), bỏ mục của người không có trong sổ", () => {
    const { tree } = clanBookToTree({ name: "x", description: null }, book());
    const to = applyProvenance(tree, book(), factsProv()).persons.find((p) => p.uid === U(1))!;
    expect(to.facts!.map((f) => f.tag)).toEqual(["EVEN", "OCCU", "EVEN", "RELI"]); // EVEN đầu là "Trị vì"
    expect(to.facts![1]).toEqual({ tag: "OCCU", value: "Làm ruộng", place: "Làng Mẫu", date: { raw: "FROM 1420 TO 1440" }, notes: "Ghi chú nghề" });
    expect(to.facts![2]).toEqual({ tag: "EVEN", type: "Lập chi", value: "Chi nhất", date: { year: 1450 } });
    // chỉ nhớ ngày âm (không nhớ năm): ra _LUNAR có tháng nhuận, không có năm
    expect(to.facts![3]).toEqual({ tag: "RELI", value: "Phật giáo", lunar: { month: 4, leap: true, day: 15 } });
    expect(JSON.stringify(to)).not.toContain("không có trong sổ");
  });

  it.each(["7.0", "5.5.1"] as const)("(%s) qua tệp, đọc lại, đổi ngược ra payload đúng cột (khép vòng)", (profile) => {
    const { text } = buildGedcomVn({ name: "x", description: null }, book(), { profile, provenance: factsProv() });
    const back = readGedcomVn(text).tree;
    const { facts } = treeToProvenancePayload(back) as { facts: Record<string, unknown>[] };
    // SDK 0.2 đọc sự kiện khác theo thứ tự tag cố định chứ không theo thứ tự trong tệp → so sánh không theo thứ tự.
    const rows = facts
      .filter((f) => f.tag !== "EVEN" || f.fact_type !== "Trị vì")
      .map((f) => [f.tag, f.fact_type, f.value, f.place, f.from_year, f.to_year, f.note] as const)
      .sort((a, b) => String(a[0]).localeCompare(String(b[0])));
    expect(rows).toEqual([
      ["EVEN", "Lập chi", "Chi nhất", null, 1450, 1450, null],
      ["OCCU", null, "Làm ruộng", "Làng Mẫu", 1420, 1440, "Ghi chú nghề"],
      ["RELI", null, "Phật giáo", null, null, null, null],
    ]);
    // ngày âm đi hết vòng: DB → tệp → đọc lại → payload
    const reli = facts.find((f) => f.tag === "RELI")!;
    expect(reli).toMatchObject({ lunar_year: null, lunar_month: 4, lunar_day: 15, lunar_is_leap: true });
  });

  it("IDNO (số định danh) và sự kiện của gia đình không được lưu: chỉ đếm là chưa hỗ trợ", () => {
    const tree = readGedcomVn(
      ["0 HEAD", "1 GEDC", "2 VERS 5.5.1", "1 CHAR UTF-8",
       "0 @I1@ INDI", "1 NAME A /B/", "1 IDNO 012345678901", "1 OCCU Thợ", "0 @F1@ FAM", "1 DIV", "2 DATE 1900", "0 TRLR"].join("\n"),
    ).tree;
    const { facts } = treeToProvenancePayload(tree) as { facts: Record<string, unknown>[] };
    expect(facts.map((f) => f.tag)).toEqual(["OCCU"]);
    expect(JSON.stringify(facts)).not.toContain("012345678901");
    expect(countUnsupported(tree).facts).toBe(2); // IDNO + DIV
  });
});
