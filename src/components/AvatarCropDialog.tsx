import { t } from "@lingui/core/macro";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  clampOffset,
  cropToFile,
  minCropScale,
  type CropView,
} from "@/lib/cropImage";

const BOX = 280;
const MAX_ZOOM = 5;

interface Props {
  file: File;
  onCancel: () => void;
  /** File JPEG vuông đã căn. */
  onConfirm: (cropped: File) => void;
  /** Không căn: dùng nguyên file gốc (người dùng bỏ qua, hoặc trình duyệt không đọc được ảnh như HEIC). */
  onUnreadable: (original: File) => void;
}

/**
 * Căn ảnh đại diện trước khi tải lên: kéo để dời, thanh trượt / lăn chuột / chụm hai ngón để phóng to.
 * Khung vuông (avatar hiển thị tròn nên có lớp phủ tròn để canh mặt).
 */
export function AvatarCropDialog({ file, onCancel, onConfirm, onUnreadable }: Props) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [view, setView] = useState<CropView | null>(null);
  const [zoom, setZoom] = useState(1);
  const [busy, setBusy] = useState(false);
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; zoom: number } | null>(null);
  const [url] = useState(() => URL.createObjectURL(file));
  const unreadableRef = useRef(onUnreadable);
  unreadableRef.current = onUnreadable;

  useEffect(() => () => URL.revokeObjectURL(url), [url]);

  useEffect(() => {
    const el = new Image();
    el.onload = () => {
      const min = minCropScale(el.naturalWidth, el.naturalHeight, BOX);
      setImg(el);
      setView({
        box: BOX,
        scale: min,
        offsetX: (BOX - el.naturalWidth * min) / 2,
        offsetY: (BOX - el.naturalHeight * min) / 2,
      });
    };
    el.onerror = () => unreadableRef.current(file);
    el.src = url;
  }, [url, file]);

  /** Đổi mức phóng to quanh tâm khung (zoom 1 = vừa phủ kín khung). */
  const applyZoom = useCallback(
    (z: number) => {
      if (!img || !view) return;
      const nz = Math.min(MAX_ZOOM, Math.max(1, z));
      const min = minCropScale(img.naturalWidth, img.naturalHeight, BOX);
      const scale = min * nz;
      const cx = (BOX / 2 - view.offsetX) / view.scale;
      const cy = (BOX / 2 - view.offsetY) / view.scale;
      setZoom(nz);
      setView(
        clampOffset(
          { box: BOX, scale, offsetX: BOX / 2 - cx * scale, offsetY: BOX / 2 - cy * scale },
          img.naturalWidth,
          img.naturalHeight,
        ),
      );
    },
    [img, view],
  );

  const onPointerDown = (e: React.PointerEvent) => {
    if (!view) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom };
      drag.current = null;
    } else {
      drag.current = { x: e.clientX, y: e.clientY, ox: view.offsetX, oy: view.offsetY };
    }
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!img || !view) return;
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      applyZoom(pinch.current.zoom * (Math.hypot(a.x - b.x, a.y - b.y) / pinch.current.dist));
      return;
    }
    const d = drag.current;
    if (!d) return;
    setView(
      clampOffset(
        { ...view, offsetX: d.ox + (e.clientX - d.x), offsetY: d.oy + (e.clientY - d.y) },
        img.naturalWidth,
        img.naturalHeight,
      ),
    );
  };
  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    pinch.current = null;
    drag.current = null;
  };

  const confirm = async () => {
    if (!img || !view) return;
    setBusy(true);
    try {
      onConfirm(await cropToFile(img, view, file.name));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t`Căn ảnh đại diện`}
    >
      <div className="w-full max-w-sm space-y-4 rounded-2xl border bg-card p-5 shadow-xl">
        <div>
          <h2 className="text-lg font-semibold">{t`Căn ảnh đại diện`}</h2>
          <p className="text-sm text-muted-foreground">
            {t`Kéo để dời ảnh, kéo thanh trượt để phóng to / thu nhỏ. Ảnh được cắt vuông 512×512, như ảnh đại diện Facebook.`}
          </p>
        </div>
        <div
          className="relative mx-auto touch-none select-none overflow-hidden rounded-xl bg-muted"
          style={{ width: BOX, height: BOX, maxWidth: "100%" }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onWheel={(e) => applyZoom(zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1))}
        >
          {img && view && (
            <img
              src={url}
              alt=""
              draggable={false}
              className="absolute left-0 top-0 max-w-none cursor-grab active:cursor-grabbing"
              style={{
                width: img.naturalWidth * view.scale,
                height: img.naturalHeight * view.scale,
                transform: `translate(${view.offsetX}px, ${view.offsetY}px)`,
              }}
            />
          )}
          {/* Lớp phủ tròn: phần ngoài vòng tròn sẽ bị che khi hiển thị avatar. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full"
            style={{ boxShadow: "0 0 0 999px rgba(0,0,0,0.45)", border: "2px solid rgba(255,255,255,0.9)" }}
          />
        </div>
        <input
          type="range"
          min={1}
          max={MAX_ZOOM}
          step={0.01}
          value={zoom}
          onChange={(e) => applyZoom(Number(e.target.value))}
          aria-label={t`Phóng to`}
          className="w-full accent-primary"
          disabled={!img}
        />
        <div className="space-y-2">
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>
              {t`Huỷ`}
            </Button>
            <Button type="button" onClick={confirm} disabled={!img || busy}>
              {t`Dùng ảnh này`}
            </Button>
          </div>
          <button
            type="button"
            className="block w-full text-center text-sm text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
            onClick={() => onUnreadable(file)}
            disabled={busy}
          >
            {t`Dùng ảnh gốc`}
          </button>
        </div>
      </div>
    </div>
  );
}
