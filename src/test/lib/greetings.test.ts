import { describe, expect, it } from "vitest";

import {
  audienceFromTerm,
  fillGreeting,
  GREETINGS,
  greetingsFor,
} from "@/lib/occasions/greetings";

describe("lời chúc Tết", () => {
  it("điền hết placeholder", () => {
    for (const g of GREETINGS) {
      const out = fillGreeting(g.text, { xungHo: "cháu", ten: "bác" });
      expect(out).not.toMatch(/\{[a-z_]+\}/);
    }
  });
  it("lọc theo người nhận và giọng", () => {
    expect(greetingsFor("ong_ba").length).toBeGreaterThanOrEqual(6);
    expect(greetingsFor("ong_ba", "warm").every((g) => g.tone === "warm")).toBe(
      true,
    );
  });
  it("suy nhóm người nhận từ cách gọi", () => {
    expect(audienceFromTerm("bà nội")).toBe("ong_ba");
    expect(audienceFromTerm("mẹ")).toBe("cha_me");
    expect(audienceFromTerm("chú")).toBe("co_di_chu_bac");
    expect(audienceFromTerm("em gái")).toBe("anh_chi_em");
    expect(audienceFromTerm("cháu trai")).toBe("nho_tuoi");
    expect(audienceFromTerm("họ hàng xa")).toBeNull();
    expect(audienceFromTerm("—")).toBeNull();
  });
  it("mỗi nhóm người nhận có ít nhất 3 lời chúc và ít nhất 2 giọng", () => {
    const aud = new Set(GREETINGS.map((g) => g.audience));
    expect(aud.size).toBe(10);
    for (const a of aud) {
      const list = greetingsFor(a);
      expect(list.length).toBeGreaterThanOrEqual(3);
      expect(new Set(list.map((g) => g.tone)).size).toBeGreaterThanOrEqual(2);
    }
  });
  it("viết hoa chữ đầu câu sau khi điền", () => {
    expect(
      fillGreeting("{xung_ho} thương ông bà. {xung_ho} về sớm.", {
        xungHo: "cháu",
      }),
    ).toBe("Cháu thương ông bà. Cháu về sớm.");
  });
});
