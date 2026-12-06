import { randomUUID } from "node:crypto";

import { readGedcomVn, type GedcomVnTree } from "gedcom-vn";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { buildGedcomVn } from "@/lib/gedcomVn/exportClan";
import { treeToPayload } from "@/lib/gedcomVn/importClan";
import { fetchProvenance } from "@/lib/gedcomVn/provenance";
import { getClanBookData } from "@/lib/queries/clan-book";

import { adminClient, createTestClan, createTestUser, deleteUser, type TestUser } from "../supabase-helpers";

/** import_gedcom_vn v2: chức tước + trích dẫn nguồn, chỉ cho bản ghi mới; nguồn khớp theo mã/tên. */
describe("RPC import_gedcom_vn — nguồn gốc (DB local)", () => {
  const admin = adminClient();
  const tag = randomUUID().slice(0, 8);
  const code = `T${tag}`;
  const title = `Nguồn thử ${tag}`;
  let owner: TestUser;
  let clanId: string;
  let sourceId: string;
  const P1 = randomUUID();
  const P2 = randomUUID();
  const F1 = randomUUID();

  const tree = (extraP1Titles = 0): GedcomVnTree => ({
    branches: [],
    sources: [
      { uid: randomUUID(), title: "Tên khác hẳn", abbreviation: code }, // khớp theo mã viết tắt
      { uid: "00000000-0000-4000-8000-0000000000aa", title: "Nguồn lạ không có trong app" },
    ],
    persons: [
      {
        uid: P1, name: { surname: "Thử", given: "Một" }, death: {},
        titles: [{ text: "Thái uý", date: { raw: "FROM 1428 TO 1433" } }, ...Array.from({ length: extraP1Titles }, (_, i) => ({ text: `Thêm ${i}` }))],
      },
      { uid: P2, name: { surname: "Thử", given: "Hai" }, sex: "F", death: {} },
    ],
    families: [{ uid: F1, husbandUid: P1, wifeUid: P2, children: [] }],
  });
  // gắn trích dẫn sau khi biết uid nguồn
  const withCits = (t: GedcomVnTree) => {
    const [good, bad] = t.sources!;
    t.persons[0]!.birth = { citations: [{ sourceUid: good!.uid, page: "tờ 3", text: "Sinh năm", confidence: "confirmed" }] };
    t.persons[0]!.titles![0]!.citations = [{ sourceUid: good!.uid, page: "tờ 4" }];
    t.persons[0]!.citations = [{ sourceUid: bad!.uid, page: "tờ 9" }]; // nguồn lạ → bỏ
    t.families[0]!.marriage = { citations: [{ sourceUid: good!.uid, page: "tờ 6", confidence: "disputed" }] };
    return t;
  };

  beforeAll(async () => {
    owner = await createTestUser({ displayName: "ProvOwner", maxClans: 3 });
    clanId = await createTestClan(owner, { name: "Họ Nguồn" });
    const { data, error } = await admin.from("historical_sources").insert({ code, title, tier: "B" }).select("id").single();
    if (error) throw new Error(error.message);
    sourceId = data.id;
  });
  afterAll(async () => {
    await deleteUser(owner.id);
    await admin.from("historical_sources").delete().eq("id", sourceId);
  });

  const run = async (t: GedcomVnTree) => {
    const { data, error } = await owner.client.rpc("import_gedcom_vn", { target_clan: clanId, payload: treeToPayload(t) });
    expect(error).toBeNull();
    return data as Record<string, unknown>;
  };

  it("nhập chức tước và trích dẫn; nguồn lạ bị bỏ và được báo", async () => {
    const r = await run(withCits(tree()));
    expect(r).toMatchObject({
      persons_created: 2, titles_created: 1, citations_created: 3, citations_unmatched_source: 1,
      unmatched_sources: ["Nguồn lạ không có trong app"],
    });

    const { data: titles } = await owner.client.from("person_titles").select("title, from_year, to_year, sort").eq("clan_id", clanId);
    expect(titles).toEqual([{ title: "Thái uý", from_year: 1428, to_year: 1433, sort: 0 }]);

    const { data: cits } = await owner.client.from("person_citations")
      .select("field, locator, quote, confidence, source_id, person_id, family_id").eq("clan_id", clanId).order("field");
    expect(cits!.map((c) => c.field)).toEqual(["birth", "title:0", "union"]);
    expect(cits!.every((c) => c.source_id === sourceId)).toBe(true);
    expect(cits!.find((c) => c.field === "birth")).toMatchObject({ locator: "tờ 3", quote: "Sinh năm", confidence: "confirmed" });
    expect(cits!.find((c) => c.field === "union")).toMatchObject({ locator: "tờ 6", confidence: "disputed" });
    expect(cits!.find((c) => c.field === "union")!.family_id).not.toBeNull();
    expect(cits!.find((c) => c.field === "union")!.person_id).toBeNull();
  });

  it("nhập lại: không nhân đôi, và không thêm chức tước mới cho người đã có", async () => {
    const r = await run(withCits(tree(2)));
    expect(r).toMatchObject({ persons_created: 0, persons_skipped: 2, titles_created: 0, citations_created: 0 });
    const { count: tc } = await owner.client.from("person_titles").select("id", { count: "exact", head: true }).eq("clan_id", clanId);
    const { count: cc } = await owner.client.from("person_citations").select("id", { count: "exact", head: true }).eq("clan_id", clanId);
    expect([tc, cc]).toEqual([1, 3]);
  });

  it("xuất ngược từ DB ra tệp, đọc lại đủ chức tước, trích dẫn, nguồn", async () => {
    const book = await getClanBookData(clanId, owner.client);
    const provenance = await fetchProvenance(clanId, owner.client);
    const { text } = buildGedcomVn({ name: "Họ Nguồn", description: null }, book, { provenance });
    const back = readGedcomVn(text);
    const p1 = back.tree.persons.find((p) => p.uid === P1)!; // UID gốc giữ qua external_key
    expect(p1.titles).toEqual([{ text: "Thái uý", date: { raw: "FROM 1428 TO 1433" }, citations: [{ sourceUid: sourceId, page: "tờ 4", confidence: "single_source" }] }]);
    expect(p1.birth!.citations).toEqual([{ sourceUid: sourceId, page: "tờ 3", text: "Sinh năm", confidence: "confirmed" }]);
    expect(back.tree.sources).toHaveLength(1);
    expect(back.tree.sources![0]).toMatchObject({ uid: sourceId, title, abbreviation: code });
    expect(back.tree.families[0]!.citations).toHaveLength(1);
  });

  it("nghề nghiệp, nơi ở… (person_facts): người mới thì thêm, nhập lại không nhân đôi, IDNO bị bỏ", async () => {
    const clan2 = await createTestClan(owner, { name: "Họ Nghề" });
    const Q1 = randomUUID();
    const mk = (): GedcomVnTree => ({
      branches: [], families: [],
      persons: [{
        uid: Q1, name: { surname: "Thử", given: "Nghề" },
        facts: [
          { tag: "OCCU", value: "Làm ruộng", place: "Làng Thử", date: { raw: "FROM 1420 TO 1440" }, notes: "ghi chú" },
          { tag: "RELI", value: "Phật giáo", lunar: { month: 4, day: 15, leap: true } },
          { tag: "IDNO", value: "012345678901" },
        ],
      }],
    });
    const go = async (mode: "skip" | "fill" = "skip") => {
      const { data, error } = await owner.client.rpc("import_gedcom_vn", { target_clan: clan2, payload: treeToPayload(mk(), mode) });
      expect(error).toBeNull();
      return data as Record<string, unknown>;
    };
    expect(await go()).toMatchObject({ persons_created: 1, facts_created: 2 });
    const q = () => (owner.client as unknown as typeof admin).from("person_facts" as never)
      .select("tag, value, place, from_year, to_year, lunar_year, lunar_month, lunar_day, lunar_is_leap, note").eq("clan_id", clan2).order("tag");
    expect((await q()).data).toEqual([
      { tag: "OCCU", value: "Làm ruộng", place: "Làng Thử", from_year: 1420, to_year: 1440, lunar_year: null, lunar_month: null, lunar_day: null, lunar_is_leap: false, note: "ghi chú" },
      { tag: "RELI", value: "Phật giáo", place: null, from_year: null, to_year: null, lunar_year: null, lunar_month: 4, lunar_day: 15, lunar_is_leap: true, note: null },
    ]);
    expect(JSON.stringify((await q()).data)).not.toContain("012345678901");
    // nhập lại: skip → không thêm; fill → không trùng
    expect(await go("skip")).toMatchObject({ persons_created: 0, facts_created: 0 });
    expect(await go("fill")).toMatchObject({ persons_created: 0, facts_created: 0 });
    expect(((await q()).data ?? []).length).toBe(2);

    // xuất ngược từ DB
    const book = await getClanBookData(clan2, owner.client);
    const provenance = await fetchProvenance(clan2, owner.client);
    const { text } = buildGedcomVn({ name: "Họ Nghề", description: null }, book, { provenance });
    const back = readGedcomVn(text).tree.persons.find((p) => p.uid === Q1)!;
    expect(back.facts!.map((f) => [f.tag, f.value])).toEqual(expect.arrayContaining([["OCCU", "Làm ruộng"], ["RELI", "Phật giáo"]]));
    expect(back.facts!.find((f) => f.tag === "RELI")!.lunar).toEqual({ month: 4, leap: true, day: 15 }); // ngày âm xuất ngược ra tệp
  });
});
