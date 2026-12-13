import type { ShareViewPayload } from "@/lib/queries/share-view";

import { personDisplayName } from "./displayText";
import type { CommunityRoles, CommunityWindow } from "./types";

/**
 * Đổi một cửa sổ cây Đại gia phả sang đúng dạng dữ liệu của trang chia sẻ dòng họ, để dùng lại nguyên khối cây đó
 * (người xem thao tác y như trên link chia sẻ dòng họ).
 */
export function toSharePayload(
  w: CommunityWindow,
  roles: CommunityRoles,
  title: string,
): ShareViewPayload {
  const byId = new Map(w.persons.map((p) => [p.id, p]));

  const parents = new Map<string, { father?: string; mother?: string }>();
  for (const l of w.parents) {
    if (!byId.has(l.child_id) || !byId.has(l.parent_id)) continue;
    const cur = parents.get(l.child_id) ?? {};
    cur[l.role] = l.parent_id;
    parents.set(l.child_id, cur);
  }

  const families = new Map<string, ShareViewPayload["families"][number]>();
  const familyOf = (husband: string | null, wife: string | null) => {
    const id = `f:${husband ?? ""}:${wife ?? ""}`;
    if (!families.has(id))
      families.set(id, {
        id,
        husband_id: husband,
        wife_id: wife,
        spouse_order: null,
        created_at: null,
      });
    return id;
  };

  const birthFamily = new Map<string, string>();
  for (const [child, p] of parents)
    birthFamily.set(child, familyOf(p.father ?? null, p.mother ?? null));

  // Cặp vợ chồng chưa có con trong cửa sổ cũng phải thành một gia đình.
  for (const s of w.spouses) {
    const a = byId.get(s.a_id);
    const b = byId.get(s.b_id);
    if (!a || !b) continue;
    const [h, wife] = a.gender === "M" ? [a.id, b.id] : [b.id, a.id];
    familyOf(h, wife);
  }

  // Người "trong dòng" (không phải dâu / rể): có cha mẹ trong dữ liệu (dù nằm ngoài cửa sổ), hoặc là đầu nhánh có con
  // mà không lấy người thuộc dòng khác.
  const marriedIn = (id: string) =>
    w.spouses.some((s) => {
      const other = s.a_id === id ? s.b_id : s.b_id === id ? s.a_id : null;
      return other != null && (byId.get(other)?.parent_count ?? 0) > 0;
    });
  const inLine = (id: string, parentCount: number, childrenCount: number) =>
    parentCount > 0 || (childrenCount > 0 && !marriedIn(id));

  const year = (y: number | null) =>
    y == null ? null : `${String(y).padStart(4, "0")}-01-01`;

  return {
    clan_id: "",
    clan_name: title,
    root_person_id: null,
    scope: "tree_view",
    generation_offset: 0,
    persons: w.persons.map((p) => ({
      id: p.id,
      full_name: personDisplayName(p),
      gender: p.gender,
      is_living: p.is_living,
      is_root: false,
      role: roles[p.id] ?? p.role ?? null,
      generation: null,
      branch_id: null,
      // "ngoài cửa sổ": không trỏ tới gia đình nào đang vẽ, chỉ đánh dấu là người trong dòng.
      birth_family_id:
        birthFamily.get(p.id) ??
        (inLine(p.id, p.parent_count, p.children_count) ? "f:outside" : null),
      birth_order: null,
      birth_date: year(p.birth_year),
      birth_date_precision: p.birth_year == null ? null : "year",
      death_date: year(p.death_year),
      death_date_precision: p.death_year == null ? null : "year",
      photo_url: null,
    })),
    families: [...families.values()],
  };
}
