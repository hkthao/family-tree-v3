import { useEffect, useRef, useState } from "react";

import { t } from "@lingui/core/macro";

import { IconX } from "@/components/icons";
import { setMiniMapOpen, useMiniMapOpen } from "@/components/tree/miniMapOpen";
import {
  DRAG_GLIDE_MS,
  fitMiniMap,
  GLIDE_MS,
  glideStep,
  miniViewRect,
  nearestIfEmpty,
  toMini,
  toWorld,
  type MiniFit,
  type MiniPoint,
  type MiniScene,
} from "@/lib/tree/miniMap";
import { cn } from "@/lib/utils";

/**
 * Bản đồ thu nhỏ: toàn cảnh cây + khung đỏ là vùng đang xem. Bấm hoặc kéo trên bản đồ để đi tới chỗ đó.
 * Không biết gì về thư viện vẽ cây — chỉ đọc `getScene()` và gọi `onJump`.
 */
export function TreeMiniMap({
  getScene,
  onJump,
  className,
}: {
  getScene: () => MiniScene | null;
  /** Đưa điểm (toạ độ thế giới) này vào giữa khung nhìn. */
  onJump: (p: MiniPoint) => void;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fitRef = useRef<MiniFit | null>(null);
  const draggingRef = useRef(false);
  // Cầm khung đỏ ở chỗ nào thì giữ nguyên chỗ đó dưới ngón tay (độ lệch so với tâm khung, toạ độ cây).
  const grabRef = useRef<MiniPoint>({ x: 0, y: 0 });
  const open = useMiniMapOpen();
  const [ready, setReady] = useState(false);
  const getSceneRef = useRef(getScene);
  getSceneRef.current = getScene;
  const onJumpRef = useRef(onJump);
  onJumpRef.current = onJump;
  const glideRef = useRef<{ to: MiniPoint; frame: number } | null>(null);

  const stopGlide = () => {
    if (glideRef.current) cancelAnimationFrame(glideRef.current.frame);
    glideRef.current = null;
  };
  useEffect(() => stopGlide, []);

  // Cây không nhảy thẳng tới chỗ bấm mà lướt tới, cho mắt kịp theo.
  const glideTo = (to: MiniPoint) => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
      return onJumpRef.current(to);
    if (glideRef.current) {
      glideRef.current.to = to;
      return;
    }
    const glide = (glideRef.current = { to, frame: 0 });
    let last = performance.now();
    const started = last;
    const step = (now: number) => {
      const view = getSceneRef.current()?.view;
      if (!view) return stopGlide();
      const from = { x: view.x + view.w / 2, y: view.y + view.h / 2 };
      const near =
        Math.hypot(glide.to.x - from.x, glide.to.y - from.y) < view.w / 500;
      // Hết giờ: thư viện có thể chặn không cho tới đúng điểm, đừng chạy mãi.
      const overdue = !draggingRef.current && now - started > 3000;
      if ((near || overdue) && !draggingRef.current) {
        onJumpRef.current(glide.to);
        return stopGlide();
      }
      if (!near) {
        const ms = draggingRef.current ? DRAG_GLIDE_MS : GLIDE_MS;
        onJumpRef.current(
          glideStep(from, glide.to, Math.max(now - last, 0), ms),
        );
      }
      last = now;
      glide.frame = requestAnimationFrame(step);
    };
    glide.frame = requestAnimationFrame(step);
  };

  // Cây tự di chuyển (kéo, zoom, hiệu ứng, mô phỏng 3D) và không phát sự kiện chung, nên đọc lại theo nhịp.
  useEffect(() => {
    let frame = 0;
    let last = 0;
    let signature = "";
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (now - last < 66) return;
      last = now;
      // Đang tắt thì khỏi đọc cây.
      const canvas = canvasRef.current;
      if (!canvas) {
        signature = "";
        return;
      }
      const scene = getSceneRef.current();
      const drawn = !!scene?.nodes.length;
      setReady(drawn);
      if (!drawn) {
        signature = "";
        return;
      }
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const style = getComputedStyle(canvas);
      const sig = [
        w,
        h,
        style.color,
        style.borderTopColor,
        scene.nodes.length,
        ...Object.values(scene.view).map(Math.round),
        Math.round(scene.nodes.reduce((s, p) => s + p.x + p.y, 0)),
      ].join("|");
      if (sig === signature) return;
      signature = sig;

      canvas.width = w * dpr;
      canvas.height = h * dpr;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.scale(dpr, dpr);
      const fit = fitMiniMap(scene.nodes, w, h, 8, scene.view);
      fitRef.current = fit;

      ctx.strokeStyle = style.color;
      ctx.fillStyle = style.color;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      for (const line of scene.links)
        line.forEach((point, i) => {
          const m = toMini(point, fit);
          if (i) ctx.lineTo(m.x, m.y);
          else ctx.moveTo(m.x, m.y);
        });
      ctx.stroke();
      const nodeWidth = Math.min(Math.max(fit.scale * 108, 3), 28);
      const nodeHeight = Math.min(Math.max(fit.scale * 38, 2), 10);
      for (const n of scene.nodes) {
        const p = toMini(n, fit);
        ctx.fillRect(p.x - nodeWidth / 2, p.y - nodeHeight / 2, nodeWidth, nodeHeight);
      }

      // Khung đang xem mượn màu viền (đỏ) khai ở class của canvas. Chỉ vẽ viền: tô bên trong sẽ làm đổi màu nền bản đồ.
      ctx.globalAlpha = 1;
      ctx.strokeStyle = style.borderTopColor;
      ctx.lineWidth = 2;
      const r = miniViewRect(scene.view, fit);
      // Bo góc cỡ `rounded-md` như nút và thẻ trong app (trình duyệt cũ chưa có roundRect thì vẽ góc vuông).
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(r.x, r.y, r.w, r.h, 6);
      else ctx.rect(r.x, r.y, r.w, r.h);
      ctx.stroke();
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  const pointerAt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  };

  const press = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const fit = fitRef.current;
    const view = getSceneRef.current()?.view;
    if (!fit || !view) return;
    const at = pointerAt(e);
    const r = miniViewRect(view, fit);
    const inside =
      at.x >= r.x && at.x <= r.x + r.w && at.y >= r.y && at.y <= r.y + r.h;
    const p = toWorld(at, fit);
    stopGlide();
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    // Bấm trong khung: cầm lấy nó, chưa dời gì. Bấm ngoài khung: lướt tới chỗ bấm.
    grabRef.current = inside
      ? { x: view.x + view.w / 2 - p.x, y: view.y + view.h / 2 - p.y }
      : { x: 0, y: 0 };
    if (!inside) glideTo(p);
  };

  const drag = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current || !fitRef.current) return;
    const p = toWorld(pointerAt(e), fitRef.current);
    glideTo({ x: p.x + grabRef.current.x, y: p.y + grabRef.current.y });
  };

  // Buông tay ở khoảng trống giữa hai nhánh thì cây lướt tiếp tới người gần nhất, khỏi nhìn màn hình trắng.
  const release = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    const scene = getSceneRef.current();
    if (!scene) return;
    const { view } = scene;
    const center = glideRef.current?.to ?? {
      x: view.x + view.w / 2,
      y: view.y + view.h / 2,
    };
    const near = nearestIfEmpty(scene.nodes, center, view);
    if (near) glideTo(near);
  };

  if (!open) return null;
  return (
    <div
      data-no-export
      className={cn("print-hide absolute z-10", !ready && "hidden", className)}
    >
      <div className="relative rounded-[18px] border bg-card p-2 shadow-sm">
        <canvas
          ref={canvasRef}
          // border-0 + border-primary: chỉ để lấy màu cho khung đang xem.
          className="block h-[70px] w-[108px] cursor-grab touch-none rounded-lg border-0 border-primary text-foreground active:cursor-grabbing"
          role="img"
          aria-label={t`Bản đồ thu nhỏ: bấm hoặc kéo để di chuyển trên cây`}
          onPointerDown={press}
          onPointerMove={drag}
          onPointerUp={release}
          onPointerCancel={release}
        />
        <button
          type="button"
          onClick={() => setMiniMapOpen(false)}
          className="absolute right-0.5 top-0.5 inline-flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:bg-hover hover:text-foreground"
          aria-label={t`Ẩn bản đồ`}
          title={t`Ẩn bản đồ`}
        >
          <IconX className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
}
