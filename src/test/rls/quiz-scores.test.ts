import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  addMember,
  createTestClan,
  createTestUser,
  deleteUser,
  type TestUser,
} from "../supabase-helpers";

describe("RLS: quiz scores", () => {
  let owner: TestUser;
  let member: TestUser;
  let outsider: TestUser;
  let clanId: string;
  const row = () => ({ clan_id: clanId, week: "2026-W52", player_name: "Người thử", score: 300, correct: 2, total: 10 });

  beforeAll(async () => {
    owner = await createTestUser();
    member = await createTestUser();
    outsider = await createTestUser();
    clanId = await createTestClan(owner);
    await addMember(clanId, member, "viewer");
  });

  afterAll(async () => {
    for (const user of [member, outsider, owner]) if (user) await deleteUser(user.id);
  });

  it("thành viên lưu điểm của mình một lần mỗi tuần, cả họ xem được", async () => {
    expect((await member.client.from("quiz_scores").insert(row())).error).toBeNull();
    expect((await member.client.from("quiz_scores").insert(row())).error?.code).toBe("23505");
    const read = await owner.client.from("quiz_scores").select("score").eq("clan_id", clanId);
    expect(read.data).toEqual([{ score: 300 }]);
  });

  it("người ngoài không xem, không ghi; không ghi hộ người khác", async () => {
    expect((await outsider.client.from("quiz_scores").select("score").eq("clan_id", clanId)).data).toEqual([]);
    expect((await outsider.client.from("quiz_scores").insert(row())).error).not.toBeNull();
    expect((await owner.client.from("quiz_scores").insert({ ...row(), user_id: member.id, week: "2026-W01" })).error).not.toBeNull();
  });

  it("người chơi không tự sửa hay xoá điểm; quản trị họ gỡ được", async () => {
    expect((await member.client.from("quiz_scores").update({ score: 1 }).eq("clan_id", clanId)).error).not.toBeNull();
    await member.client.from("quiz_scores").delete().eq("clan_id", clanId);
    expect((await owner.client.from("quiz_scores").select("score").eq("clan_id", clanId)).data).toHaveLength(1);
    expect((await owner.client.from("quiz_scores").delete().eq("clan_id", clanId)).error).toBeNull();
    expect((await owner.client.from("quiz_scores").select("score").eq("clan_id", clanId)).data).toEqual([]);
  });
});
