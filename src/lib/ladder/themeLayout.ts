/**
 * Toạ độ bậc thang riêng cho từng hình nền chủ đề, dùng khi hình nền do AI vẽ sẵn cả bậc thang (số bậc, khoảng cách bậc
 * mỗi ảnh một khác nên không dùng chung bảng đo của phông gốc được).
 *
 * `points[i]` = tâm bậc thứ i (i = 0 là bậc đầu, chỗ tổ tiên xa nhất; tối đa LADDER_SIZE = 18 bậc), đo bằng px trên
 * ảnh gốc theo kích thước khai ở `size`. Thiếu bậc ở cuối thì ngoại suy theo hai bậc cuối. Chủ đề nào không có mục ở
 * đây thì dùng cách tính của phông gốc.
 */
export type StepPoints = {
  size: readonly [number, number];
  points: readonly (readonly [number, number])[];
  /** Chiều cao người lớn, % khung (mặc định theo phông gốc). */
  adultH?: number;
};

export const THEME_STEP_POINTS: Record<
  string,
  Partial<Record<"doc" | "ngang", StepPoints>>
> = {
  hue: {
    doc: {
      size: [1500, 2000],
      adultH: 0.1,
      points: [
        [76, 556],
        [157, 635],
        [235, 715],
        [314, 794],
        [392, 872],
        [473, 953],
        [552, 1032],
        [630, 1110],
        [711, 1191],
        [789, 1269],
        [868, 1348],
        [946, 1428],
        [1027, 1507],
        [1105, 1585],
        [1184, 1666],
        [1265, 1745],
        [1343, 1823],
        [1422, 1904],
      ],
    },
    ngang: {
      size: [2000, 1125],
      adultH: 0.15,
      points: [
        [53, 299],
        [163, 343],
        [273, 390],
        [384, 437],
        [494, 481],
        [604, 527],
        [714, 571],
        [825, 618],
        [935, 664],
        [1045, 709],
        [1156, 755],
        [1266, 799],
        [1376, 846],
        [1487, 892],
        [1597, 937],
        [1707, 983],
        [1817, 1027],
        [1928, 1074],
      ],
    },
  },
};

/** Toạ độ (px) của bậc `slot` trên ảnh có bảng riêng; nội suy/ngoại suy tuyến tính theo các bậc đã đo. */
export function customStepPx(
  pts: StepPoints,
  slot: number,
): [number, number] | null {
  const p = pts.points;
  if (p.length < 2) return null;
  if (slot <= 0) return [p[0][0], p[0][1]];
  if (slot <= p.length - 1) {
    const i = Math.floor(slot);
    const f = slot - i;
    const a = p[i];
    const b = p[Math.min(i + 1, p.length - 1)];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  }
  const a = p[p.length - 2];
  const b = p[p.length - 1];
  const k = slot - (p.length - 1);
  return [b[0] + (b[0] - a[0]) * k, b[1] + (b[1] - a[1]) * k];
}

const LOCAL_KEY = "family-tree:bac-thang:diem";

type Kind = "doc" | "ngang";

/** Bảng toạ độ đã chỉnh thử trên máy này (trang quản trị "Điểm đặt người"); ưu tiên hơn bảng trong mã nguồn. */
export function readLocalStepPoints(
  theme: string,
  kind: Kind,
): StepPoints | undefined {
  try {
    const all = JSON.parse(localStorage.getItem(LOCAL_KEY) || "{}");
    const v = all[`${theme}-${kind}`];
    return v && Array.isArray(v.points) && Array.isArray(v.size)
      ? v
      : undefined;
  } catch {
    return undefined;
  }
}

export function saveLocalStepPoints(
  theme: string,
  kind: Kind,
  v: StepPoints | null,
) {
  try {
    const all = JSON.parse(localStorage.getItem(LOCAL_KEY) || "{}");
    if (v) all[`${theme}-${kind}`] = v;
    else delete all[`${theme}-${kind}`];
    localStorage.setItem(LOCAL_KEY, JSON.stringify(all));
  } catch {
    /* bỏ qua */
  }
}

export function stepPointsFor(
  theme: string,
  kind: Kind,
): StepPoints | undefined {
  return readLocalStepPoints(theme, kind) ?? THEME_STEP_POINTS[theme]?.[kind];
}
