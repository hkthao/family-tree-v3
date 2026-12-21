import { t } from "@lingui/core/macro";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { IconCopy, IconPlus, IconTrash, IconUser } from "@/components/icons";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  LADDER_BACKGROUND_SIZE,
  MAX_LADDER_POINTS,
  parsePastedCoords,
  type LadderKind,
  type StepPoints,
} from "@/lib/ladder/themeLayout";

type Pt = readonly [number, number];
const MAX_ZOOM = 4;

export function StepPointEditor({
  kind,
  image,
  value,
  onChange,
  readOnly,
  side,
  below,
}: {
  kind: LadderKind;
  image?: string;
  value: StepPoints | null;
  onChange: (value: StepPoints) => void;
  readOnly: boolean;
  /** Các ô nhập của màn chứa: nằm cùng cột thông số, cột còn lại chỉ có ảnh. */
  side?: ReactNode;
  /** Nằm cuối cột thông số, sau cỡ người và ô dán toạ độ. */
  below?: ReactNode;
}) {
  const size = value?.size ?? LADDER_BACKGROUND_SIZE[kind];
  const pts = value?.points ?? [];
  const adult = (value?.adultH ?? (kind === "doc" ? 0.13 : 0.2)) * 100;
  const setPts = (
    next: readonly Pt[] | ((current: readonly Pt[]) => readonly Pt[]),
  ) =>
    onChange({
      size,
      points: typeof next === "function" ? next(pts) : next,
      adultH: adult / 100,
    });
  const box = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const drag = useRef<number | null>(null);
  const moved = useRef(false);
  const [zoom, setZoom] = useState(1);
  const [sel, setSel] = useState<number | null>(null);
  const [paste, setPaste] = useState("");
  const parsed = parsePastedCoords(paste, size);
  /** Giữ chuột kéo hình khi đã phóng to. Cảm ứng thì trình duyệt tự cuộn. */
  const pan = useRef<{
    x: number;
    y: number;
    left: number;
    top: number;
  } | null>(null);
  useEffect(() => {
    setZoom(1);
    setSel(null);
    setPaste("");
  }, [kind]);

  const toImg = (e: { clientX: number; clientY: number }): Pt | null => {
    const r = box.current?.getBoundingClientRect();
    if (!r?.width || !r.height) return null;
    return [
      Math.min(
        size[0],
        Math.max(0, Math.round(((e.clientX - r.left) / r.width) * size[0])),
      ),
      Math.min(
        size[1],
        Math.max(0, Math.round(((e.clientY - r.top) / r.height) * size[1])),
      ),
    ];
  };

  const changeZoom = (next: number) => {
    const el = scroller.current;
    const z = Math.min(MAX_ZOOM, Math.max(1, next));
    if (!el || z === zoom) return;
    // Giữ nguyên chỗ đang nhìn ở giữa khung.
    const cx = (el.scrollLeft + el.clientWidth / 2) / el.scrollWidth;
    const cy = (el.scrollTop + el.clientHeight / 2) / el.scrollHeight;
    setZoom(z);
    requestAnimationFrame(() => {
      el.scrollLeft = cx * el.scrollWidth - el.clientWidth / 2;
      el.scrollTop = cy * el.scrollHeight - el.clientHeight / 2;
    });
  };

  return (
    <div className="grid grid-cols-1 gap-4 text-base lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start">
      <div className="min-w-0 space-y-4">
        {side}
        {image && (
          <>
            {readOnly && <p>{t`Cỡ người (${Math.round(adult * 10) / 10}%)`}</p>}
            {!readOnly && (
              <>
                <label className="block font-medium">
                  <IconUser className="mr-2 inline h-4 w-4" />
                  {t`Cỡ người (${Math.round(adult * 10) / 10}%)`}
                  <input
                    className="block w-full"
                    type="range"
                    min={3}
                    max={40}
                    step={0.5}
                    value={adult}
                    onChange={(e) =>
                      onChange({
                        size,
                        points: pts,
                        adultH: Number(e.target.value) / 100,
                      })
                    }
                  />
                </label>
                <Textarea
                  id={`ladder-points-${kind}`}
                  label={t`Dán toạ độ`}
                  placeholder={t`Dán toạ độ đã sao chép, ví dụ: [[81,565],[133,620]]`}
                  icon={<IconCopy />}
                  value={paste}
                  rows={3}
                  onChange={(e) => {
                    const text = e.target.value;
                    setPaste(text);
                    const next = parsePastedCoords(text, size);
                    if (!next || (next.kind && next.kind !== kind)) return;
                    onChange({
                      size,
                      points: next.value.points.map(([x, y]) => [
                        Math.round((x * size[0]) / next.value.size[0]),
                        Math.round((y * size[1]) / next.value.size[1]),
                      ]),
                      adultH: next.value.adultH ?? adult / 100,
                    });
                    setSel(null);
                  }}
                />
                {paste.trim() &&
                  (!parsed || (parsed.kind && parsed.kind !== kind)) && (
                    <p
                      role="alert"
                      className="text-destructive"
                    >{t`Hãy dán toạ độ hợp lệ của đúng bản dọc hoặc bản ngang đang chọn.`}</p>
                  )}
              </>
            )}
          </>
        )}
        {below}
      </div>
      <div className="min-w-0 space-y-3 lg:sticky lg:top-0">
        {!image ? (
          <p className="text-muted-foreground">{t`Chọn ảnh để chấm điểm.`}</p>
        ) : (
          <>
            {!readOnly && (
              <p>{t`Bấm hoặc chạm từ bậc trên cùng xuống dưới. Kéo chấm đỏ để chỉnh vị trí.`}</p>
            )}
            <div className="space-y-2">
              {/* Khung ngoài giữ nguyên chỗ cho các nút nổi; khung trong cuộn được khi phóng to. */}
              <div
                className="relative mx-auto max-w-5xl"
                // Vừa khít màn hình (không phải cuộn để đánh dấu): ảnh dọc thì hẹp lại theo chiều cao khung nhìn.
                style={{
                  width: `min(100%, calc((100dvh - 14rem) * ${size[0] / size[1]}))`,
                }}
              >
                <div
                  ref={scroller}
                  className="overflow-auto rounded-xl border"
                  style={{ maxHeight: "calc(100dvh - 14rem)" }}
                >
                  <div
                    ref={box}
                    // touch-pan: vuốt để cuộn khi đã phóng to; chạm nhẹ vẫn là đặt chấm.
                    className={`relative touch-pan-x touch-pan-y select-none overflow-hidden ${zoom > 1 ? "cursor-grab active:cursor-grabbing" : ""}`}
                    style={{
                      aspectRatio: `${size[0]} / ${size[1]}`,
                      width: `${zoom * 100}%`,
                    }}
                    onClick={(e) => {
                      if (readOnly || moved.current) return;
                      const p = toImg(e);
                      if (!p) return;
                      if (sel !== null) {
                        setSel(null); // bấm ra ngoài: bỏ chọn
                        return;
                      }
                      if (pts.length < MAX_LADDER_POINTS) setPts([...pts, p]);
                    }}
                    onPointerDown={(e) => {
                      moved.current = false;
                      const el = scroller.current;
                      if (
                        zoom <= 1 ||
                        !el ||
                        e.pointerType === "touch" ||
                        e.button > 0
                      )
                        return;
                      pan.current = {
                        x: e.clientX,
                        y: e.clientY,
                        left: el.scrollLeft,
                        top: el.scrollTop,
                      };
                    }}
                    onPointerLeave={() => {
                      pan.current = null;
                    }}
                    onPointerMove={(e) => {
                      const start = pan.current;
                      const el = scroller.current;
                      if (start && el) {
                        const dx = e.clientX - start.x;
                        const dy = e.clientY - start.y;
                        // Nhích vài điểm ảnh vẫn là bấm đặt chấm.
                        if (!moved.current && Math.hypot(dx, dy) < 5) return;
                        moved.current = true;
                        el.scrollLeft = start.left - dx;
                        el.scrollTop = start.top - dy;
                        return;
                      }
                      if (readOnly || drag.current === null) return;
                      const p = toImg(e);
                      if (!p) return;
                      moved.current = true;
                      const i = drag.current;
                      setPts((cur) => cur.map((q, j) => (j === i ? p : q)));
                    }}
                    onPointerCancel={() => {
                      pan.current = null;
                      drag.current = null;
                      moved.current = false;
                    }}
                    onPointerUp={() => {
                      pan.current = null;
                      drag.current = null;
                      setTimeout(() => (moved.current = false), 0);
                    }}
                  >
                    <img
                      src={image}
                      alt=""
                      className="pointer-events-none block h-full w-full"
                      draggable={false}
                    />
                    {pts.map((p, i) => (
                      // Vùng bấm 20px (dễ kéo), nhưng chấm nhìn thấy chỉ 8px như đầu bút; số bậc rất nhỏ bên cạnh.
                      <button
                        key={i}
                        type="button"
                        disabled={readOnly}
                        aria-label={t`Bậc ${i + 1}`}
                        className="absolute flex h-5 w-5 touch-none -translate-x-1/2 -translate-y-1/2 cursor-grab items-center justify-center rounded-full outline-none"
                        style={{
                          left: `${(p[0] / size[0]) * 100}%`,
                          top: `${(p[1] / size[1]) * 100}%`,
                        }}
                        onClick={(e) => e.stopPropagation()}
                        onFocus={() => setSel(i)}
                        onKeyDown={(e) => {
                          // Mũi tên: nhích 2 điểm ảnh (giữ Shift: 10). Delete/Backspace: bỏ điểm này. Esc: bỏ chọn.
                          const step = e.shiftKey ? 10 : 2;
                          const d: Record<string, Pt> = {
                            ArrowLeft: [-step, 0],
                            ArrowRight: [step, 0],
                            ArrowUp: [0, -step],
                            ArrowDown: [0, step],
                          };
                          const m = d[e.key];
                          if (m) {
                            e.preventDefault();
                            setPts((cur) =>
                              cur.map((q, j) =>
                                j === i
                                  ? [
                                      Math.min(
                                        size[0],
                                        Math.max(0, q[0] + m[0]),
                                      ),
                                      Math.min(
                                        size[1],
                                        Math.max(0, q[1] + m[1]),
                                      ),
                                    ]
                                  : q,
                              ),
                            );
                          } else if (
                            e.key === "Delete" ||
                            e.key === "Backspace"
                          ) {
                            e.preventDefault();
                            setPts((cur) => cur.filter((_, j) => j !== i));
                            setSel(null);
                          } else if (e.key === "Escape") {
                            setSel(null);
                            (e.currentTarget as HTMLElement).blur();
                          }
                        }}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          setSel(i);
                          (e.currentTarget as HTMLElement).focus();
                          drag.current = i;
                          moved.current = false;
                          (e.target as HTMLElement).setPointerCapture?.(
                            e.pointerId,
                          );
                        }}
                      >
                        <span
                          className={`pointer-events-none block rounded-full border border-white bg-red-600 shadow-[0_0_0_1px_rgba(0,0,0,0.35)] ${
                            sel === i
                              ? "h-2.5 w-2.5 ring-2 ring-yellow-300 ring-offset-1 ring-offset-red-700"
                              : "h-2 w-2"
                          }`}
                        />
                        <span className="pointer-events-none absolute left-full top-0 -translate-y-1/3 text-sm font-semibold leading-none text-red-700 [text-shadow:0_0_2px_#fff]">
                          {i + 1}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
                <span className="pointer-events-none absolute left-2 top-2 z-10 rounded-full border bg-background/90 px-3 py-1 text-sm font-semibold tabular-nums shadow">
                  {t`Đã chấm ${pts.length}/${MAX_LADDER_POINTS}`}
                </span>
                <div className="absolute bottom-2 right-2 z-10 flex flex-col gap-2">
                  <button
                    type="button"
                    aria-label={t`Phóng to`}
                    title={t`Phóng to`}
                    disabled={zoom >= MAX_ZOOM}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full border bg-background/90 text-lg shadow hover:bg-muted disabled:opacity-40"
                    onClick={() => changeZoom(zoom + 1)}
                  >
                    <IconPlus className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    aria-label={t`Thu nhỏ`}
                    title={t`Thu nhỏ`}
                    disabled={zoom <= 1}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full border bg-background/90 text-lg shadow hover:bg-muted disabled:opacity-40"
                    onClick={() => changeZoom(zoom - 1)}
                  >
                    <span aria-hidden="true">−</span>
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/** Hai nút thao tác trên chấm, đặt ở thanh nút đáy ngăn kéo. */
export function StepPointActions({
  kind,
  value,
  onChange,
  disabled,
}: {
  kind: LadderKind;
  value: StepPoints | null;
  onChange: (value: StepPoints) => void;
  disabled?: boolean;
}) {
  const toast = useToast();
  const count = value?.points.length ?? 0;
  return (
    <>
      <Button
        type="button"
        variant="destructive-outline"
        disabled={disabled || !count}
        onClick={() => value && onChange({ ...value, points: [] })}
      >
        <IconTrash className="mr-1.5 h-4 w-4" />
        {t`Xoá hết chấm`}
      </Button>
      <Button
        type="button"
        variant="outline"
        disabled={count < 2}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(
              `${kind}: ${JSON.stringify(value)}`,
            );
            toast.success(t`Đã sao chép toạ độ.`);
          } catch {
            toast.error(t`Không sao chép được toạ độ.`);
          }
        }}
      >
        <IconCopy className="mr-1.5 h-4 w-4" />
        {t`Sao chép toạ độ`}
      </Button>
    </>
  );
}
