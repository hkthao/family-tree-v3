/**
 * Biểu đồ quạt vẽ bằng canvas: phần thuần (không DOM) gồm khung nhìn (phóng to / kéo), tìm ô theo toạ độ, cách bố trí chữ
 * trong ô; và hàm vẽ lên một CanvasRenderingContext2D. Dùng chung hình học với bản PDF (fanModel).
 *
 * Toạ độ "hình" có gốc ở TÂM quạt, 1 đơn vị = 1 đơn vị hình học của fanModel; màn hình = hình × k + (x, y).
 */
import {
  fanSide,
  polar,
  type FanGeometry,
  type FanSlot,
} from "@/lib/tree/fanModel";

export interface FanView {
  k: number;
  x: number;
  y: number;
}

/** Vừa khung: quạt nằm gọn giữa khung w × h. */
export function fitView(w: number, h: number, gens: number): FanView {
  const k = Math.max(0.01, Math.min(w, h) / fanSide(gens));
  return { k, x: w / 2, y: h / 2 };
}

/** Phóng to / thu nhỏ quanh điểm (px, py) trên màn hình — điểm đó đứng yên. Kẹp k trong [minK, maxK]. */
export function zoomAt(
  v: FanView,
  factor: number,
  px: number,
  py: number,
  minK: number,
  maxK: number,
): FanView {
  const k = Math.min(maxK, Math.max(minK, v.k * factor));
  const r = k / v.k;
  return { k, x: px - (px - v.x) * r, y: py - (py - v.y) * r };
}

export const screenToChart = (v: FanView, sx: number, sy: number) => ({
  x: (sx - v.x) / v.k,
  y: (sy - v.y) / v.k,
});

/** Ô chứa điểm (x, y) của toạ độ hình (gốc ở tâm); null nếu ngoài quạt. */
export function makeHitTest(slots: FanSlot[], geo: FanGeometry) {
  const byGen = new Map<number, FanSlot[]>();
  for (const s of slots) {
    const arr = byGen.get(s.gen) ?? [];
    arr.push(s);
    byGen.set(s.gen, arr);
  }
  return (x: number, y: number): FanSlot | null => {
    const r = Math.hypot(x, y);
    if (r > geo.radius) return null;
    let deg = (Math.atan2(y, x) * 180) / Math.PI + 90; // 0° = đỉnh, theo chiều kim đồng hồ
    deg = ((deg % 360) + 360) % 360;
    for (const [gen, list] of byGen) {
      if (r < geo.inner(gen) || r > geo.outer(gen)) continue;
      if (gen === 0) return list[0] ?? null;
      for (const s of list) if (deg >= s.a0 && deg < s.a1) return s;
    }
    return null;
  };
}

export type CellKind = "center" | "tangent" | "radial" | "none";
export interface CellLayout {
  kind: CellKind;
  /** Cỡ chữ tên (đơn vị hình). */
  fs: number;
  /** Có chỗ cho dòng năm sinh – mất không. */
  two: boolean;
}

export const FS_BASE = 11;
const MIN_SCREEN_FS = 4.5;

/**
 * Chữ trong một ô: người gốc ở giữa; ô rộng (cung dài hơn bề dày vòng) chữ chạy theo cung; ô hẹp chữ xoay dọc bán kính,
 * nhỏ dần theo bề ngang ô; chữ nhỏ hơn ~4,5px trên màn hình thì bỏ (phóng to lên sẽ hiện).
 */
export function cellLayout(
  slot: Pick<FanSlot, "gen" | "a0" | "a1">,
  r0: number,
  r1: number,
  k: number,
  hasYears: boolean,
): CellLayout {
  if (slot.gen === 0) return { kind: "center", fs: 13, two: hasYears };
  const rm = (r0 + r1) / 2;
  const arcLen = ((slot.a1 - slot.a0) * Math.PI * rm) / 180;
  const ringLen = r1 - r0;
  if (arcLen >= ringLen * 1.6) {
    if (FS_BASE * k < MIN_SCREEN_FS)
      return { kind: "none", fs: FS_BASE, two: false };
    return {
      kind: "tangent",
      fs: FS_BASE,
      two: hasYears && ringLen >= FS_BASE * 2.6,
    };
  }
  const fs = Math.min(FS_BASE, arcLen / 1.15);
  if (fs * k < MIN_SCREEN_FS) return { kind: "none", fs, two: false };
  return { kind: "radial", fs, two: hasYears && arcLen >= FS_BASE * 2.6 };
}

export interface FanDrawPerson {
  name: string;
  gender: string;
  /** "1915–1975" (đã rút gọn), rỗng nếu không rõ năm. */
  years: string;
}

export interface FanPalette {
  root: string;
  rootInk: string;
  male: string;
  female: string;
  other: string;
  ink: string;
  border: string;
  dashed: string;
  /** Màu người xem đã chọn ở Tuỳ chọn cây (con trai / con gái) + màu chữ đi kèm. */
  custom?: {
    M?: { fill: string; ink: string };
    F?: { fill: string; ink: string };
  };
}

const RAD = Math.PI / 180;

/** Rút tên cho vừa bề ngang `maxW` (đo bằng ctx): cả tên → hai từ cuối → từ cuối → cắt + "…". */
export function fitToWidth(
  ctx: CanvasRenderingContext2D,
  name: string,
  maxW: number,
): string {
  if (ctx.measureText(name).width <= maxW) return name;
  const words = name.trim().split(/\s+/);
  const two = words.slice(-2).join(" ");
  if (ctx.measureText(two).width <= maxW) return two;
  let last = words[words.length - 1];
  if (ctx.measureText(last).width <= maxW) return last;
  while (last.length > 1 && ctx.measureText(`${last}…`).width > maxW)
    last = last.slice(0, -1);
  return `${last}…`;
}

/** Ngắt tên thành tối đa `maxLines` dòng vừa bề ngang `maxW`. */
function wrapToWidth(
  ctx: CanvasRenderingContext2D,
  name: string,
  maxW: number,
  maxLines: number,
): string[] {
  const words = name.trim().split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(next).width <= maxW || !cur) cur = next;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    return [
      ...lines.slice(0, maxLines - 1),
      fitToWidth(ctx, lines.slice(maxLines - 1).join(" "), maxW),
    ];
  }
  return lines.map((l) => fitToWidth(ctx, l, maxW));
}

function arcPath(
  ctx: CanvasRenderingContext2D,
  r0: number,
  r1: number,
  a0: number,
  a1: number,
) {
  ctx.beginPath();
  const full = a1 - a0 >= 359.99;
  if (r0 <= 0) {
    if (full) ctx.arc(0, 0, r1, 0, Math.PI * 2);
    else {
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r1, (a0 - 90) * RAD, (a1 - 90) * RAD);
      ctx.closePath();
    }
    return;
  }
  ctx.arc(0, 0, r1, (a0 - 90) * RAD, (a1 - 90) * RAD);
  ctx.arc(0, 0, r0, (a1 - 90) * RAD, (a0 - 90) * RAD, true);
  ctx.closePath();
}

/** Một dòng chữ uốn theo cung bán kính `r`, căn giữa ở góc `mid`; `flipped` = nửa dưới (đi ngược chiều kim đồng hồ). */
function curvedLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  r: number,
  mid: number,
  flipped: boolean,
) {
  const widths = [...text].map((c) => ctx.measureText(c).width);
  const total = widths.reduce((a, b) => a + b, 0);
  const span = (total / r) * (180 / Math.PI);
  let cum = 0;
  [...text].forEach((c, i) => {
    const w = widths[i];
    const off = ((cum + w / 2) / r) * (180 / Math.PI);
    cum += w;
    if (c === " ") return;
    const theta = flipped ? mid + span / 2 - off : mid - span / 2 + off;
    const [x, y] = polar(r, theta);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((flipped ? theta + 180 : theta) * RAD);
    ctx.fillText(c, 0, 0);
    ctx.restore();
  });
}

export interface DrawOptions {
  slots: FanSlot[];
  geo: FanGeometry;
  people: Map<string, FanDrawPerson>;
  view: FanView;
  width: number;
  height: number;
  dpr: number;
  palette: FanPalette;
  fontFamily: string;
  hoverId?: string | null;
}

export function drawFan(ctx: CanvasRenderingContext2D, o: DrawOptions): void {
  const { view, width, height, geo, palette } = o;
  ctx.setTransform(o.dpr, 0, 0, o.dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.translate(view.x, view.y);
  ctx.scale(view.k, view.k);
  const x0 = -view.x / view.k;
  const y0 = -view.y / view.k;
  const x1 = (width - view.x) / view.k;
  const y1 = (height - view.y) / view.k;
  ctx.lineJoin = "round";
  ctx.textAlign = "center";

  for (const s of o.slots) {
    const r0 = geo.inner(s.gen);
    const r1 = geo.outer(s.gen);
    const mid = (s.a0 + s.a1) / 2;
    const rm = (r0 + r1) / 2;
    const arcLen = ((s.a1 - s.a0) * Math.PI * rm) / 180;
    // Bỏ ô ngoài khung nhìn (giới hạn rộng: bằng cạnh dài nhất của ô).
    const [cx, cy] = s.gen === 0 ? [0, 0] : polar(rm, mid);
    const ext = Math.max(r1 - r0, arcLen) / 2 + (r1 - r0);
    if (cx + ext < x0 || cx - ext > x1 || cy + ext < y0 || cy - ext > y1)
      continue;

    const p = s.personId ? o.people.get(s.personId) : undefined;
    arcPath(ctx, r0, r1, s.a0, s.a1);
    if (!p) {
      ctx.setLineDash([4 / view.k, 4 / view.k]);
      ctx.lineWidth = 1 / view.k;
      ctx.strokeStyle = palette.dashed;
      ctx.stroke();
      ctx.setLineDash([]);
      continue;
    }
    const isRoot = s.gen === 0;
    const custom = isRoot
      ? undefined
      : p.gender === "F"
        ? palette.custom?.F
        : p.gender === "M"
          ? palette.custom?.M
          : undefined;
    ctx.fillStyle = isRoot
      ? palette.root
      : (custom?.fill ??
        (p.gender === "F"
          ? palette.female
          : p.gender === "M"
            ? palette.male
            : palette.other));
    ctx.fill();
    if (s.personId === o.hoverId && !isRoot) {
      ctx.fillStyle = "rgba(255,255,255,0.28)";
      ctx.fill();
    }
    ctx.lineWidth = Math.min(1.5, 1.2 / view.k);
    ctx.strokeStyle = palette.border;
    ctx.stroke();

    const lay = cellLayout(s, r0, r1, view.k, !!p.years);
    if (lay.kind === "none") continue;
    const ink = isRoot ? palette.rootInk : (custom?.ink ?? palette.ink);
    ctx.fillStyle = ink;
    const fam = o.fontFamily;
    const font = (px: number, w = 400) => `${w} ${px}px ${fam}`;
    const flipped = mid > 90 && mid < 270;

    if (lay.kind === "center") {
      ctx.font = font(13, 600);
      const lines = wrapToWidth(ctx, p.name, 92, 3);
      const all = [...lines, ...(p.years ? [p.years] : [])];
      all.forEach((line, i) => {
        const last = !!p.years && i === all.length - 1;
        ctx.font = last ? font(11) : font(13, 600);
        ctx.fillText(line, 0, (i - (all.length - 1) / 2) * 15.6 + 4.5);
      });
    } else if (lay.kind === "tangent") {
      ctx.font = font(lay.fs);
      const gap = 0.65 * lay.fs;
      const base = (rc: number, fs: number) =>
        flipped ? rc + 0.35 * fs : rc - 0.35 * fs;
      const nameRc = lay.two ? (flipped ? rm - gap : rm + gap) : rm;
      const yearRc = flipped ? rm + gap : rm - gap;
      curvedLine(
        ctx,
        fitToWidth(ctx, p.name, arcLen - 12),
        base(nameRc, lay.fs),
        mid,
        flipped,
      );
      if (lay.two) {
        ctx.font = font(lay.fs - 2);
        curvedLine(ctx, p.years, base(yearRc, lay.fs - 2), mid, flipped);
      }
    } else {
      const [tx, ty] = polar(rm, mid);
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate((mid > 180 ? mid + 90 : mid - 90) * RAD);
      ctx.font = font(lay.fs);
      ctx.fillText(
        fitToWidth(ctx, p.name, r1 - r0 - 6),
        0,
        lay.two ? -0.2 * FS_BASE : 0.35 * lay.fs,
      );
      if (lay.two) {
        ctx.font = font(lay.fs - 2);
        ctx.fillText(p.years, 0, 1.05 * FS_BASE);
      }
      ctx.restore();
    }
  }
  ctx.restore();
}
