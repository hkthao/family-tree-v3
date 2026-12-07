import { describe, expect, it } from "vitest";

import { AVATAR_SIZE, clampOffset, cropSourceRect, minCropScale, minCropZoom } from "@/lib/cropImage";

describe("cropImage", () => {
  it("avatar chuẩn 512×512", () => {
    expect(AVATAR_SIZE).toBe(512);
  });
  it("scale nhỏ nhất phủ kín khung theo cạnh ngắn", () => {
    expect(minCropScale(1000, 500, 250)).toBe(0.5);
  });
  it("kẹp offset để ảnh không hở viền", () => {
    const v = clampOffset({ box: 100, scale: 1, offsetX: 50, offsetY: -999 }, 300, 200);
    expect(v.offsetX).toBe(0);
    expect(v.offsetY).toBe(-100);
  });
  it("thu nhỏ tối thiểu để thấy trọn ảnh chữ nhật, ảnh nhỏ hơn khung thì căn giữa", () => {
    expect(minCropZoom(1000, 500)).toBe(0.5);
    const v = clampOffset({ box: 100, scale: 0.1, offsetX: 7, offsetY: 7 }, 1000, 500);
    expect(v.offsetX).toBe(0);
    expect(v.offsetY).toBe(25);
  });
  it("vùng nguồn đúng khi phóng to gấp đôi", () => {
    const r = cropSourceRect({ box: 100, scale: 2, offsetX: -40, offsetY: -20 }, 200, 200);
    expect(r).toEqual({ sx: 20, sy: 10, size: 50 });
  });
});
