import { describe, expect, it } from "vitest";

import { customStepPx, type StepPoints } from "@/lib/ladder/themeLayout";

const pts: StepPoints = {
  size: [1000, 1000],
  points: [
    [0, 0],
    [100, 50],
    [200, 120],
  ],
};

describe("customStepPx — toạ độ bậc theo bảng đánh dấu tay", () => {
  it("trả đúng điểm đã đánh dấu", () => {
    expect(customStepPx(pts, 0)).toEqual([0, 0]);
    expect(customStepPx(pts, 1)).toEqual([100, 50]);
    expect(customStepPx(pts, 2)).toEqual([200, 120]);
  });

  it("nội suy giữa hai bậc", () => {
    expect(customStepPx(pts, 0.5)).toEqual([50, 25]);
  });

  it("thiếu bậc ở cuối thì kéo dài theo hai bậc cuối", () => {
    expect(customStepPx(pts, 4)).toEqual([400, 260]);
  });

  it("chưa đủ hai điểm thì không dùng bảng riêng", () => {
    expect(customStepPx({ size: [1, 1], points: [[1, 1]] }, 0)).toBeNull();
  });
});
