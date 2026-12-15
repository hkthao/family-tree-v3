import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  adminClient,
  anonClient,
  createTestClan,
  createTestUser,
  deleteUser,
  type Client,
  type TestUser,
} from "../supabase-helpers";

function rpc<T = unknown>(client: Client, name: string, args: Record<string, unknown> = {}) {
  return (client.rpc as unknown as (
    fn: string,
    values: typeof args,
  ) => PromiseLike<{ data: T | null; error: { message: string } | null }>).call(client, name, args);
}

describe("Quyền khai hậu duệ của dòng họ", () => {
  const db = adminClient();
  const guest = anonClient();
  let owner: TestUser;
  let outsider: TestUser;
  let platformAdmin: TestUser;
  let clanId: string;
  let historicId: string;
  let ancestorId: string;
  let otherId: string;
  const name = `Vị tổ ${crypto.randomUUID().slice(0, 8)}`;
  const args = () => ({ p_clan: clanId, p_ancestor: ancestorId, p_gap: 8, p_evidence: "Bia đá" });
  const list = async (client: Client) => {
    const result = await rpc<Array<{ clan_id: string }>>(client, "community_descent_claims_list");
    expect(result.error).toBeNull();
    return result.data!.filter((claim) => claim.clan_id === clanId);
  };

  beforeAll(async () => {
    owner = await createTestUser();
    outsider = await createTestUser();
    platformAdmin = await createTestUser({ isPlatformAdmin: true });
    clanId = await createTestClan(owner, { visibility: "public" });
    expect((await db.from("clans").update({ public_show_tree: true }).eq("id", clanId)).error).toBeNull();
    const historic = await db.from("clans").insert({
      name: "Họ lịch sử thử nghiệm", kind: "historical", visibility: "public", public_show_tree: true,
    }).select("id").single();
    expect(historic.error).toBeNull();
    historicId = historic.data!.id;
    const rows = await db.from("community_persons").insert([
      { full_name: name, origin_clan_id: historicId, gender: "M", is_living: false, created_by: owner.id },
      { full_name: "Vị tổ thứ hai", origin_clan_id: historicId, gender: "M", is_living: false, created_by: owner.id },
    ]).select("id, full_name");
    expect(rows.error).toBeNull();
    ancestorId = rows.data!.find((row) => row.full_name === name)!.id;
    otherId = rows.data!.find((row) => row.full_name !== name)!.id;
  });

  afterAll(async () => {
    if (historicId) {
      await db.from("community_persons").delete().eq("origin_clan_id", historicId);
      await db.from("clans").delete().eq("id", historicId);
    }
    if (clanId) await db.from("clans").delete().eq("id", clanId);
    for (const user of [owner, outsider, platformAdmin]) if (user) await deleteUser(user.id);
  });

  it("công khai ngay, chỉ chủ họ hoặc admin hệ thống khai và gỡ, mỗi họ một vị tổ", async () => {
    expect((await rpc(guest, "community_descent_claim_set", args())).error).not.toBeNull();
    expect((await rpc(outsider.client, "community_descent_claim_set", args())).error?.message)
      .toBe("community_clan_owner_only");
    expect((await rpc(owner.client, "community_descent_claim_set", { ...args(), p_gap: 0 })).error?.message)
      .toBe("community_descent_bad_details");
    expect((await rpc(owner.client, "community_descent_claim_set", args())).error).toBeNull();
    expect(await list(guest)).toEqual([expect.objectContaining({
      clan_id: clanId, ancestor_id: ancestorId, ancestor_name: name, gap: 8, evidence: "Bia đá",
    })]);

    // Nếu nhập file lỗi thì lời khai trong cùng giao dịch cũng không đổi.
    expect((await rpc(owner.client, "community_accept_rules")).error).toBeNull();
    expect((await rpc(owner.client, "community_descent_import_file", {
      ...args(), p_ancestor: otherId, p_persons: [], p_parents: [], p_spouses: [], p_source: "Gia phả giấy",
    })).error?.message).toBe("community_import_size");
    expect(await list(guest)).toEqual([expect.objectContaining({ ancestor_id: ancestorId })]);

    expect((await rpc(platformAdmin.client, "community_descent_claim_set", { ...args(), p_ancestor: otherId, p_gap: null })).error)
      .toBeNull();
    expect(await list(guest)).toEqual([expect.objectContaining({ ancestor_id: otherId, gap: null })]);
    expect((await rpc(outsider.client, "community_descent_claim_remove", { p_clan: clanId })).error?.message)
      .toBe("community_clan_owner_only");

    expect((await db.from("community_persons").update({ hidden_at: new Date().toISOString() }).eq("id", otherId)).error)
      .toBeNull();
    expect(await list(guest)).toEqual([]);
    expect(await list(platformAdmin.client)).toEqual([]);
    expect((await rpc(platformAdmin.client, "community_descent_claim_set", { ...args(), p_ancestor: otherId })).error?.message)
      .toBe("community_descent_ancestor_unavailable");
    expect((await rpc(owner.client, "community_descent_claim_exists", { p_clan: clanId })).data).toBe(true);
    expect((await rpc(owner.client, "community_descent_claim_remove", { p_clan: clanId })).error).toBeNull();
    expect((await rpc(owner.client, "community_descent_claim_exists", { p_clan: clanId })).data).toBe(false);
  });
});
