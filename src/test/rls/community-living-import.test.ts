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

describe("Quyền công khai người còn sống từ dòng họ", () => {
  let owner: TestUser;
  let outsider: TestUser;
  let clan: string;
  let origin: string;
  let copy: string;
  const admin = adminClient();
  const guest = anonClient();
  const tag = crypto.randomUUID().slice(0, 8);
  const name = `Huỳnh Văn Hiếu ${tag}`;
  const hiddenName = `Huỳnh V. H. ${tag[0]}.`;
  const place = "Cần Thơ";

  async function stored() {
    const result = await admin.from("community_persons").select("*").eq("origin_person_id", origin).single();
    expect(result.error).toBeNull();
    return result.data!;
  }

  const importClan = (options: Record<string, unknown> = {}) =>
    rpc(owner.client, "community_import_clan", { p_clan: clan, ...options });

  const preferences = () => rpc(owner.client, "community_clan_import_preferences", { p_clan: clan });

  const sync = async () =>
    expect((await rpc(owner.client, "community_sync_origin", { p_clan: clan })).error).toBeNull();

  const optIn = { p_include_living: true, p_living_consent: true };
  const findGuest = async (query: string) => {
    const result = await rpc<{ items: { id: string }[] }>(guest, "community_search", { p_query: query });
    expect(result.error).toBeNull();
    return result.data!.items.find((person) => person.id === copy);
  };

  beforeAll(async () => {
    owner = await createTestUser();
    outsider = await createTestUser();
    expect((await rpc(outsider.client, "community_accept_rules")).error).toBeNull();
    clan = await createTestClan(owner, { visibility: "public" });
    expect((await admin.from("clans").update({ public_show_tree: true }).eq("id", clan)).error).toBeNull();
    const result = await admin.from("persons").insert({
      clan_id: clan,
      full_name: name,
      gender: "M",
      is_living: true,
      birth_date: "1986-04-01",
      birth_date_precision: "day",
      birth_place: place,
    }).select("id").single();
    expect(result.error).toBeNull();
    origin = result.data!.id;
  });

  afterAll(async () => {
    if (clan) {
      const { data: copies } = await admin.from("community_persons").select("id").eq("origin_clan_id", clan);
      if (copies?.length) {
        await admin.from("community_edits").delete().in("person_id", copies.map(({ id }) => id));
        await admin.from("community_persons").delete().eq("origin_clan_id", clan);
      }
    }
    if (owner) await deleteUser(owner.id);
    if (outsider) await deleteUser(outsider.id);
  });

  it("áp dụng lựa chọn của chủ họ khi nhập và đồng bộ", async () => {
    expect((await importClan()).error?.message).toBe("community_rules_required");
    expect((await rpc(owner.client, "community_accept_rules")).error).toBeNull();
    expect((await preferences()).data).toMatchObject({ include_living: false, has_imported_people: false });
    expect((await importClan()).data).toMatchObject({ imported: 0, skipped_living: 1 });
    expect((await importClan({ p_include_living: true })).error?.message).toBe("community_living_consent_required");
    expect((await rpc(outsider.client, "community_import_clan", { p_clan: clan, ...optIn })).error?.message)
      .toBe("community_clan_owner_only");
    expect((await rpc(outsider.client, "community_clan_import_preferences", { p_clan: clan })).error?.message)
      .toBe("community_clan_owner_only");
    expect((await rpc(guest, "community_import_clan", { p_clan: clan, ...optIn })).error).not.toBeNull();

    expect((await importClan(optIn)).data).toMatchObject({ imported: 1, skipped_living: 0 });
    expect((await preferences()).data).toMatchObject({ include_living: true, has_imported_people: true });
    copy = (await stored()).id;
    expect(await stored()).toMatchObject({
      full_name: hiddenName, birth_year: null, birth_place: null, death_year: null, is_living: true,
    });
    expect(await findGuest(hiddenName)).toBeDefined();
    expect(await findGuest(name)).toBeUndefined();
    const window = await rpc<{ persons: { id: string; origin_person: unknown }[] }>(
      guest, "community_window", { p_center: copy },
    );
    expect(window.error).toBeNull();
    expect(window.data!.persons.find((p) => p.id === copy)).toMatchObject({
      full_name: hiddenName, origin_person: null,
    });
    expect((await admin.from("community_edits").insert({
      person_id: copy, action: "edit", field: "full_name", new_value: name, by_user: owner.id,
    })).error).toBeNull();
    expect((await rpc(guest, "community_person_history", { p_id: copy })).data).toEqual([]);

    expect((await importClan({
      ...optIn, p_abbreviate_name: false, p_hide_birth_year: false, p_hide_birth_place: false,
    })).data).toMatchObject({ imported: 0 });
    expect(await stored()).toMatchObject({ id: copy, full_name: name, birth_year: 1986, birth_place: place });

    const newcomer = await admin.from("persons").insert({
      clan_id: clan, gender: "M", is_living: true, full_name: `Huỳnh Minh An ${tag}`,
      birth_date: "1990-05-01", birth_date_precision: "day", birth_place: place,
    }).select("id, full_name").single();
    expect(newcomer.error).toBeNull();
    expect((await importClan()).data).toMatchObject({ imported: 1, skipped_living: 0 });
    const importedNewcomer = await admin.from("community_persons").select("full_name, birth_year, birth_place")
      .eq("origin_person_id", newcomer.data!.id).single();
    expect(importedNewcomer.error).toBeNull();
    expect(importedNewcomer.data).toEqual({ full_name: newcomer.data!.full_name, birth_year: 1990, birth_place: place });

    const before = await preferences();
    expect(before.data).toMatchObject({
      include_living: true, abbreviate_name: false, hide_birth_year: false, hide_birth_place: false,
    });
    expect((await importClan({
      p_include_living: null, p_abbreviate_name: true, p_hide_birth_year: true, p_hide_birth_place: true,
    })).data).toMatchObject({ imported: 0, skipped_living: 0 });
    expect(await preferences()).toEqual(before);
    expect((await admin.from("persons").update({ birth_date: "1987-04-01" }).eq("id", origin)).error).toBeNull();
    await sync();
    expect(await stored()).toMatchObject({ birth_year: 1987 });

    expect((await importClan(optIn)).error).toBeNull();
    expect(await stored()).toMatchObject({ id: copy, full_name: hiddenName, birth_year: null, birth_place: null });

    expect((await importClan({ p_include_living: false })).error).toBeNull();
    expect((await importClan()).data).toMatchObject({ imported: 0, skipped_living: 2 });
    expect(await stored()).toMatchObject({ id: copy, hidden_reason: "origin", deleted_at: null });
    expect(await findGuest(hiddenName)).toBeUndefined();
    expect((await importClan(optIn)).error).toBeNull();
    expect(await findGuest(hiddenName)).toBeDefined();

    expect((await admin.from("clans").update({ public_show_tree: false }).eq("id", clan)).error).toBeNull();
    await sync();
    expect(await stored()).toMatchObject({ hidden_reason: "origin" });
    expect((await admin.from("clans").update({ public_show_tree: true, visibility: "private" }).eq("id", clan)).error).toBeNull();
    await sync();
    expect(await stored()).toMatchObject({ hidden_reason: "origin" });
    expect((await admin.from("clans").update({ visibility: "public" }).eq("id", clan)).error).toBeNull();
    await sync();
    expect(await stored()).toMatchObject({ hidden_at: null });

    expect((await admin.from("community_persons")
      .update({ hidden_at: new Date().toISOString(), hidden_reason: "moderator" }).eq("id", copy)).error).toBeNull();
    expect((await importClan({ p_include_living: false })).error).toBeNull();
    expect((await importClan(optIn)).error).toBeNull();
    expect(await stored()).toMatchObject({ hidden_reason: "moderator" });

    expect((await admin.from("persons")
      .update({ is_living: false, death_date: "2025-02-01", death_date_precision: "day" }).eq("id", origin)).error).toBeNull();
    await sync();
    expect(await stored()).toMatchObject({
      id: copy, is_living: false, full_name: name, birth_year: 1987, birth_place: place, death_year: 2025,
      hidden_reason: "moderator",
    });
  });
});
