import { t } from "@lingui/core/macro";
import { useCallback, useEffect, useRef, useState } from "react";

import { IconCheck, IconUndo, IconX } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  clampOffset,
  AVATAR_SIZE,
  cropToFile,
  minCropScale,
  minCropZoom,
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
export function AvatarCropDialog({
  file,
  onCancel,
  onConfirm,
  onUnreadable,
}: Props) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [view, setView] = useState<CropView | null>(null);
  const [zoom, setZoom] = useState(1);
  const [bg, setBg] = useState("#ffffff");
  const [busy, setBusy] = useState(false);
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(
    null,
  );
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; zoom: number } | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const unreadableRef = useRef(onUnreadable);
  unreadableRef.current = onUnreadable;

  // Tạo + thu hồi URL trong cùng một effect: StrictMode chạy effect hai lần, nếu thu hồi URL tạo ở useState
  // thì lần chạy thứ hai đọc URL đã chết và ảnh luôn "không đọc được".
  useEffect(() => {
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  useEffect(() => {
    if (!url) return;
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

  /** Đổi mức phóng to quanh tâm khung (zoom 1 = vừa phủ kín khung; nhỏ hơn 1 = thu nhỏ cho thấy trọn ảnh). */
  const applyZoom = useCallback(
    (z: number) => {
      if (!img || !view) return;
      const nz = Math.min(
        MAX_ZOOM,
        Math.max(minCropZoom(img.naturalWidth, img.naturalHeight), z),
      );
      const min = minCropScale(img.naturalWidth, img.naturalHeight, BOX);
      const scale = min * nz;
      const cx = (BOX / 2 - view.offsetX) / view.scale;
      const cy = (BOX / 2 - view.offsetY) / view.scale;
      setZoom(nz);
      setView(
        clampOffset(
          {
            box: BOX,
            scale,
            offsetX: BOX / 2 - cx * scale,
            offsetY: BOX / 2 - cy * scale,
          },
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
      drag.current = {
        x: e.clientX,
        y: e.clientY,
        ox: view.offsetX,
        oy: view.offsetY,
      };
    }
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!img || !view) return;
    if (pointers.current.has(e.pointerId))
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      applyZoom(
        pinch.current.zoom *
          (Math.hypot(a.x - b.x, a.y - b.y) / pinch.current.dist),
      );
      return;
    }
    const d = drag.current;
    if (!d) return;
    setView(
      clampOffset(
        {
          ...view,
          offsetX: d.ox + (e.clientX - d.x),
          offsetY: d.oy + (e.clientY - d.y),
        },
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
      onConfirm(await cropToFile(img, view, file.name, AVATAR_SIZE, bg));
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
      <Card collapsible={false} className="w-full max-w-md text-left shadow-xl">
        <CardHeader>
          <CardTitle>{t`Căn ảnh đại diện`}</CardTitle>
          <CardDescription>
            {t`Kéo để dời ảnh, kéo thanh trượt để phóng to / thu nhỏ. Ảnh được cắt vuông 512×512, như ảnh đại diện Facebook.`}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div
            className="relative mx-auto touch-none select-none overflow-hidden rounded-xl"
            style={{
              width: BOX,
              height: BOX,
              maxWidth: "100%",
              backgroundColor: bg,
            }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onWheel={(e) => applyZoom(zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1))}
          >
            {img && view && (
              <img
                src={url ?? undefined}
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
              style={{
                boxShadow: "0 0 0 999px rgba(0,0,0,0.45)",
                border: "2px solid rgba(255,255,255,0.9)",
              }}
            />
          </div>
          <div
            className="mx-auto space-y-4"
            style={{ width: BOX, maxWidth: "100%" }}
          >
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={img ? minCropZoom(img.naturalWidth, img.naturalHeight) : 1}
                max={MAX_ZOOM}
                step={0.01}
                value={zoom}
                onChange={(e) => applyZoom(Number(e.target.value))}
                aria-label={t`Phóng to`}
                className="min-w-0 flex-1 accent-primary"
                disabled={!img}
              />
              <span className="w-14 shrink-0 text-right text-sm tabular-nums text-muted-foreground">
                {Math.round(zoom * 100)}%
              </span>
            </div>
            <div className="space-y-2">
              <span className="block text-sm text-muted-foreground">{t`Màu nền (khi ảnh không phủ kín)`}</span>
              <div className="flex flex-wrap items-center gap-2">
                {["#ffffff", "#000000", "#9ca3af", "#fde68a"].map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={c}
                    onClick={() => setBg(c)}
                    className={`h-8 w-8 rounded-full border ${bg === c ? "ring-2 ring-primary ring-offset-2" : ""}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
                <input
                  type="color"
                  value={bg}
                  onChange={(e) => setBg(e.target.value)}
                  aria-label={t`Chọn màu khác`}
                  className="h-8 w-8 cursor-pointer rounded-full border bg-transparent p-0"
                />
              </div>
            </div>
          </div>
        </CardContent>
        <CardFooter className="flex-wrap justify-between gap-3 border-t pt-4">
          <Button
            type="button"
            variant="ghost"
            onClick={() => onUnreadable(file)}
            disabled={busy}
          >
            <IconUndo className="h-4 w-4" />
            {t`Dùng ảnh gốc`}
          </Button>
          <div className="ml-auto flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              disabled={busy}
            >
              <IconX className="h-4 w-4" />
              {t`Huỷ`}
            </Button>
            <Button type="button" onClick={confirm} disabled={!img || busy}>
              <IconCheck className="h-4 w-4" />
              {t`Dùng ảnh này`}
            </Button>
          </div>
        </CardFooter>
      </Card>
    </div>
  );
}
