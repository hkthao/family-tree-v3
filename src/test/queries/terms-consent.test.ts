import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { adminClient, createTestUser, type TestUser } from "../supabase-helpers";

type Rpc = (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>;

describe("terms_my_status", () => {
  let user: TestUser;
  const status = async (version: string) => {
    const client = user.client as unknown as { rpc: Rpc };
    const { data, error } = await client.rpc("terms_my_status", { p_version: version });
    expect(error).toBeNull();
    return data;
  };
  const setMeta = (meta: Record<string, string>) =>
    adminClient().auth.admin.updateUserById(user.id, { user_metadata: meta });

  beforeAll(async () => {
    user = await createTestUser({ displayName: "Terms" });
  });
  afterAll(async () => {
    await adminClient().auth.admin.deleteUser(user.id);
  });

  it("chỉ công nhận đồng ý lúc đăng ký cho đúng phiên bản đã thấy", async () => {
    await setMeta({ terms_accepted_at: new Date().toISOString() });
    expect(await status("2027-01-01")).toBe(false);
    await setMeta({ terms_accepted_at: new Date().toISOString(), terms_version: "2027-01-01" });
    expect(await status("2027-02-02")).toBe(false);
    expect(await status("2027-01-01")).toBe(true);
  });
});
