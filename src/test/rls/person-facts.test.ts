import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { addMember, adminClient, anonClient, createTestClan, createTestUser, deleteUser, type TestUser } from "../supabase-helpers";

/**
 * person_facts: nghề nghiệp, nơi ở, tôn giáo… là thông tin cá nhân → CHỈ thành viên đọc được,
 * kể cả khi dòng họ để công khai; chỉ người có quyền sửa mới ghi được.
 */
describe("RLS: person_facts", () => {
  const admin = adminClient();
  let owner: TestUser, editor: TestUser, viewer: TestUser, stranger: TestUser;
  let privateClan: string, publicClan: string, otherClan: string;
  let personPrivate: string, personPublic: string, personOther: string;

  const addPerson = async (clan: string, name: string) => {
    const { data, error } = await admin.from("persons").insert({ clan_id: clan, full_name: name, gender: "M" }).select("id").single();
    if (error) throw new Error(error.message);
    return data.id as string;
  };
  const addFact = async (clan: string, person: string, extra: Record<string, unknown> = {}) => {
    // person_facts chưa có trong database.types.ts → client không gắn kiểu.
    const { data, error } = await (admin as unknown as SupabaseClient)
      .from("person_facts")
      .insert({ clan_id: clan, person_id: person, tag: "OCCU", value: "Làm ruộng", ...extra })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return (data as { id: string }).id;
  };

  beforeAll(async () => {
    owner = await createTestUser({ displayName: "FactsOwner", maxClans: 5 });
    editor = await createTestUser({ displayName: "FactsEditor" });
    viewer = await createTestUser({ displayName: "FactsViewer" });
    stranger = await createTestUser({ displayName: "FactsStranger" });
    privateClan = await createTestClan(owner, { name: "Họ Riêng" });
    publicClan = await createTestClan(owner, { name: "Họ Công Khai", visibility: "public" });
    otherClan = await createTestClan(owner, { name: "Họ Khác" });
    await addMember(privateClan, editor, "editor");
    await addMember(privateClan, viewer, "viewer");
    await addMember(publicClan, viewer, "viewer");
    personPrivate = await addPerson(privateClan, "Người Riêng");
    personPublic = await addPerson(publicClan, "Người Công Khai");
    personOther = await addPerson(otherClan, "Người Khác");
    await addFact(privateClan, personPrivate);
    await addFact(publicClan, personPublic, { tag: "RELI", value: "Phật giáo" });
  });
  afterAll(async () => {
    for (const u of [owner, editor, viewer, stranger]) await deleteUser(u.id);
  });

  const sel = (c: TestUser["client"], clan: string) =>
    (c as unknown as ReturnType<typeof adminClient>).from("person_facts" as never).select("id").eq("clan_id", clan);

  it("thành viên (kể cả người chỉ xem) đọc được", async () => {
    expect(((await sel(viewer.client, privateClan)).data ?? []).length).toBe(1);
    expect(((await sel(owner.client, privateClan)).data ?? []).length).toBe(1);
  });

  it("người ngoài KHÔNG đọc được, kể cả dòng họ CÔNG KHAI", async () => {
    expect(((await sel(stranger.client, privateClan)).data ?? []).length).toBe(0);
    expect(((await sel(stranger.client, publicClan)).data ?? []).length).toBe(0); // dòng họ công khai vẫn không lộ nghề nghiệp/tôn giáo
  });

  it("khách chưa đăng nhập không đọc được", async () => {
    const { data } = await (anonClient() as unknown as ReturnType<typeof adminClient>).from("person_facts" as never).select("id");
    expect(data ?? []).toHaveLength(0);
  });

  it("chỉ người có quyền sửa mới ghi được; người chỉ xem và người ngoài bị chặn", async () => {
    const ins = (u: TestUser) =>
      (u.client as unknown as ReturnType<typeof adminClient>).from("person_facts" as never)
        .insert({ clan_id: privateClan, person_id: personPrivate, tag: "RESI", place: "Nam Định" } as never).select("id");
    expect((await ins(editor)).error).toBeNull();
    expect((await ins(viewer)).error).not.toBeNull();
    expect((await ins(stranger)).error).not.toBeNull();
  });

  it("không ghi chéo dòng họ: clan_id phải khớp với người", async () => {
    const { error } = await (owner.client as unknown as ReturnType<typeof adminClient>).from("person_facts" as never)
      .insert({ clan_id: privateClan, person_id: personOther, tag: "OCCU", value: "x" } as never);
    expect(error).not.toBeNull();
  });

  it("ràng buộc: tag lạ và khoảng năm ngược bị từ chối", async () => {
    const bad = (extra: Record<string, unknown>) =>
      admin.from("person_facts" as never).insert({ clan_id: privateClan, person_id: personPrivate, tag: "OCCU", ...extra } as never);
    expect((await bad({ tag: "LUNG_TUNG" })).error).not.toBeNull();
    expect((await bad({ from_year: 1900, to_year: 1800 })).error).not.toBeNull();
    expect((await bad({ from_year: 1800, to_year: 1900 })).error).toBeNull();
    // ngày âm: ngày hoặc nhuận cần có tháng; tháng 1–12, ngày 1–30
    expect((await bad({ lunar_day: 15 })).error).not.toBeNull();
    expect((await bad({ lunar_is_leap: true })).error).not.toBeNull();
    expect((await bad({ lunar_month: 13 })).error).not.toBeNull();
    expect((await bad({ lunar_month: 4, lunar_day: 31 })).error).not.toBeNull();
    expect((await bad({ lunar_year: 1950 })).error).toBeNull(); // chỉ nhớ năm âm
    expect((await bad({ lunar_month: 4, lunar_day: 15, lunar_is_leap: true })).error).toBeNull(); // chỉ nhớ ngày âm
  });
});
