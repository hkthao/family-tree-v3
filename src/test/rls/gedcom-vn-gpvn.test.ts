import { readGpvn } from "gedcom-vn";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { buildGpvn, fetchLayer2 } from "@/lib/gedcomVn/exportGpvn";
import { treeToPayload } from "@/lib/gedcomVn/importClan";
import { getClanBookData } from "@/lib/queries/clan-book";

import { adminClient, createTestClan, createTestUser, deleteUser, type TestUser } from "../supabase-helpers";

describe("xuất gói .gpvn từ DB local", () => {
  const admin = adminClient();
  let owner: TestUser;
  let clanId: string;
  let ancestor: string;
  let living: string;
  let placeId: string;

  beforeAll(async () => {
    owner = await createTestUser({ displayName: "GpvnOwner", maxClans: 5 });
    clanId = await createTestClan(owner, { name: "Họ Gói" });
    const add = async (full_name: string, extra: Record<string, unknown> = {}) => {
      const { data, error } = await admin.from("persons").insert({ clan_id: clanId, full_name, gender: "M", ...extra }).select("id").single();
      if (error) throw new Error(error.message);
      return data.id as string;
    };
    ancestor = await add("Nguyễn Cụ Tổ", { is_living: false, death_date: "1950-03-01", death_date_precision: "day" });
    living = await add("Nguyễn Người Sống", { birth_date: "1990-01-01", birth_date_precision: "day" });

    const { data: cem } = await admin.from("cemeteries").insert({ clan_id: clanId, name: "Nghĩa trang X", address: "Xã Y" }).select("id").single();
    const { data: rp, error: e1 } = await admin.from("resting_places").insert({ clan_id: clanId, kind: "grave", name: "Mộ Cụ Tổ", latitude: 10.5, longitude: 106.5, cemetery_id: cem!.id, status: "existing" }).select("id").single();
    if (e1) throw new Error(e1.message);
    placeId = rp.id;
    await admin.from("resting_place_occupants").insert([{ resting_place_id: placeId, person_id: ancestor, clan_id: clanId, note: "chính" }, { resting_place_id: placeId, person_id: living, clan_id: clanId }]);
    await admin.from("resting_place_relocations").insert({ resting_place_id: placeId, clan_id: clanId, from_label: "Mộ cũ", moved_on: "2001-04-05" });

    const { error: e3 } = await admin.from("events").insert([
      { clan_id: clanId, title: "Giỗ Cụ Tổ", event_type: "memorial", is_yearly: true, lunar_month: 4, lunar_day: 15, lunar_is_leap: true, related_person_id: ancestor, resting_place_id: placeId },
      { clan_id: clanId, title: "Họp họ", event_type: "reunion", date_solar: "2026-02-10", is_yearly: false, lunar_is_leap: false },
      { clan_id: clanId, title: "Lặp thiếu ngày", event_type: "custom", is_yearly: true, lunar_month: 5, lunar_is_leap: false },
    ]);
    if (e3) throw new Error(e3.message);
    const { data: h, error: e2 } = await admin.from("heritage_items").insert({ clan_id: clanId, category: "story", title: "Chuyện họ", sections: [{ heading: "Mở đầu", body: "Ngày xưa" }], built_year: 1900 }).select("id").single();
    if (e2) throw new Error(e2.message);
    await admin.from("heritage_people").insert({ item_id: h.id, person_id: ancestor, clan_id: clanId, role_note: "nhân vật" });
    await admin.from("heritage_media").insert([
      { item_id: h.id, clan_id: clanId, kind: "photo", external_url: "https://example.org/a.jpg", caption: "ảnh ngoài" },
      { item_id: h.id, clan_id: clanId, kind: "photo", path: "x/y.jpg" },
    ]);
  });
  afterAll(async () => { await deleteUser(owner.id); });

  async function build(hideLiving: boolean) {
    const book = await getClanBookData(clanId, owner.client);
    const layer2 = await fetchLayer2(clanId, owner.client);
    const out = await buildGpvn({ name: "Họ Gói", description: null }, book, layer2, { hideLiving });
    return { out, pkg: await readGpvn(out.bytes) };
  }

  it("đọc lại không lỗi, giữ mộ phần, sự kiện, di sản", async () => {
    const { out, pkg } = await build(false);
    expect(pkg.ok).toBe(true);
    const ext = pkg.extension!;
    expect(ext.restingPlaces).toHaveLength(1);
    const rp = ext.restingPlaces![0];
    expect(rp).toMatchObject({ kind: "grave", name: "Mộ Cụ Tổ", latitude: 10.5, cemetery: { name: "Nghĩa trang X" } });
    expect(rp.occupants).toHaveLength(2);
    expect(rp.relocations).toEqual([{ fromLabel: "Mộ cũ", movedOn: "2001-04-05" }]);
    const memorial = ext.events!.find((e) => e.title === "Giỗ Cụ Tổ")!;
    expect(memorial).toMatchObject({ type: "memorial", isYearly: true, lunar: { month: 4, day: 15, leap: true }, restingPlaceUid: rp.uid });
    expect(ext.events!.find((e) => e.title === "Lặp thiếu ngày")!.isYearly).toBeUndefined();
    const her = ext.heritage![0];
    expect(her.sections).toEqual([{ heading: "Mở đầu", body: "Ngày xưa" }]);
    expect(her.media).toHaveLength(1);
    expect(her.media![0]).toMatchObject({ kind: "photo", externalUrl: "https://example.org/a.jpg", caption: "ảnh ngoài" });
    expect(out.warnings.map((w) => w.code)).toEqual(expect.arrayContaining(["dropped-yearly", "local-media-skipped"]));
  });

  it("ẩn người còn sống: không lọt tên, ngày sinh, và người sống rời khỏi mộ chung", async () => {
    const { out, pkg } = await build(true);
    expect(pkg.ok).toBe(true);
    expect(pkg.treeText).not.toContain("Người Sống");
    expect(pkg.treeText).not.toContain("1990");
    expect(pkg.treeText).toContain("Cụ Tổ");
    const rp = pkg.extension!.restingPlaces![0];
    expect(rp.occupants).toHaveLength(1);
    expect(pkg.manifest!.redactedLiving).toBe(true);
    expect(out.bytes.length).toBeGreaterThan(0);
  });

  it("nhập gói vào dòng họ khác, nhập lại không nhân đôi (khép vòng)", async () => {
    const { pkg } = await build(false);
    const target = await createTestClan(owner, { name: "Họ Nhận" });
    const stranger = await createTestUser({ displayName: "GpvnStranger" });
    try {
      const run = async () => {
        const t = await owner.client.rpc("import_gedcom_vn", { target_clan: target, payload: treeToPayload(pkg.tree) });
        expect(t.error).toBeNull();
        const l = await owner.client.rpc("import_gedcom_vn_layer2", { target_clan: target, payload: pkg.extension as never });
        expect(l.error).toBeNull();
        return l.data as Record<string, number>;
      };
      const first = await run();
      expect(first).toMatchObject({
        resting_places_created: 1, events_created: 3, heritage_created: 1, person_refs_missing: 0, local_media_ignored: 0,
      });

      const { data: rps } = await owner.client.from("resting_places")
        .select("name, latitude, cemetery:cemeteries(name), resting_place_occupants(person_id), resting_place_relocations(from_label, moved_on)")
        .eq("clan_id", target);
      expect(rps).toHaveLength(1);
      expect(rps![0]).toMatchObject({ name: "Mộ Cụ Tổ", latitude: 10.5, cemetery: { name: "Nghĩa trang X" } });
      expect(rps![0].resting_place_occupants).toHaveLength(2);
      expect(rps![0].resting_place_relocations).toEqual([{ from_label: "Mộ cũ", moved_on: "2001-04-05" }]);

      const { data: evs } = await owner.client.from("events")
        .select("title, event_type, is_yearly, lunar_month, lunar_day, lunar_is_leap, date_solar, related_person_id, resting_place_id")
        .eq("clan_id", target).order("title");
      const memorial = evs!.find((e) => e.title === "Giỗ Cụ Tổ")!;
      expect(memorial).toMatchObject({ event_type: "memorial", is_yearly: true, lunar_month: 4, lunar_day: 15, lunar_is_leap: true, date_solar: null });
      expect(memorial.related_person_id).not.toBeNull();
      expect(memorial.resting_place_id).not.toBeNull();
      expect(evs!.find((e) => e.title === "Họp họ")).toMatchObject({ date_solar: "2026-02-10", is_yearly: false });

      const { data: her } = await owner.client.from("heritage_items")
        .select("title, sections, built_year, heritage_people(role_note), heritage_media!heritage_media_item_id_fkey(external_url, path)").eq("clan_id", target).single();
      expect(her).toMatchObject({ title: "Chuyện họ", sections: [{ heading: "Mở đầu", body: "Ngày xưa" }], built_year: 1900 });
      expect(her!.heritage_people).toEqual([{ role_note: "nhân vật" }]);
      expect(her!.heritage_media).toEqual([{ external_url: "https://example.org/a.jpg", path: null }]);

      const second = await run();
      expect(second).toMatchObject({ resting_places_created: 0, resting_places_skipped: 1, events_created: 0, events_skipped: 3, heritage_created: 0, heritage_skipped: 1 });
      const { count } = await owner.client.from("events").select("id", { count: "exact", head: true }).eq("clan_id", target);
      expect(count).toBe(3);

      const denied = await stranger.client.rpc("import_gedcom_vn_layer2", { target_clan: target, payload: pkg.extension as never });
      expect(denied.error).not.toBeNull();
    } finally {
      await deleteUser(stranger.id);
    }
  });
});
