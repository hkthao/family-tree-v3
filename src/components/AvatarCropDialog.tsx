import { CloseButton } from "@/components/ui/sheet-parts";
import { t } from "@lingui/core/macro";
import { useCallback, useEffect, useId, useRef, useState } from "react";

import { IconCheck, IconUndo } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { PopupActions, PopupFrame } from "@/components/PopupFrame";
import { lockBodyScroll } from "@/lib/scrollLock";
import { cn } from "@/lib/utils";
import "./AvatarCropDialog.css";
import {
  clampOffset,
  AVATAR_SIZE,
  cropToFile,
  minCropScale,
  minCropZoom,
  type CropView,
} from "@/lib/cropImage";

const BOX = 264;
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
  const dialogRef = useRef<HTMLDialogElement>(null);
  const id = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    const unlock = lockBodyScroll();
    return () => {
      dialog.close();
      unlock();
    };
  }, []);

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
    return () => {
      el.onload = null;
      el.onerror = null;
    };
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
    const ratio = BOX / e.currentTarget.getBoundingClientRect().width;
    setView(
      clampOffset(
        {
          ...view,
          offsetX: d.ox + (e.clientX - d.x) * ratio,
          offsetY: d.oy + (e.clientY - d.y) * ratio,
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

  const minZoom = img ? minCropZoom(img.naturalWidth, img.naturalHeight) : 1;

  return (
    <PopupFrame
      asChild
      className="fixed inset-0 m-auto max-h-[calc(100dvh-32px)] w-[calc(100%-2*var(--gutter))] max-w-none text-left lg:w-[448px] overflow-y-auto px-4 pb-4 pt-[18px] shadow-[0_12px_36px_rgba(0,0,0,.3)] backdrop:bg-black/[.45] dark:border dark:border-[#60534D]"
    >
      <dialog
        ref={dialogRef}
        role="dialog"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-description`}
        onKeyDown={(event) => {
          if (event.key === "Escape") event.stopPropagation();
        }}
        onCancel={(event) => {
          event.preventDefault();
          if (!busy) onCancel();
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <h2 id={`${id}-title`} className="font-serif text-[21px] font-bold leading-[1.3]">
            {t`Căn ảnh đại diện`}
          </h2>
          <CloseButton onClick={onCancel} disabled={busy} />
        </div>
        <p id={`${id}-description`} className="mt-1 text-[15px] leading-[1.45] text-muted-foreground">
          {t`Kéo để dời ảnh, kéo thanh trượt để phóng to / thu nhỏ. Ảnh được cắt vuông 512×512, như ảnh đại diện Facebook.`}
        </p>
        <div
          className="relative mx-auto mt-3.5 aspect-square w-full max-w-[264px] touch-none select-none overflow-hidden rounded-2xl"
          style={{ backgroundColor: bg }}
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
              className="absolute max-w-none cursor-grab active:cursor-grabbing"
              style={{
                width: `${(img.naturalWidth * view.scale * 100) / BOX}%`,
                height: `${(img.naturalHeight * view.scale * 100) / BOX}%`,
                left: `${(view.offsetX * 100) / BOX}%`,
                top: `${(view.offsetY * 100) / BOX}%`,
              }}
            />
          )}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full border-2 border-white shadow-[0_0_0_999px_rgba(0,0,0,.45)]"
          />
        </div>
        <div className="mt-2 flex min-h-11 items-center gap-3">
          <input
            type="range"
            min={minZoom}
            max={MAX_ZOOM}
            step={0.01}
            value={zoom}
            onChange={(e) => applyZoom(Number(e.target.value))}
            aria-label={t`Phóng to`}
            className="avatar-crop-range min-w-0 flex-1"
            style={{ "--crop-progress": `${((zoom - minZoom) * 100) / (MAX_ZOOM - minZoom)}%` } as React.CSSProperties}
            disabled={!img}
          />
          <span className="w-12 shrink-0 text-right text-[16px] tabular-nums text-muted-foreground">
            {Math.round(zoom * 100)}%
          </span>
        </div>
        <div className="mt-1 text-[15px] leading-[1.45] text-muted-foreground">
          <span>{t`Màu nền (khi ảnh không phủ kín)`}</span>
          <div className="mt-2 flex flex-wrap gap-3">
            {["#ffffff", "#000000", "#9ca3af", "#fde68a"].map((color) => (
              <button
                key={color}
                type="button"
                aria-label={color}
                aria-pressed={bg === color}
                onClick={() => setBg(color)}
                className={cn(
                  "size-[34px] rounded-full border border-border focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  bg === color && "outline outline-2 outline-offset-2 outline-primary",
                )}
                style={{ backgroundColor: color }}
              />
            ))}
            <label className="relative size-[34px] overflow-hidden rounded-full border border-border bg-[conic-gradient(red,yellow,lime,cyan,blue,magenta,red)] focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring">
              <input
                type="color"
                value={bg}
                onChange={(e) => setBg(e.target.value)}
                aria-label={t`Chọn màu khác`}
                className="absolute inset-0 size-full cursor-pointer opacity-0"
              />
            </label>
          </div>
        </div>
        <Button
          type="button"
          variant="ghost"
          onClick={() => onUnreadable(file)}
          disabled={busy}
          className="mt-3 min-h-12 w-full justify-start gap-2.5 rounded-[14px] bg-card px-3.5 lg:min-h-12"
        >
          <IconUndo className="size-5" />
          {t`Dùng ảnh gốc`}
        </Button>
        <PopupActions stacked className="mt-3">
          <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>
            {t`Huỷ`}
          </Button>
          <Button type="button" onClick={confirm} disabled={!img || busy}>
            <IconCheck className="size-5" />
            {t`Dùng ảnh này`}
          </Button>
        </PopupActions>
      </dialog>
    </PopupFrame>
  );
}
