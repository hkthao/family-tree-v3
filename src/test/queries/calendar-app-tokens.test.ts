import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  createCalendarAppToken,
  listCalendarAppTokens,
  revokeCalendarAppToken,
} from "@/lib/queries/calendar-app-tokens";

import { addMember, adminClient, createTestClan, createTestUser, deleteUser, type TestUser } from "../supabase-helpers";

describe("calendar_app_tokens RLS", () => {
  let owner: TestUser;
  let viewer: TestUser;
  let outsider: TestUser;
  let clanId: string;

  beforeAll(async () => {
    [owner, viewer, outsider] = await Promise.all([createTestUser(), createTestUser(), createTestUser()]);
    clanId = await createTestClan(owner);
    await addMember(clanId, viewer, "viewer");
  });
  afterAll(async () => {
    await Promise.all([viewer, outsider].map((u) => deleteUser(u.id)));
  });

  it("thành viên thường tự tạo được, người ngoài thì không", async () => {
    const token = await createCalendarAppToken(clanId, viewer.id, viewer.client);
    expect(token).toMatch(/^lht_[A-Za-z0-9_-]{43}$/);
    await expect(createCalendarAppToken(clanId, outsider.id, outsider.client)).rejects.toThrow();
    await expect(createCalendarAppToken(clanId, viewer.id, owner.client)).rejects.toThrow();
  });

  it("rời dòng họ rồi vào lại: token cũ vẫn bị thu hồi", async () => {
    await createCalendarAppToken(clanId, viewer.id, viewer.client);
    await adminClient().from("clan_members").delete().eq("clan_id", clanId).eq("user_id", viewer.id);
    await addMember(clanId, viewer, "viewer");
    expect(await listCalendarAppTokens(clanId, viewer.id, viewer.client)).toEqual([]);
    await createCalendarAppToken(clanId, viewer.id, viewer.client);
  });

  it("chỉ chủ token thấy và thu hồi; không đọc được băm, không bỏ thu hồi được", async () => {
    const [mine] = await listCalendarAppTokens(clanId, viewer.id, viewer.client);
    expect(await listCalendarAppTokens(clanId, viewer.id, owner.client)).toEqual([]);
    expect((await viewer.client.from("calendar_app_tokens").select("token_hash")).error).not.toBeNull();

    await revokeCalendarAppToken(mine.id, owner.client); // không khớp dòng nào
    expect(await listCalendarAppTokens(clanId, viewer.id, viewer.client)).toHaveLength(1);
    await revokeCalendarAppToken(mine.id, viewer.client);
    expect(await listCalendarAppTokens(clanId, viewer.id, viewer.client)).toEqual([]);
    const undo = await viewer.client.from("calendar_app_tokens").update({ revoked_at: null }).eq("id", mine.id);
    expect(undo.error).not.toBeNull();
  });
});
