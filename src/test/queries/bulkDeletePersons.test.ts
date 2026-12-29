import { afterAll, describe, expect, it } from "vitest";

import { createClan } from "@/lib/queries/clans";
import { assignExistingParent } from "@/lib/queries/families";
import { createPerson, deletePersonsBulk, previewDeletePersons } from "@/lib/queries/persons";

import { createTestUser, deleteUser } from "../supabase-helpers";

describe("xoá người hàng loạt (preview + theo lô)", () => {
  const cleanup: string[] = [];
  afterAll(async () => {
    for (const id of cleanup) await deleteUser(id);
  });

  it("báo hậu quả, xoá đúng số người, đếm đúng, và người ngoài dòng họ bị từ chối", async () => {
    const owner = await createTestUser({ displayName: "Chu" });
    const stranger = await createTestUser({ displayName: "Khach" });
    cleanup.push(owner.id, stranger.id);
    const { id: clanId } = await createClan({ name: "Họ Xoá" }, owner.id, owner.client);

    const root = await createPerson({ clan_id: clanId, full_name: "Tổ", gender: "M", is_root: true }, owner.client);
    const kid = await createPerson({ clan_id: clanId, full_name: "Con", gender: "M" }, owner.client);
    const other = await createPerson({ clan_id: clanId, full_name: "Khác", gender: "F" }, owner.client);
    await assignExistingParent(kid.id, root.id, owner.client);

    const p = await previewDeletePersons(clanId, [root.id, other.id], owner.client);
    expect(p).toMatchObject({ total: 2, includes_root: true, orphaned_children: 1, parents_with_children_left: 1 });

    // Xoá cả cha và con: con không còn "mất cha mẹ" vì cũng nằm trong nhóm xoá.
    const p2 = await previewDeletePersons(clanId, [root.id, kid.id], owner.client);
    expect(p2.orphaned_children).toBe(0);

    await expect(deletePersonsBulk(clanId, [kid.id], {}, stranger.client)).rejects.toThrow();

    const progress: number[] = [];
    const r = await deletePersonsBulk(clanId, [kid.id, kid.id, other.id], { onProgress: (d) => progress.push(d) }, owner.client);
    expect(r.deleted).toBe(2); // trùng id chỉ tính một lần; đếm đúng (bản cũ luôn báo 0)
    expect(progress[progress.length - 1]).toBe(2);

    const left = await owner.client.from("persons").select("id").eq("clan_id", clanId).is("deleted_at", null);
    expect(left.data?.map((x) => x.id)).toEqual([root.id]);
  });
});
