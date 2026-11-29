import { describe, expect, it } from "vitest";

import { SHARE_TTL_DAYS, shareLinkInput } from "@/lib/queries/share-links";

describe("shareLinkInput: MỘT bảng ánh xạ đối tượng chia sẻ → dữ liệu link", () => {
  it("cây: scope tree_view, không root, hạn ngắn", () => {
    expect(shareLinkInput("c1", { kind: "tree" })).toEqual({ clan_id: "c1", ttlDays: SHARE_TTL_DAYS.tree, scope: "tree_view" });
  });
  it("người / mộ / di sản: đúng scope + cột root, hạn dài cho QR dán khắc", () => {
    expect(shareLinkInput("c1", { kind: "person", id: "p" })).toMatchObject({ scope: "single_person", root_person_id: "p", ttlDays: SHARE_TTL_DAYS.entity });
    expect(shareLinkInput("c1", { kind: "grave", id: "g" })).toMatchObject({ scope: "resting_place", root_resting_place_id: "g" });
    expect(shareLinkInput("c1", { kind: "heritage", id: "h" })).toMatchObject({ scope: "heritage_item", root_heritage_item_id: "h" });
  });
  it("cho phép ghi đè hạn (Trung tâm chia sẻ)", () => {
    expect(shareLinkInput("c1", { kind: "tree" }, 7).ttlDays).toBe(7);
  });
});
