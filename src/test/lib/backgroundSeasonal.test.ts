import { describe, expect, it } from "vitest";

import { effectiveBackgroundId, SEASON_BACKGROUND } from "@/lib/background";

describe("hình nền theo dịp", () => {
  it("hình người dùng chọn luôn thắng", () => {
    expect(effectiveBackgroundId({ id: "truc", seasonal: true }, true)).toBe("truc");
  });
  it("bật tự động + đang mùa + chưa chọn → hình Tết; hết mùa hoặc tắt → không hình", () => {
    expect(effectiveBackgroundId({ id: null, seasonal: true }, true)).toBe(SEASON_BACKGROUND);
    expect(effectiveBackgroundId({ id: null, seasonal: true }, false)).toBeNull();
    expect(effectiveBackgroundId({ id: null, seasonal: false }, true)).toBeNull();
  });
});
