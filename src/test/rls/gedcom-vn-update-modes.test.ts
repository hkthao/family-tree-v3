import { randomUUID } from "node:crypto";

import { type GedcomVnTree } from "gedcom-vn";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { treeToPayload, type ImportMode } from "@/lib/gedcomVn/importClan";

import { adminClient, createTestClan, createTestUser, deleteUser, type TestUser } from "../supabase-helpers";

/** import_gedcom_vn v3: chế độ skip / fill / update cho bản ghi đã có; không bao giờ xoá dữ liệu. */
describe("RPC import_gedcom_vn — chế độ cập nhật (DB local)", () => {
  const admin = adminClient();
  const tag = randomUUID().slice(0, 8);
  const code = `M${tag}`;
  let owner: TestUser;
  let stranger: TestUser;
  let clanId: string;
  let sourceId: string;
  const P1 = randomUUID();
  const P2 = randomUUID();
  const P3 = randomUUID();
  const F1 = randomUUID();
  const SRC = randomUUID();

  const base = (): GedcomVnTree => ({
    branches: [],
    persons: [
      { uid: P1, name: { surname: "Nguyễn", given: "Văn A" }, sex: "F" }, // còn sống
      { uid: P2, name: { surname: "Trần", given: "Thị B" }, sex: "F", death: {} },
    ],
    families: [{ uid: F1, husbandUid: P1, wifeUid: P2, children: [] }],
  });

  /** Tệp thứ hai: cùng UID, nhiều giá trị khác, kèm một người mới và chức tước + trích dẫn. */
  const incoming = (): GedcomVnTree => ({
    branches: [{ uid: randomUUID(), name: "Chi nhất", house: "Nhà thờ chi" }],
    sources: [{ uid: SRC, title: "Tên nguồn", abbreviation: code }],
    persons: [
      {
        uid: P1, name: { surname: "Nguyễn", given: "Văn A Mới" }, // không có sex → không đổi giới tính
        nickname: "Hiệu mới", courtesyName: "Tự mới", notes: "Tiểu sử mới",
        birth: { place: "Nơi sinh mới" },
        death: { date: { year: 1950, month: 3, day: 1 }, lunar: { year: 1950, month: 1, day: 14 } },
        titles: [{ text: "Thái uý", date: { raw: "FROM 1428 TO 1433" } }],
        citations: [{ sourceUid: SRC, page: "tờ 1" }],
      },
      { uid: P2, name: { surname: "Trần", given: "Thị B" }, sex: "F", death: {} },
      { uid: P3, name: { surname: "Lê", given: "Mới" }, sex: "M", death: {} },
    ],
    families: [{ uid: F1, husbandUid: P1, wifeUid: P2, children: [], spouseOrder: 2, union: "remarriage", notes: "Ghi chú GĐ mới" }],
  });

  beforeAll(async () => {
    owner = await createTestUser({ displayName: "ModesOwner", maxClans: 3 });
    stranger = await createTestUser({ displayName: "ModesStranger" });
    clanId = await createTestClan(owner, { name: "Họ Chế Độ" });
    const { data, error } = await admin.from("historical_sources").insert({ code, title: `Nguồn ${tag}`, tier: "B" }).select("id").single();
    if (error) throw new Error(error.message);
    sourceId = data.id;
  });
  afterAll(async () => {
    await deleteUser(owner.id);
    await deleteUser(stranger.id);
    await admin.from("historical_sources").delete().eq("id", sourceId);
  });

  const run = async (t: GedcomVnTree, mode: ImportMode) => {
    const { data, error } = await owner.client.rpc("import_gedcom_vn", { target_clan: clanId, payload: treeToPayload(t, mode) });
    expect(error).toBeNull();
    return data as Record<string, unknown>;
  };
  const row = async (uid: string) => {
    const { data } = await owner.client.from("persons")
      .select("full_name, gender, nickname, courtesy_name, bio, birth_place, death_date, death_lunar_month, death_lunar_day, is_living")
      .eq("clan_id", clanId).eq("external_key", uid).single();
    return data!;
  };
  const titleCount = async () =>
    (await owner.client.from("person_titles").select("id", { count: "exact", head: true }).eq("clan_id", clanId)).count;
  const citCount = async () =>
    (await owner.client.from("person_citations").select("id", { count: "exact", head: true }).eq("clan_id", clanId)).count;

  it("chuẩn bị: nhập tệp đầu, rồi đặt tay một số giá trị trong app", async () => {
    await run(base(), "skip");
    // Người dùng đã sửa tay: có hiệu và tiểu sử cũ; chưa có nơi sinh / ngày mất.
    const { error } = await admin.from("persons")
      .update({ nickname: "Hiệu cũ", bio: "Tiểu sử cũ", gender: "F" }).eq("clan_id", clanId).eq("external_key", P1);
    expect(error).toBeNull();
  });

  it("skip: không đổi gì kể cả khi tệp có giá trị khác", async () => {
    const r = await run(incoming(), "skip");
    expect(r).toMatchObject({ mode: "skip", persons_created: 1, persons_updated: 0, families_updated: 0, titles_created: 0, citations_created: 0 });
    expect(await row(P1)).toMatchObject({ full_name: "Nguyễn Văn A", nickname: "Hiệu cũ", bio: "Tiểu sử cũ", birth_place: null, is_living: true });
    expect(await titleCount()).toBe(0);
  });

  it("fill: chỉ điền ô trống, không đổi ô đang có; thêm chức tước và trích dẫn", async () => {
    const r = await run(incoming(), "fill");
    expect(r).toMatchObject({ mode: "fill", persons_created: 0, persons_updated: 1, titles_created: 1, citations_created: 1 });
    const p = await row(P1);
    expect(p).toMatchObject({
      full_name: "Nguyễn Văn A", // không đổi tên
      nickname: "Hiệu cũ", bio: "Tiểu sử cũ", // ô đang có giữ nguyên
      courtesy_name: "Tự mới", birth_place: "Nơi sinh mới", // ô trống được điền
      gender: "F",
      death_lunar_month: 1, death_lunar_day: 14,
      is_living: false, // điền ngày mất → không còn "còn sống"
    });
    expect(p.death_date).toBe("1950-03-01");
    const { data: fam } = await owner.client.from("families").select("spouse_order, union_type, notes").eq("clan_id", clanId).single();
    expect(fam).toMatchObject({ spouse_order: 2, union_type: "marriage", notes: "Ghi chú GĐ mới" }); // ô trống được điền; loại đã có (mặc định) giữ nguyên
    const { data: br } = await owner.client.from("branches").select("name, ancestral_house").eq("clan_id", clanId).single();
    expect(br).toMatchObject({ name: "Chi nhất", ancestral_house: "Nhà thờ chi" });
  });

  it("fill lần hai: không đổi gì, không nhân đôi chức tước / trích dẫn", async () => {
    const r = await run(incoming(), "fill");
    expect(r).toMatchObject({ persons_updated: 0, families_updated: 0, branches_updated: 0, titles_created: 0, citations_created: 0 });
    expect([await titleCount(), await citCount()]).toEqual([1, 1]);
  });

  it("update: tệp thắng khi có giá trị; ô tệp để trống không xoá ô trong app; giới tính không đổi", async () => {
    const r = await run(incoming(), "update");
    expect(r).toMatchObject({ mode: "update", persons_updated: 1 });
    expect(await row(P1)).toMatchObject({
      full_name: "Nguyễn Văn A Mới", nickname: "Hiệu mới", courtesy_name: "Tự mới", bio: "Tiểu sử mới",
      birth_place: "Nơi sinh mới", gender: "F", // tệp không có sex → giữ nguyên
    });
    const { data: fam } = await owner.client.from("families").select("union_type").eq("clan_id", clanId).single();
    expect(fam!.union_type).toBe("remarriage"); // tệp thắng
    // P2 trong tệp chỉ có tên: không bị xoá gì
    expect(await row(P2)).toMatchObject({ full_name: "Trần Thị B", gender: "F" });
  });

  it("cập nhật được ghi nhật ký (audit) như sửa tay", async () => {
    const { data: persons } = await owner.client.from("persons").select("id").eq("clan_id", clanId).eq("external_key", P1).single();
    const { data: log } = await admin.from("audit_log").select("action").eq("entity_id", persons!.id).eq("action", "update");
    expect((log ?? []).length).toBeGreaterThanOrEqual(2); // fill + update (và lần sửa tay)
  });

  it("mode lạ bị từ chối; người ngoài dòng họ không dùng được mọi chế độ", async () => {
    const bad = await owner.client.rpc("import_gedcom_vn", { target_clan: clanId, payload: { mode: "overwrite-all", persons: [], families: [], branches: [] } });
    expect(bad.error).not.toBeNull();
    for (const mode of ["fill", "update"] as ImportMode[]) {
      const denied = await stranger.client.rpc("import_gedcom_vn", { target_clan: clanId, payload: treeToPayload(incoming(), mode) });
      expect(denied.error).not.toBeNull();
    }
  });

  it("nguồn trong payload khớp theo mã (kiểm chứng trích dẫn ở trên là của nguồn thật)", async () => {
    const { data } = await owner.client.from("person_citations").select("source_id").eq("clan_id", clanId);
    expect(data!.every((c) => c.source_id === sourceId)).toBe(true);
  });
});
