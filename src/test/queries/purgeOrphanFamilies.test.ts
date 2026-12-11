import { afterAll, describe, expect, it } from "vitest";

import { createClan } from "@/lib/queries/clans";
import { findOrCreateFamily } from "@/lib/queries/families";
import { createPerson, deletePerson } from "@/lib/queries/persons";

import { createTestUser, deleteUser } from "../supabase-helpers";

describe("purge_orphan_families", () => {
  const cleanup: string[] = [];
  afterAll(async () => {
    for (const id of cleanup) await deleteUser(id);
  });

  it("chỉ dọn gia đình không còn ai sống liên quan, theo tuổi xoá, và khôi phục lại được", async () => {
    const admin = await createTestUser({ displayName: "Admin", isPlatformAdmin: true });
    cleanup.push(admin.id);
    const { id: clanId } = await createClan({ name: "Họ Dọn" }, admin.id, admin.client);

    const father = await createPerson({ clan_id: clanId, full_name: "Cha", gender: "M" }, admin.client);
    const mother = await createPerson({ clan_id: clanId, full_name: "Mẹ", gender: "F" }, admin.client);
    const fam = await findOrCreateFamily(
      { clanId, partnerA: { id: father.id, gender: "M" }, partnerB: { id: mother.id, gender: "F" } },
      admin.client,
    );
    const famId = fam.id;

    // Còn người sống → không dọn.
    let dry = await admin.client.rpc("purge_orphan_families", { p_min_age: "0 seconds", p_dry_run: true });
    expect(dry.error).toBeNull();
    const before = (dry.data as number) ?? 0;

    await deletePerson(father.id, admin.client);
    await deletePerson(mother.id, admin.client);

    // Người vừa xoá: theo hạn 30 ngày thì CHƯA dọn; theo hạn 0 thì dọn.
    const recent = await admin.client.rpc("purge_orphan_families", { p_dry_run: true });
    const now0 = await admin.client.rpc("purge_orphan_families", { p_min_age: "0 seconds", p_dry_run: true });
    expect(now0.data as number).toBeGreaterThan(recent.data as number);
    expect(now0.data as number).toBeGreaterThan(before);

    const done = await admin.client.rpc("purge_orphan_families", { p_min_age: "0 seconds" });
    expect(done.error).toBeNull();
    const after = await admin.client.from("families").select("deleted_at").eq("id", famId).single();
    expect(after.data?.deleted_at).not.toBeNull();

    const restored = await admin.client.rpc("restore_purged_orphan_families", { p_clan: clanId });
    expect(restored.error).toBeNull();
    const back = await admin.client.from("families").select("deleted_at").eq("id", famId).single();
    expect(back.data?.deleted_at).toBeNull();
  });

  it("người dùng thường bị từ chối", async () => {
    const u = await createTestUser({ displayName: "Thuong" });
    cleanup.push(u.id);
    const r = await u.client.rpc("purge_orphan_families", { p_dry_run: true });
    expect(r.error?.message).toMatch(/platform admin/i);
  });
});
