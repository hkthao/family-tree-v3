import { afterAll, describe, expect, it } from "vitest";

import { getUserActivityStats } from "@/lib/queries/admin";

import { createTestUser, deleteUser } from "../supabase-helpers";

describe("queries: getUserActivityStats", () => {
  const cleanup: string[] = [];
  afterAll(async () => {
    for (const id of cleanup) await deleteUser(id);
  });

  it("người dùng thường bị từ chối", async () => {
    const user = await createTestUser({ displayName: "Thuong" });
    cleanup.push(user.id);
    await expect(getUserActivityStats(user.client)).rejects.toThrow(/platform admin/i);
  });

  it("quản trị nền tảng nhận các số đếm nhất quán", async () => {
    const admin = await createTestUser({ displayName: "Admin", isPlatformAdmin: true });
    cleanup.push(admin.id);
    const s = await getUserActivityStats(admin.client);
    expect(s.users_total).toBeGreaterThanOrEqual(1);
    expect(s.active_24h).toBeLessThanOrEqual(s.active_7d);
    expect(s.active_7d).toBeLessThanOrEqual(s.active_30d);
    expect(s.active_30d + s.dormant_30d + s.never_signed_in).toBe(s.users_total);
    expect(s.signed_in_7d).toBeLessThanOrEqual(s.signed_in_30d);
  });
});
