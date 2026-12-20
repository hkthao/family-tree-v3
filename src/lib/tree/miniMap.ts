/**
 * Phép tính cho bản đồ thu nhỏ của cây (2D và 3D): co toàn bộ các điểm vào khung nhỏ và đổi qua lại toạ độ.
 * "Thế giới" là hệ toạ độ của cây, trục y hướng xuống.
 */

export type MiniPoint = { x: number; y: number };
/** Đường gấp khúc nối hai người. */
export type MiniLink = MiniPoint[];
export type MiniRect = { x: number; y: number; w: number; h: number };

export type MiniScene = {
  nodes: MiniPoint[];
  links: MiniLink[];
  /** Vùng đang nhìn thấy trên màn hình, tính theo toạ độ thế giới. */
  view: MiniRect;
};

export type MiniFit = { scale: number; dx: number; dy: number };

/**
 * Co khung chứa mọi điểm vào `width` × `height`. Vị trí khung đang nhìn không được tính (để bản đồ đứng yên khi kéo), nhưng
 * KÍCH THƯỚC của nó là mức tối thiểu: cây nhỏ hơn màn hình thì khung đỏ vẫn nằm gọn trong bản đồ.
 */
export function fitMiniMap(
  nodes: MiniPoint[],
  width: number,
  height: number,
  pad = 8,
  min: { w: number; h: number } = { w: 1, h: 1 },
): MiniFit {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of nodes) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  if (!nodes.length) return { scale: 1, dx: width / 2, dy: height / 2 };
  const scale = Math.min(
    (width - pad * 2) / Math.max(maxX - minX, min.w, 1),
    (height - pad * 2) / Math.max(maxY - minY, min.h, 1),
  );
  return {
    scale,
    dx: width / 2 - ((minX + maxX) / 2) * scale,
    dy: height / 2 - ((minY + maxY) / 2) * scale,
  };
}

export const toMini = (p: MiniPoint, f: MiniFit): MiniPoint => ({
  x: p.x * f.scale + f.dx,
  y: p.y * f.scale + f.dy,
});

export const toWorld = (p: MiniPoint, f: MiniFit): MiniPoint => ({
  x: (p.x - f.dx) / f.scale,
  y: (p.y - f.dy) / f.scale,
});

/** Thời gian (ms) để đi được khoảng 2/3 quãng đường: càng lớn cây lướt càng chậm. */
export const GLIDE_MS = 260;
/** Khi đang cầm khung đỏ mà kéo: bám sát tay hơn hẳn, chỉ làm mượt cho đỡ giật. */
export const DRAG_GLIDE_MS = 70;

/** Cạnh nhỏ nhất (px) của khung đỏ: cây rất lớn thì khung thật bé tới mức không cầm được. */
const MIN_HANDLE = 18;

/** Khung đang xem vẽ trên bản đồ (px), đã nới cho đủ to. */
export function miniViewRect(view: MiniRect, f: MiniFit): MiniRect {
  const w = Math.max(view.w * f.scale, MIN_HANDLE);
  const h = Math.max(view.h * f.scale, MIN_HANDLE);
  const c = toMini({ x: view.x + view.w / 2, y: view.y + view.h / 2 }, f);
  return { x: c.x - w / 2, y: c.y - h / 2, w, h };
}

/** Một nhịp lướt từ `from` về `to` sau `dt` ms: nhanh lúc đầu, chậm dần khi tới nơi. */
export function glideStep(
  from: MiniPoint,
  to: MiniPoint,
  dt: number,
  ms = GLIDE_MS,
): MiniPoint {
  const k = 1 - Math.exp(-dt / ms);
  return { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k };
}

/** Khung nhìn đặt tại `center` không thấy ai thì trả về người gần nhất để đưa vào giữa; thấy rồi thì giữ nguyên (null). */
export function nearestIfEmpty(
  nodes: MiniPoint[],
  center: MiniPoint,
  view: { w: number; h: number },
): MiniPoint | null {
  let best: MiniPoint | null = null;
  let bestDistance = Infinity;
  for (const p of nodes) {
    const dx = p.x - center.x;
    const dy = p.y - center.y;
    if (Math.abs(dx) <= view.w / 2 && Math.abs(dy) <= view.h / 2) return null;
    const distance = Math.hypot(dx, dy);
    if (distance < bestDistance) [best, bestDistance] = [p, distance];
  }
  return best;
}
