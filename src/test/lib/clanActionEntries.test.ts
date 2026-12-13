import { describe, expect, it } from "vitest";

import {
  clanActionEntries,
  filterEntries,
  POLICY_ENTRIES,
} from "@/lib/globalSearchStatic";
import type { ClanDetail } from "@/lib/queries/clan-detail";

const clan = (myRole: string | null) =>
  ({
    id: "c1",
    myRole,
    isPlatformAdmin: false,
    disabled_features: [],
    public_show_tree: false,
    share_sections: [],
    kind: "family",
  }) as unknown as ClanDetail;
const find = (role: string | null, q: string) =>
  filterEntries(clanActionEntries(clan(role)), q).map((e) => e.to);

describe("tìm kiếm: việc hay làm", () => {
  it("gõ tên việc là tới đúng chỗ", () => {
    expect(find("admin", "gop trung")).toContain(
      "/clans/c1/du-lieu?muc=thong-ke&panel=merge-persons",
    );
    expect(find("admin", "them nguoi")).toContain(
      "/clans/c1/people?panel=person-new",
    );
    expect(find("admin", "thiep khoe")).toContain("/clans/c1/thiep/khoe/new");
    expect(find("admin", "moi thanh vien")).toContain(
      "/clans/c1/members?moi=1",
    );
    expect(find("admin", "tai lich")).toContain("/clans/c1/events?muc=su-kien");
    expect(find("admin", "pdf")).toContain("/clans/c1/tree");
  });

  it("chỉ hiện việc người xem làm được", () => {
    expect(find("viewer", "gop trung")).toEqual([]);
    expect(find("viewer", "moi thanh vien")).toEqual([]);
    expect(clanActionEntries(clan(null))).toEqual([]);
  });

  it("không còn mục quy định về Zalo (đã gỡ khỏi trang)", () => {
    expect(POLICY_ENTRIES.filter((e) => /zalo/i.test(e.title))).toEqual([]);
  });
});
