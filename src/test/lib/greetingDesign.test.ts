import { describe, expect, it } from "vitest";

import { EMPTY_GREETING_DESIGN, parseGreetingDesign } from "@/lib/cards/greetingDesign";

describe("parseGreetingDesign", () => {
  it("không có thiết kế (thiệp cũ): mặc định + trường biết được từ cột khác", () => {
    expect(parseGreetingDesign(null, { toId: "p2" })).toEqual({ ...EMPTY_GREETING_DESIGN, toId: "p2" });
  });
  it("đọc đủ trường hợp lệ, bỏ giá trị sai kiểu", () => {
    const d = parseGreetingDesign({ v: 1, fromId: "a", toId: "b", tone: "funny", format: "square", pick: 2, edits: { x: "y", z: 5 }, signature: "Cháu Minh", templateId: "t1", manualAudience: "ong_ba" });
    expect(d).toMatchObject({ fromId: "a", toId: "b", tone: "funny", format: "square", pick: 2, edits: { x: "y" }, signature: "Cháu Minh", templateId: "t1", manualAudience: "ong_ba" });
  });
  it("giọng văn / khổ lạ rơi về mặc định", () => {
    const d = parseGreetingDesign({ tone: "angry", format: "huge", pick: -3 });
    expect(d.tone).toBe("warm");
    expect(d.format).toBe("vertical");
    expect(d.pick).toBe(0);
  });
});
