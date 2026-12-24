import { describe, expect, it } from "vitest";

import { kinshipText } from "../../../mcp-server/src/kinshipText";

describe("get_kinship của MCP", () => {
  it("kèm ba miền khi khác nhau và cách gọi mở rộng", () => {
    const text = kinshipText("An", "Bình", {
      kind: "direct_descendant",
      aCallsB: "cụ ông",
      bCallsA: "chắt trai",
      reason: "trực hệ",
    });
    expect(text).toContain("An gọi Bình là: cụ ông");
    expect(text).toContain("Miền Nam: ông cố");
    expect(text).toContain("Hán–Việt: tằng tổ phụ");
    expect(text).toContain("phiên âm tham khảo");
  });

  it("không có liên hệ thì không thêm gì", () => {
    const text = kinshipText("An", "Bình", {
      kind: "unrelated",
      aCallsB: "—",
      bCallsA: "—",
      reason: "không liên hệ",
    });
    expect(text.split("\n")).toHaveLength(3);
  });
});
