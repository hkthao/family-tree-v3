import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  adminClient,
  anonClient,
  createTestUser,
  deleteUser,
  type TestUser,
} from "../supabase-helpers";

describe("RLS: ladder backgrounds", () => {
  let admin: TestUser;
  let member: TestUser;
  const id = `test-${crypto.randomUUID()}`;
  const images = {
    image_doc: "/bac-thang/nen/hue-doc.webp",
    image_ngang: "/bac-thang/nen/hue-ngang.webp",
  };

  beforeAll(async () => {
    admin = await createTestUser({ isPlatformAdmin: true });
    member = await createTestUser();
  });

  afterAll(async () => {
    await adminClient()
      .from("ladder_backgrounds")
      .delete()
      .in("id", [id, `${id}-member`]);
    if (admin) await deleteUser(admin.id);
    if (member) await deleteUser(member.id);
  });

  it("lets admins manage drafts and exposes only published rows to guests and members", async () => {
    const table = () => admin.client.from("ladder_backgrounds");
    const insert = await table()
      .insert({ id, name_vi: "Hình thử" })
      .select()
      .single();
    expect(insert.error).toBeNull();
    expect(insert.data?.visible).toBe(false);
    for (const client of [anonClient(), member.client]) {
      const read = await client
        .from("ladder_backgrounds")
        .select("id")
        .eq("id", id);
      expect(read.error).toBeNull();
      expect(read.data).toEqual([]);
    }

    const deny = await table()
      .update({ visible: true, image_doc: images.image_doc })
      .eq("id", id);
    expect(deny.error?.code).toBe("23514");
    const publish = await table()
      .update({ visible: true, ...images })
      .eq("id", id);
    expect(publish.error).toBeNull();

    const read = await anonClient()
      .from("ladder_backgrounds")
      .select("id")
      .eq("id", id)
      .single();
    expect(read.error).toBeNull();
    expect(read.data?.id).toBe(id);
    const memberTable = () => member.client.from("ladder_backgrounds");
    const forbidden = await memberTable().insert({
      id: `${id}-member`,
      name_vi: "Hình thử",
    });
    expect(forbidden.error?.code).toBe("42501");
    const update = await memberTable()
      .update({ name_vi: "Không có quyền" })
      .eq("id", id)
      .select();
    expect(update.data).toEqual([]);
    const remove = await memberTable().delete().eq("id", id).select();
    expect(remove.data).toEqual([]);
    const deleted = await table().delete().eq("id", id).select("id").single();
    expect(deleted.data?.id).toBe(id);
  });

  it("protects the built-ins even against a platform admin", async () => {
    const table = () => admin.client.from("ladder_backgrounds");
    const seeds = await table().select("id").eq("builtin", true);
    expect(seeds.error).toBeNull();
    expect(seeds.data?.map((row) => row.id).sort()).toEqual([
      "bien",
      "hue",
      "mientay",
      "muagat",
      "noel",
      "ongtao",
      "tayboc",
      "tayguyen",
      "tet",
      "vulan",
    ]);
    const unmark = await table().update({ builtin: false }).eq("id", "hue");
    expect(unmark.error?.code).toBe("23514");
    const remove = await table().delete().eq("id", "hue");
    expect(remove.error?.code).toBe("23514");
  });
  it("restricts uploads to platform admins and exposes uploaded media to guests", async () => {
    const path = `${id}/doc-test.webp`;
    const bucket = "ladder-backgrounds";
    const image = Buffer.from(
      "UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEAAUAmJaQAA3AA/vuUAAA=",
      "base64",
    );
    const opts = { contentType: "image/webp" };
    const denied = await member.client.storage
      .from(bucket)
      .upload(path, image, opts);
    expect(denied.error).not.toBeNull();
    try {
      const uploaded = await admin.client.storage
        .from(bucket)
        .upload(path, image, opts);
      expect(uploaded.error).toBeNull();
      const {
        data: { publicUrl },
      } = anonClient().storage.from(bucket).getPublicUrl(path);
      const response = await fetch(publicUrl, {
        headers: { Origin: "https://example.test" },
      });
      expect(response.ok).toBe(true);
      expect(response.headers.get("access-control-allow-origin")).toMatch(
        /^(\*|https:\/\/example\.test)$/,
      );
    } finally {
      await adminClient().storage.from(bucket).remove([path]);
    }
  });
});
