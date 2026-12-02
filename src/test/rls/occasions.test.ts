import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  addMember,
  adminClient,
  createTestClan,
  createTestUser,
  deleteUser,
  type TestUser,
} from "../supabase-helpers";

/**
 * RLS Lịch dịp lễ (occasion_plans / occasion_items): thành viên xem; admin/editor thêm sửa xoá; người được giao (hồ sơ gắn với tài khoản
 * qua clan_members.self_person_id) CHỈ đánh dấu xong việc của mình (trigger chặn đổi cột khác); người ngoài và khách không thấy gì.
 */
describe("RLS: occasion_plans / occasion_items", () => {
  let owner: TestUser;
  let editor: TestUser;
  let assignee: TestUser;
  let viewer: TestUser;
  let stranger: TestUser;
  let clanId: string;
  let planId: string;
  let mineId: string;
  let otherId: string;

  beforeAll(async () => {
    owner = await createTestUser({ displayName: "OccOwner" });
    editor = await createTestUser({ displayName: "OccEditor" });
    assignee = await createTestUser({ displayName: "OccAssignee" });
    viewer = await createTestUser({ displayName: "OccViewer" });
    stranger = await createTestUser({ displayName: "OccStranger" });
    clanId = await createTestClan(owner, { name: "Họ Lịch" });
    await addMember(clanId, editor, "editor");
    await addMember(clanId, assignee, "viewer");
    await addMember(clanId, viewer, "viewer");

    const adm = adminClient();
    const { data: p } = await adm
      .from("persons")
      .insert({ clan_id: clanId, full_name: "Người Lo", gender: "M" })
      .select("id")
      .single();
    await adm
      .from("clan_members")
      .update({ self_person_id: p!.id })
      .eq("clan_id", clanId)
      .eq("user_id", assignee.id);

    const plan = await owner.client
      .from("occasion_plans")
      .insert({
        clan_id: clanId,
        created_by: owner.id,
        kind: "tet",
        year: 2027,
        region: "bac",
        anchor_date: "2027-02-06",
        title: "Tết thử",
      })
      .select("id")
      .single();
    expect(plan.error).toBeNull();
    planId = plan.data!.id;
    const a = await owner.client
      .from("occasion_items")
      .insert({
        plan_id: planId,
        clan_id: clanId,
        offset_days: 0,
        title: "Việc của người lo",
        assignee_person_id: p!.id,
      })
      .select("id")
      .single();
    const b = await owner.client
      .from("occasion_items")
      .insert({
        plan_id: planId,
        clan_id: clanId,
        offset_days: 0,
        title: "Việc khác",
      })
      .select("id")
      .single();
    expect(a.error).toBeNull();
    expect(b.error).toBeNull();
    mineId = a.data!.id;
    otherId = b.data!.id;
  });

  afterAll(async () => {
    await adminClient().from("occasion_plans").delete().eq("id", planId);
    for (const u of [owner, editor, assignee, viewer, stranger])
      await deleteUser(u.id);
  });

  it("thành viên xem được lịch + việc; người ngoài họ không thấy gì", async () => {
    expect(
      (
        (
          await viewer.client
            .from("occasion_plans")
            .select("id")
            .eq("id", planId)
        ).data ?? []
      ).length,
    ).toBe(1);
    expect(
      (
        (
          await viewer.client
            .from("occasion_items")
            .select("id")
            .eq("plan_id", planId)
        ).data ?? []
      ).length,
    ).toBe(2);
    expect(
      (
        (
          await stranger.client
            .from("occasion_plans")
            .select("id")
            .eq("id", planId)
        ).data ?? []
      ).length,
    ).toBe(0);
    expect(
      (
        (
          await stranger.client
            .from("occasion_items")
            .select("id")
            .eq("plan_id", planId)
        ).data ?? []
      ).length,
    ).toBe(0);
  });

  it("viewer KHÔNG tạo / xoá được lịch hay việc; editor tạo được", async () => {
    const bad = await viewer.client
      .from("occasion_plans")
      .insert({
        clan_id: clanId,
        created_by: viewer.id,
        kind: "gio",
        year: 2027,
        anchor_date: "2027-01-01",
        title: "X",
      });
    expect(bad.error).not.toBeNull();
    const badItem = await viewer.client
      .from("occasion_items")
      .insert({
        plan_id: planId,
        clan_id: clanId,
        offset_days: 1,
        title: "Lén",
      });
    expect(badItem.error).not.toBeNull();
    await viewer.client.from("occasion_items").delete().eq("id", otherId);
    expect(
      (
        (
          await adminClient()
            .from("occasion_items")
            .select("id")
            .eq("id", otherId)
        ).data ?? []
      ).length,
    ).toBe(1);
    const ok = await editor.client
      .from("occasion_items")
      .insert({
        plan_id: planId,
        clan_id: clanId,
        offset_days: 2,
        title: "Editor thêm",
      });
    expect(ok.error).toBeNull();
  });

  it("người được giao tick được việc CỦA MÌNH, không đổi được tên việc; không tick được việc của người khác", async () => {
    const tick = await assignee.client
      .from("occasion_items")
      .update({ done: true })
      .eq("id", mineId)
      .select("done, done_at")
      .single();
    expect(tick.error).toBeNull();
    expect(tick.data?.done).toBe(true);
    expect(tick.data?.done_at).not.toBeNull();

    const rename = await assignee.client
      .from("occasion_items")
      .update({ title: "Sửa trộm" })
      .eq("id", mineId);
    expect(rename.error).not.toBeNull();

    // Việc không giao cho mình: RLS không cho khớp hàng nào → không đổi.
    await assignee.client
      .from("occasion_items")
      .update({ done: true })
      .eq("id", otherId);
    const row = await adminClient()
      .from("occasion_items")
      .select("done")
      .eq("id", otherId)
      .single();
    expect(row.data?.done).toBe(false);
  });

  it("viewer chưa được giao việc nào không tick được", async () => {
    await viewer.client
      .from("occasion_items")
      .update({ done: true })
      .eq("id", mineId);
    // mineId đã tick bởi assignee ở test trước; thử việc khác
    await viewer.client
      .from("occasion_items")
      .update({ done: true })
      .eq("id", otherId);
    const row = await adminClient()
      .from("occasion_items")
      .select("done")
      .eq("id", otherId)
      .single();
    expect(row.data?.done).toBe(false);
  });

  it("editor / admin sửa tự do; khách (anon) không đọc được", async () => {
    const e = await editor.client
      .from("occasion_items")
      .update({ title: "Editor sửa", done: true })
      .eq("id", otherId);
    expect(e.error).toBeNull();
    const { createClient } = await import("@supabase/supabase-js");
    const anon = createClient(
      process.env.VITE_SUPABASE_URL ?? "http://127.0.0.1:54321",
      process.env.VITE_SUPABASE_ANON_KEY ?? "",
    );
    const r = await anon
      .from("occasion_items")
      .select("id")
      .eq("plan_id", planId);
    expect((r.data ?? []).length).toBe(0);
  });

  it("xoá lịch xoá luôn các việc (cascade)", async () => {
    const tmp = await owner.client
      .from("occasion_plans")
      .insert({
        clan_id: clanId,
        created_by: owner.id,
        kind: "noel",
        year: 2026,
        anchor_date: "2026-12-25",
        title: "Noel thử",
      })
      .select("id")
      .single();
    await owner.client
      .from("occasion_items")
      .insert({
        plan_id: tmp.data!.id,
        clan_id: clanId,
        offset_days: 0,
        title: "A",
      });
    await owner.client.from("occasion_plans").delete().eq("id", tmp.data!.id);
    const left = await adminClient()
      .from("occasion_items")
      .select("id")
      .eq("plan_id", tmp.data!.id);
    expect((left.data ?? []).length).toBe(0);
  });
});
