import { describe, expect, it } from "vitest";

import { toSharePayload } from "@/features/community-tree/sharePayload";
import type { CommunityPerson, CommunityWindow } from "@/features/community-tree/types";

const person = (id: string, gender: "M" | "F", extra: Partial<CommunityPerson> = {}): CommunityPerson => ({
  id,
  full_name: id,
  gender,
  birth_year: null,
  death_year: null,
  is_living: false,
  birth_place: null,
  source: null,
  created_by: "u",
  children_count: 0,
  parent_count: 0,
  ...extra,
});

const win: CommunityWindow = {
  center: "cha",
  truncated: false,
  persons: [
    person("cha", "M", { children_count: 1, parent_count: 2, birth_year: 938 }),
    person("me", "F", { children_count: 1 }),
    person("con", "M", { parent_count: 2, children_count: 0 }),
    person("dau", "F"),
  ],
  parents: [
    { child_id: "con", parent_id: "cha", role: "father" },
    { child_id: "con", parent_id: "me", role: "mother" },
  ],
  spouses: [
    { a_id: "me", b_id: "cha" },
    { a_id: "dau", b_id: "con" },
  ],
};

describe("toSharePayload", () => {
  const out = toSharePayload(win, { cha: "vua" }, "Đại gia phả");
  const by = (id: string) => out.persons.find((p) => p.id === id)!;

  it("gộp cha mẹ thành một gia đình, không trùng với liên kết vợ chồng", () => {
    expect(out.families).toHaveLength(2);
    const fam = out.families.find((f) => f.id === by("con").birth_family_id)!;
    expect(fam).toMatchObject({ husband_id: "cha", wife_id: "me" });
    expect(out.families.find((f) => f.wife_id === "dau")?.husband_id).toBe("con");
  });

  it("chỉ đánh dấu dâu / rể cho người lấy vào, kể cả khi cha mẹ nằm ngoài phần đã nạp", () => {
    expect(by("cha").birth_family_id).not.toBeNull();
    expect(by("me").birth_family_id).toBeNull();
    expect(by("dau").birth_family_id).toBeNull();
    expect(out.persons.some((p) => p.is_root)).toBe(false);
  });

  it("giữ vai trò và năm sinh đủ 4 chữ số", () => {
    expect(by("cha")).toMatchObject({ role: "vua", birth_date: "0938-01-01" });
  });
});
