import { describe, expect, it } from "vitest";

import { descentInput, descentLabel, withDescentEras } from "@/features/community-tree/descentClaims";
import { descentEndpoints } from "@/features/community-tree/descentOverlay";
import { ERA_NOW_KEY, eraAxis, rootEraData } from "@/features/community-tree/toF3";
import type { CommunityEra, CommunityWindow, DescentClaim } from "@/features/community-tree/types";

const claim: DescentClaim = {
  clan_id: "clan",
  clan_name: "Họ Nguyễn",
  ancestor_id: "ancestor",
  ancestor_name: "Nguyễn Văn An",
  ancestor_clan_id: "historic",
  ancestor_clan_name: "Họ Nguyễn thời Lê",
  ancestor_clan_category: "noble",
  ancestor_birth_year: 1520,
  gap: 8,
  evidence: "Bia đá",
};

describe("Lời khai hậu duệ", () => {
  it("kiểm căn cứ và số đời, cho phép bỏ trống số đời", () => {
    const draft = { ancestorId: claim.ancestor_id, gap: "", evidence: "  Bia đá  " };
    expect(descentInput(draft)).toEqual({ ancestor_id: claim.ancestor_id, gap: null, evidence: "Bia đá" });
    for (const gap of ["0", "-1", "1.5", "1000"]) {
      expect(descentInput({ ...draft, gap })).toBeUndefined();
    }
    expect(descentInput({ ...draft, evidence: "  " })).toBeUndefined();
    expect(descentInput({ ...draft, ancestorId: "" })).toBeUndefined();
    expect(descentLabel(8)).toBe("Tự khai · thất truyền 8 đời");
    expect(descentLabel(null)).toBe("Tự khai");
  });

  it("đặt thẻ họ ở Thời nay, kể cả khi chưa có đầu nhánh hay thẻ họ lịch sử", () => {
    const eras: CommunityEra[] = [{
      key: "royal", clan_id: "royal", name: "Triều Lê", start_year: 1428, total: 1, heads: [],
    }];
    const merged = withDescentEras(eras, [claim]);
    expect(merged.find((era) => era.key === claim.clan_id)).toMatchObject({ start_year: 9999, heads: [] });
    expect(merged.find((era) => era.key === claim.ancestor_clan_id)).toMatchObject({ start_year: 1520, heads: [] });
    expect(eraAxis(merged).parentOf.get(claim.clan_id)).toBe(ERA_NOW_KEY);
    expect(eras).toHaveLength(1);

    const root: CommunityWindow = {
      center: "root", persons: [{
        id: "root", full_name: "Gốc", gender: "M", birth_year: null, death_year: null,
        is_living: false, hidden: false, parent_count: 0, children_count: 0,
        birth_place: null, source: null, created_by: "owner",
      }], parents: [], spouses: [], truncated: false,
    };
    const data = rootEraData(root, "root", merged);
    const modern = data.find((datum) => datum.id === "era:clan");
    expect(modern?.data).toMatchObject({ descent_ancestor_name: claim.ancestor_name });
    expect(modern?.rels.parents).toEqual([`era:${ERA_NOW_KEY}`]);
    expect(modern?.rels.parents).not.toContain(claim.ancestor_id);
  });

  it("dùng vị tổ đang hiện, lùi về thẻ lịch sử khi thu gọn và bỏ qua người bị che", () => {
    const target = { x: 200, y: 300, hidden: false };
    const fallback = { x: 10, y: 20, hidden: false };
    const ancestor = { x: 30, y: 50, hidden: false };
    const cards = new Map([["era:clan", target], ["era:historic", fallback]]);
    expect(descentEndpoints(claim, cards)).toEqual({ source: fallback, target });
    cards.set("ancestor", ancestor);
    expect(descentEndpoints(claim, cards)).toEqual({ source: ancestor, target });
    cards.set("ancestor", { ...ancestor, hidden: true });
    expect(descentEndpoints(claim, cards)).toBeUndefined();
  });
});
