import { describe, expect, it } from "vitest";

import { isPersonRole, PERSON_ROLE_CODES, roleLabel } from "@/lib/personRoles";

describe("Danh mục vai trò", () => {
  it("có nhãn cho mọi mã và giữ nguyên dấu tiếng Việt", () => {
    expect(PERSON_ROLE_CODES.map(roleLabel)).toEqual([
      "Vua khai quốc",
      "Vua",
      "Hoàng hậu",
      "Thừa tướng",
      "Danh tướng",
      "Danh nhân",
    ]);
  });

  it("chỉ nhận mã cố định", () => {
    expect(PERSON_ROLE_CODES.every(isPersonRole)).toBe(true);
    for (const value of [
      null,
      "",
      "Vua",
      "thuy_to",
      "constructor",
      "toString",
      1,
    ]) {
      expect(isPersonRole(value)).toBe(false);
      expect(roleLabel(value)).toBeUndefined();
    }
  });
});
