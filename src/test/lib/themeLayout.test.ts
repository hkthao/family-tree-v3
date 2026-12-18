import { describe, expect, it } from "vitest";

import {
  customStepPx,
  parsePastedCoords,
  parseStepPoints,
  stepPointsFor,
  stepPointsSettingKey,
  type StepPoints,
} from "@/lib/ladder/themeLayout";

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

describe("parseStepPoints — dữ liệu từ máy chủ", () => {
  const ok = {
    size: [1500, 2000],
    adultH: 0.1,
    points: [
      [10, 20],
      [30, 60],
    ],
  };

  it("nhận JSON hợp lệ (chuỗi hoặc đối tượng)", () => {
    expect(parseStepPoints(JSON.stringify(ok))?.points).toHaveLength(2);
    expect(parseStepPoints(ok)?.adultH).toBe(0.1);
  });

  it("bỏ dữ liệu hỏng hoặc điểm nằm ngoài ảnh", () => {
    expect(parseStepPoints("{hỏng")).toBeUndefined();
    expect(parseStepPoints(null)).toBeUndefined();
    expect(parseStepPoints({ ...ok, points: [[1, 1]] })).toBeUndefined();
    expect(
      parseStepPoints({
        ...ok,
        points: [
          [1, 1],
          [9999, 5],
        ],
      }),
    ).toBeUndefined();
    expect(parseStepPoints({ ...ok, size: [0, 100] })).toBeUndefined();
    expect(
      parseStepPoints({
        ...ok,
        points: Array.from({ length: 19 }, () => [1, 1]),
      }),
    ).toBeUndefined();
  });

  it("cỡ người ngoài khoảng hợp lý thì bỏ, giữ phần còn lại", () => {
    const p = parseStepPoints({ ...ok, adultH: 5 });
    expect(p?.adultH).toBeUndefined();
    expect(p?.points).toHaveLength(2);
  });

  it("khoá lưu theo từng hình nền", () => {
    expect(stepPointsSettingKey("hue", "doc")).toBe("bac_thang.diem.hue-doc");
  });

  it("bản máy chủ thắng bảng trong mã", () => {
    const server = { "hue-doc": parseStepPoints(ok)! };
    expect(stepPointsFor("hue", "doc", server)?.size).toEqual([1500, 2000]);
    expect(stepPointsFor("hue", "doc", server)?.points[0]).toEqual([10, 20]);
  });
});

describe("toạ độ không phụ thuộc kích thước màn hình", () => {
  it("quy ra % khung giống nhau ở mọi độ phân giải", () => {
    const sz: StepPoints = {
      size: [2000, 1125],
      points: [
        [500, 300],
        [900, 700],
      ],
    };
    const pct = (w: number) => {
      const h = (w * sz.size[1]) / sz.size[0];
      const [x, y] = customStepPx(sz, 0)!;
      // vị trí tính trên khung thật (px) rồi chia lại cho khung
      return [((x / sz.size[0]) * w) / w, ((y / sz.size[1]) * h) / h];
    };
    for (const w of [390, 1280, 1512, 2560, 3840]) {
      expect(pct(w)[0]).toBeCloseTo(0.25, 9);
      expect(pct(w)[1]).toBeCloseTo(300 / 1125, 9);
    }
  });
});

describe("parsePastedCoords — dán toạ độ để xem trước", () => {
  const v = {
    size: [1500, 2000],
    adultH: 0.1,
    points: [
      [10, 20],
      [30, 60],
    ],
  };
  const json = JSON.stringify(v);

  it("nhận dòng do nút Sao chép tạo, tự biết chủ đề và khổ", () => {
    const r = parsePastedCoords(`"muagat": { doc: ${json} }`);
    expect(r?.theme).toBe("muagat");
    expect(r?.kind).toBe("doc");
    expect(r?.value.points).toHaveLength(2);
  });

  it("nhận JSON trơn, không có chủ đề", () => {
    const r = parsePastedCoords(json);
    expect(r?.theme).toBeUndefined();
    expect(r?.value.adultH).toBe(0.1);
  });

  it("nhận mảng điểm, lấy size của khổ đang chọn", () => {
    const r = parsePastedCoords("[[1,2],[3,4]]", [1500, 2000]);
    expect(r?.value.size).toEqual([1500, 2000]);
  });

  it("từ chối nội dung hỏng", () => {
    expect(parsePastedCoords("xin chào")).toBeUndefined();
    expect(parsePastedCoords("")).toBeUndefined();
    expect(
      parsePastedCoords(`{"size":[1,1],"points":[[0,0]]}`),
    ).toBeUndefined();
  });
});
