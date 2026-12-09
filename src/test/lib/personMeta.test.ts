import { describe, expect, it } from "vitest";

import { personMetaLine } from "@/lib/personMeta";

describe("personMetaLine", () => {
  it("thuỷ tổ, đời, đã mất", () => {
    expect(personMetaLine({ is_root: true, generation: 1, is_living: false })).toBe("Thuỷ tổ • Đời 1 • đã mất");
  });
  it("trừ độ lệch đời; người thường không có nhãn thuỷ tổ", () => {
    expect(personMetaLine({ is_root: false, generation: 5, is_living: false }, 2)).toBe("Đời 3 • đã mất");
  });
  it("thiếu dữ liệu thì không dòng nào", () => {
    expect(personMetaLine({})).toBeNull();
  });
});
