import { describe, expect, it } from "vitest";

import {
  fitMiniMap,
  glideStep,
  miniViewRect,
  nearestIfEmpty,
  toMini,
  toWorld,
} from "@/lib/tree/miniMap";

describe("bản đồ thu nhỏ của cây", () => {
  const nodes = [
    { x: -1000, y: 0 },
    { x: 1000, y: 500 },
  ];

  it("co toàn bộ cây vào khung, giữ tỉ lệ và căn giữa", () => {
    const fit = fitMiniMap(nodes, 220, 120, 10);
    expect(fit.scale).toBeCloseTo(0.1);
    expect(toMini(nodes[0], fit)).toEqual({ x: 10, y: 35 });
    expect(toMini(nodes[1], fit)).toEqual({ x: 210, y: 85 });
  });

  it("đổi ngược từ bản đồ về toạ độ cây", () => {
    const fit = fitMiniMap(nodes, 220, 120);
    const p = { x: 123, y: -45 };
    const back = toWorld(toMini(p, fit), fit);
    expect(back.x).toBeCloseTo(p.x);
    expect(back.y).toBeCloseTo(p.y);
  });

  it("cây nhỏ hơn màn hình thì co theo khung đang nhìn", () => {
    const fit = fitMiniMap([{ x: 0, y: 0 }], 220, 120, 10, { w: 1000, h: 400 });
    expect(fit.scale).toBeCloseTo(0.2);
    expect(toMini({ x: 0, y: 0 }, fit)).toEqual({ x: 110, y: 60 });
  });

  it("cây rỗng hoặc một người không chia cho 0", () => {
    expect(fitMiniMap([], 200, 100).scale).toBe(1);
    expect(Number.isFinite(fitMiniMap([{ x: 3, y: 3 }], 200, 100).scale)).toBe(
      true,
    );
  });
});

describe("lướt tới chỗ bấm trên bản đồ", () => {
  const from = { x: 0, y: 0 };
  const to = { x: 100, y: -50 };

  it("mỗi nhịp đi một phần đường, không nhảy thẳng", () => {
    const next = glideStep(from, to, 16);
    expect(next.x).toBeGreaterThan(0);
    expect(next.x).toBeLessThan(10);
    expect(next.y).toBeCloseTo(-next.x / 2);
  });

  it("sau đủ lâu thì tới nơi", () => {
    expect(glideStep(from, to, 5000).x).toBeCloseTo(100);
  });
});

describe("khung đang xem trên bản đồ", () => {
  const fit = { scale: 0.01, dx: 0, dy: 0 };

  it("quá nhỏ thì nới cho đủ cầm, giữ nguyên tâm", () => {
    const r = miniViewRect({ x: 4950, y: 1975, w: 100, h: 50 }, fit);
    expect(r).toEqual({ x: 41, y: 11, w: 18, h: 18 });
  });

  it("đủ to thì giữ đúng cỡ thật", () => {
    const r = miniViewRect({ x: 0, y: 0, w: 5000, h: 3000 }, fit);
    expect(r).toEqual({ x: 0, y: 0, w: 50, h: 30 });
  });
});

describe("buông tay ở chỗ trống", () => {
  const nodes = [
    { x: 0, y: 0 },
    { x: 1000, y: 0 },
  ];
  const view = { w: 200, h: 100 };

  it("đang thấy người thì giữ nguyên", () => {
    expect(nearestIfEmpty(nodes, { x: 60, y: 10 }, view)).toBeNull();
  });

  it("không thấy ai thì chọn người gần nhất", () => {
    expect(nearestIfEmpty(nodes, { x: 700, y: 0 }, view)).toEqual(nodes[1]);
  });
});
