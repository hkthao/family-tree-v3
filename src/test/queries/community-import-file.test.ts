import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  adminClient,
  anonClient,
  createTestUser,
  type TestUser,
} from "../supabase-helpers";

const person = (key: string, name: string, birth: number | null, gender = "M") => ({
  key,
  name,
  gender,
  birth_year: birth,
  death_year: null,
  birth_place: null,
});

describe("community_import_file (thêm nhánh từ file)", () => {
  let writer: TestUser;
  let outsider: TestUser;
  const tag = crypto.randomUUID().slice(0, 6);
  const persons = [
    person("a", `Ông ${tag}`, 1800),
    person("b", `Bà ${tag}`, 1805, "F"),
    person("c", `Con ${tag}`, 1830),
  ];
  const parents = [
    { child: "c", parent: "a", role: "father" },
    { child: "c", parent: "b", role: "mother" },
  ];
  const spouses = [{ a: "a", b: "b" }];
  const rpc = (u: TestUser, args: Record<string, unknown>) =>
    (u.client.rpc as unknown as (
      f: string,
      a: unknown,
    ) => PromiseLike<{ data: any; error: { message: string } | null }>).call(
      u.client,
      "community_import_file",
      args,
    );
  const countMine = async () =>
    (
      await (adminClient() as any)
        .from("community_persons")
        .select("id", { count: "exact", head: true })
        .like("full_name", `%${tag}`)
    ).count;

  beforeAll(async () => {
    writer = await createTestUser({ displayName: "ImportWriter" });
    outsider = await createTestUser({ displayName: "ImportOutsider" });
    const { error } = await (adminClient() as any).from("community_members").upsert({
      user_id: writer.id,
      allowed: true,
      rules_accepted_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
  });

  // Không xoá người dùng thử: cây cộng đồng giữ tham chiếu người tạo; xoá dữ liệu thử theo tên.
  afterAll(async () => {
    const adm = adminClient() as any;
    const { data } = await adm.from("community_persons").select("id").like("full_name", `%${tag}`);
    const ids = (data ?? []).map((x: { id: string }) => x.id);
    if (!ids.length) return;
    await adm.from("community_parent_links").delete().in("child_id", ids);
    await adm.from("community_spouse_links").delete().in("a_id", ids);
    await adm.from("community_edits").delete().in("person_id", ids);
    await adm.from("community_persons").delete().in("id", ids);
  });

  it("người chưa đồng ý luật thì bị từ chối", async () => {
    const r = await rpc(outsider, { p_persons: persons, p_source: "s" });
    expect(r.error?.message).toMatch(/community_rules_required/);
  });

  it("thử trước không ghi; thiếu nguồn hoặc quan hệ vòng thì không ghi gì", async () => {
    const dry = await rpc(writer, { p_persons: persons, p_dry_run: true });
    expect(dry.data).toMatchObject({ count: 3, possible_duplicates: 0 });
    expect((await rpc(writer, { p_persons: persons })).error?.message).toMatch(/community_import_source/);
    const loop = await rpc(writer, {
      p_persons: [person("x", `X ${tag}`, null), person("y", `Y ${tag}`, null)],
      p_parents: [
        { child: "x", parent: "y", role: "father" },
        { child: "y", parent: "x", role: "father" },
      ],
      p_source: "s",
    });
    expect(loop.error?.message).toMatch(/community_import_cycle/);
    expect(await countMine()).toBe(0);
  });

  it("thêm cả nhánh kèm quan hệ; chạy thử lại thì báo trùng", async () => {
    const r = await rpc(writer, {
      p_persons: persons,
      p_parents: parents,
      p_spouses: spouses,
      p_source: "Gia phả thử",
    });
    expect(r.error).toBeNull();
    expect(r.data).toMatchObject({ imported: 3, parent_links: 2, spouse_links: 1 });
    expect(await countMine()).toBe(3);
    const again = await rpc(writer, { p_persons: persons, p_dry_run: true });
    expect(again.data.possible_duplicates).toBe(3);
  });

  it("bảng hoạt động trả tổng số dòng để chia trang", async () => {
    const r = await (writer.client.rpc as any).call(writer.client, "community_feed", {
      p_limit: 2,
      p_offset: 0,
    });
    expect(r.error).toBeNull();
    expect(r.data.items).toHaveLength(2);
    expect(r.data.total).toBeGreaterThanOrEqual(3);
  });

  it("bảng hoạt động: tìm theo tên người, khách chưa đăng nhập cũng xem được", async () => {
    const guest = anonClient() as any;
    const found = await guest.rpc("community_feed", { p_limit: 20, p_query: tag });
    expect(found.error).toBeNull();
    expect(found.data.total).toBe(3);
    const none = await guest.rpc("community_feed", { p_query: "%khong-co%" });
    expect(none.data).toMatchObject({ total: 0, items: [] });
  });
});
