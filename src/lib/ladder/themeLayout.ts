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
        [73, 619],
        [134, 670],
        [193, 725],
        [245, 775],
        [304, 819],
        [366, 870],
        [425, 926],
        [491, 982],
        [555, 1035],
        [617, 1093],
        [683, 1151],
        [748, 1204],
        [812, 1266],
        [867, 1323],
        [929, 1373],
        [987, 1432],
        [1046, 1495],
        [1107, 1559],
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
  muagat: {
    doc: {
      size: [1500, 2000],
      adultH: 0.13,
      points: [
        [81, 565],
        [133, 620],
        [192, 674],
        [251, 733],
        [310, 789],
        [372, 844],
        [439, 903],
        [504, 964],
        [566, 1022],
        [630, 1078],
        [697, 1135],
        [757, 1192],
        [821, 1254],
        [885, 1315],
        [950, 1378],
        [1017, 1441],
        [1083, 1508],
        [1146, 1574],
      ],
    },
    ngang: {
      size: [2000, 1125],
      adultH: 0.2,
      points: [
        [114, 311],
        [202, 341],
        [282, 385],
        [363, 415],
        [450, 450],
        [528, 487],
        [611, 526],
        [685, 557],
        [772, 594],
        [857, 631],
        [942, 668],
        [1027, 705],
        [1119, 740],
        [1204, 770],
        [1289, 807],
        [1376, 836],
        [1463, 875],
        [1552, 910],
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

export type LadderKind = "doc" | "ngang";

export const LADDER_BACKGROUND_SIZE = {
  doc: [1500, 2000],
  ngang: [2000, 1125],
} as const;

/** Bảng toạ độ đã chỉnh thử trên máy này (trang quản trị "Điểm đặt người"); ưu tiên hơn bảng trong mã nguồn. */
export function readLocalStepPoints(
  theme: string,
  kind: LadderKind,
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
  kind: LadderKind,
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

/** Bảng toạ độ lấy từ máy chủ, theo khoá "<chủ đề>-<doc|ngang>". */
export type ServerStepPoints = Record<string, StepPoints>;

export const MAX_LADDER_POINTS = 18;
/** Khoá lưu ở bảng cấu hình nền tảng: một dòng cho mỗi hình nền (hai người chỉnh hai hình khác nhau không đè nhau). */
export const stepPointsSettingKey = (theme: string, kind: LadderKind) =>
  `bac_thang.diem.${theme}-${kind}`;
export const STEP_POINTS_KEY_PREFIX = "bac_thang.diem.";

/**
 * Đọc và kiểm tra JSON toạ độ. Toạ độ đo bằng px trên ảnh gốc (`size`) và khi vẽ luôn quy về % khung, nên đúng trên mọi
 * kích thước màn hình (laptop 14 inch, 2K, 4K, điện thoại). Dữ liệu hỏng, thiếu hay nằm ngoài ảnh thì bỏ, dùng bản mặc định.
 */
export function parseStepPoints(raw: unknown): StepPoints | undefined {
  try {
    const v = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!v || typeof v !== "object") return undefined;
    const { size, points, adultH } = v as StepPoints;
    if (
      !Array.isArray(size) ||
      size.length !== 2 ||
      !size.every((n) => Number.isFinite(n) && n > 0)
    )
      return undefined;
    if (
      !Array.isArray(points) ||
      points.length < 2 ||
      points.length > MAX_LADDER_POINTS
    )
      return undefined;
    for (const q of points) {
      if (
        !Array.isArray(q) ||
        q.length !== 2 ||
        !Number.isFinite(q[0]) ||
        !Number.isFinite(q[1]) ||
        q[0] < 0 ||
        q[1] < 0 ||
        q[0] > size[0] ||
        q[1] > size[1]
      )
        return undefined;
    }
    const ah =
      typeof adultH === "number" && adultH >= 0.03 && adultH <= 0.4
        ? adultH
        : undefined;
    return {
      size: [size[0], size[1]],
      points: points.map((q) => [q[0], q[1]] as const),
      ...(ah !== undefined ? { adultH: ah } : {}),
    };
  } catch {
    return undefined;
  }
}

/** Ưu tiên: bản thử trên máy này > bản trên máy chủ > bảng trong mã nguồn. */
export function stepPointsFor(
  theme: string,
  kind: LadderKind,
  server?: ServerStepPoints,
): StepPoints | undefined {
  return (
    readLocalStepPoints(theme, kind) ??
    server?.[`${theme}-${kind}`] ??
    THEME_STEP_POINTS[theme]?.[kind]
  );
}

export type PastedCoords = {
  value: StepPoints;
  theme?: string;
  kind?: "doc" | "ngang";
};

/**
 * Đọc toạ độ người dùng dán vào: chấp nhận JSON `{"size":…,"points":…}`, dòng do nút "Sao chép" tạo
 * (`"hue": { doc: {"size":…} }`, tự nhận chủ đề và khổ), hoặc chỉ mảng điểm `[[x,y],…]` (khi đó lấy size của khổ hiện tại).
 */
export function parsePastedCoords(
  text: string,
  fallbackSize?: readonly [number, number],
): PastedCoords | undefined {
  const src = text.trim();
  if (!src) return undefined;
  const direct = (() => {
    try {
      return JSON.parse(src);
    } catch {
      return undefined;
    }
  })();
  if (Array.isArray(direct) && fallbackSize) {
    const value = parseStepPoints({ size: fallbackSize, points: direct });
    return value ? { value } : undefined;
  }
  let obj: string | undefined;
  const k = src.search(/"?size"?\s*:/);
  if (k >= 0) {
    const start = src.lastIndexOf("{", k);
    if (start >= 0) {
      let depth = 0;
      let inStr = false;
      for (let i = start; i < src.length; i++) {
        const c = src[i];
        if (c === '"' && src[i - 1] !== "\\") inStr = !inStr;
        if (inStr) continue;
        if (c === "{") depth++;
        else if (c === "}" && --depth === 0) {
          obj = src.slice(start, i + 1);
          break;
        }
      }
      if (!obj) return undefined;
      const head = src.slice(0, start);
      const value = parseStepPoints(obj);
      if (!value) return undefined;
      const kind = /(?:^|[\s{,])"?(doc|ngang)"?\s*:\s*$/.exec(head)?.[1] as
        "doc" | "ngang" | undefined;
      const theme = /"([a-z0-9-]+)"\s*:\s*\{[^{}]*$/.exec(head)?.[1];
      return { value, kind, theme };
    }
  }
  return undefined;
}

// Giữ số chấm của bản nháp (0–1 chấm); trang người dùng vẫn cần tối thiểu 2.
export function readLadderDraftPoints(raw: unknown): StepPoints | null {
  const valid = parseStepPoints(raw);
  if (valid) return valid;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const points = "points" in raw ? raw.points : undefined;
  if (!Array.isArray(points) || points.length > 1) return null;
  const first = points.length ? points[0] : [0, 0];
  const checked = parseStepPoints({ ...raw, points: [first, first] });
  return checked ? { ...checked, points: checked.points.slice(0, points.length) } : null;
}
