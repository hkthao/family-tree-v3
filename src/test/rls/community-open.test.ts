import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { adminClient, createTestUser, deleteUser, type TestUser } from "../supabase-helpers";

/** Đại gia phả mở cho mọi tài khoản: đồng ý luật là dùng được; `allowed = false` vẫn chặn. */
describe("Đại gia phả mở cho mọi tài khoản", () => {
  let user: TestUser;
  let banned: TestUser;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rpc = (u: TestUser, fn: string) => (u.client as any).rpc(fn);

  beforeAll(async () => {
    user = await createTestUser();
    banned = await createTestUser();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (adminClient() as any).from("community_members").insert({ user_id: banned.id, allowed: false });
  });
  afterAll(async () => {
    await deleteUser(user.id);
    await deleteUser(banned.id);
  });

  it("tài khoản mới được dùng sau khi đồng ý luật", async () => {
    expect((await rpc(user, "community_status")).data).toMatchObject({ allowed: true, rules_accepted: false, tier: "new" });
    expect((await rpc(user, "community_accept_rules")).error).toBeNull();
    expect((await rpc(user, "community_status")).data).toMatchObject({ allowed: true, rules_accepted: true });
  });

  it("tài khoản bị chặn thì không tự mở lại được", async () => {
    expect((await rpc(banned, "community_status")).data).toMatchObject({ allowed: false });
    expect((await rpc(banned, "community_accept_rules")).error?.message).toMatch(/community_not_allowed/);
  });
});
