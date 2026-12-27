import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { IconOverview } from "@/components/icons";
import {
  TREE_CONTROL_CLASS,
  TreeControls,
} from "@/components/tree/TreeControls";
import { TreeBackdrop } from "@/components/tree/TreeBackdrop";
import { TreeGuide } from "@/components/tree/TreeGuide";
import { computeKinship, spouseIndex, type KinshipPerson } from "@/lib/kinship";
import { lockBodyScroll } from "@/lib/scrollLock";
import { yearOfDate } from "@/lib/genealogy/analysis";
import { termWithRegions } from "@/lib/kinshipRegion";
import type { TreeData } from "@/lib/queries/tree";
import { readableTextOn, type CardColors } from "@/lib/tree/cardColors";
import { paternalTreeData } from "@/lib/tree/paternal";
import type { Backdrop } from "@/lib/tree/viewPrefs";
import {
  drawFan,
  fitView,
  makeHitTest,
  screenToChart,
  zoomAt,
  type FanDrawPerson,
  type FanPalette,
  type FanView,
} from "@/lib/tree/fanCanvas";
import {
  buildAncestorFan,
  buildDescendantFan,
  fanGeometry,
  type FanDirection,
} from "@/lib/tree/fanModel";
import { subscribeTheme } from "@/lib/theme";

import { t } from "@lingui/core/macro";

/** Mỗi px lăn chuột đổi bao nhiêu độ phóng. */
const WHEEL_SENSITIVITY = 0.0015;
const MAX_ZOOM_OVER_FIT = 60;
const MIN_ZOOM_OVER_FIT = 0.7;

/** Màu từ theme của app (thẻ cây: nam / nữ; người gốc: màu chủ đạo) → chuỗi màu canvas dùng được. */
function readPalette(cardColors?: CardColors): FanPalette {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string, fallback: string) =>
    css.getPropertyValue(name).trim() || fallback;
  const hsl = (name: string, fallback: string) => {
    const raw = css.getPropertyValue(name).trim();
    return raw ? `hsl(${raw})` : fallback;
  };
  const custom = (hex?: string) =>
    hex ? { fill: hex, ink: readableTextOn(hex) } : undefined;
  return {
    root: hsl("--primary", "#792A2A"),
    rootInk: hsl("--primary-foreground", "#FBF7F0"),
    male: v("--tree-card-male", "#F1E8D3"),
    female: v("--tree-card-female", "#F0D9CC"),
    other: v("--tree-card-genderless", "#EDE5D3"),
    ink: v("--tree-card-text", "#2A2320"),
    border: hsl("--background", "#E4E1DA"),
    dashed: hsl("--border", "#C7C2B8"),
    custom: {
      M: custom(cardColors?.son),
      F: custom(cardColors?.daughter),
    },
  };
}

/**
 * Biểu đồ quạt vẽ bằng canvas — kéo để di chuyển, lăn chuột / chụm hai ngón để phóng to, bấm một ô để đặt người đó làm
 * gốc. Hướng và số đời do trang chọn (ở "Tuỳ chọn cây"), người gốc là người làm tâm của cây.
 */
export function FanChartView({
  data,
  focal,
  onPick,
  cardColors,
  dir,
  gens,
  backdrop = "none",
  paternalOnly = false,
  className = "h-[calc(100dvh-260px)] min-h-[440px] rounded-xl border",
}: {
  data: TreeData;
  focal: string | null;
  onPick: (id: string) => void;
  /** Màu thẻ người xem đã chọn ở Tuỳ chọn cây (con trai / con gái); thiếu thì dùng màu theme. */
  cardColors?: CardColors;
  dir: FanDirection;
  gens: number;
  /** Nền phượng / rồng / không (chọn ở Tuỳ chọn cây) — dùng chung với cây 2D. */
  backdrop?: Backdrop;
  /** Phả đồ nội tộc (chọn ở Tuỳ chọn cây): chỉ dòng cha — cần có người đặt làm Thuỷ tổ, không thì bỏ qua. */
  paternalOnly?: boolean;
  className?: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [hoverId, setHoverId] = useState<string | null>(null);
  // Toàn màn hình bằng lớp phủ CSS như cây 3D (chạy được cả trên iPhone); khung được portal ra <body> nên
  // canvas là node mới → các effect gắn vào canvas / khung phải chạy lại theo `fs`.
  const [fs, setFs] = useState(false);
  useEffect(() => {
    if (!fs) return;
    const releaseScroll = lockBodyScroll();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFs(false);
    window.addEventListener("keydown", onKey);
    return () => {
      releaseScroll();
      window.removeEventListener("keydown", onKey);
    };
  }, [fs]);

  // Nội tộc: lọc dữ liệu như cây 2D; các ô trống (cha mẹ bị cắt hoặc chưa có) không vẽ để khỏi tưởng là "chưa có người".
  const source = useMemo(
    () => (paternalOnly ? paternalTreeData(data) : data),
    [data, paternalOnly],
  );
  const people = useMemo(() => {
    const m = new Map<string, FanDrawPerson>();
    for (const p of source.persons) {
      const b = yearOfDate(p.birth_date);
      const d = yearOfDate(p.death_date);
      const years =
        b == null && d == null
          ? ""
          : `${b ?? "?"}${p.is_living && d == null ? "" : `–${d ?? "?"}`}`;
      m.set(p.id, { name: p.full_name, gender: p.gender, years });
    }
    return m;
  }, [source]);

  // Để tooltip nói luôn xưng hô giữa người làm tâm và người đang rê chuột. Tính trên cả dòng họ, không chỉ phần đang vẽ.
  const kin = useMemo(() => {
    const families = new Map(data.families.map((f) => [f.id, f]));
    const spouses = spouseIndex(data.families);
    return new Map<string, KinshipPerson>(
      data.persons.map((p) => {
        const f = p.birth_family_id ? families.get(p.birth_family_id) : null;
        return [
          p.id,
          {
            id: p.id,
            full_name: p.full_name,
            gender: p.gender,
            birth_year: yearOfDate(p.birth_date),
            birth_order: p.birth_order,
            father_id: f?.husband_id ?? null,
            mother_id: f?.wife_id ?? null,
            spouse_ids: spouses.get(p.id),
          },
        ];
      }),
    );
  }, [data]);

  const slots = useMemo(() => {
    if (!focal) return [];
    const all =
      dir === "ancestors"
        ? buildAncestorFan(source, focal, gens)
        : buildDescendantFan(source, focal, gens);
    return paternalOnly ? all.filter((x) => x.personId) : all;
  }, [source, focal, dir, gens, paternalOnly]);

  // Con cháu: chỉ vẽ tới đời có người (nhánh ít đời không bị bao quanh khoảng trống).
  const drawGens =
    dir === "ancestors"
      ? gens
      : Math.min(
          gens,
          Math.max(
            2,
            1 +
              Math.max(0, ...slots.filter((s) => s.personId).map((s) => s.gen)),
          ),
        );
  const geo = useMemo(() => fanGeometry(drawGens), [drawGens]);
  const hit = useMemo(() => makeHitTest(slots, geo), [slots, geo]);

  // Khung nhìn giữ trong ref (kéo / phóng không cần dựng lại React); vẽ lại theo requestAnimationFrame.
  const viewRef = useRef<FanView>({ k: 1, x: 0, y: 0 });
  const fitRef = useRef<FanView>({ k: 1, x: 0, y: 0 });
  const rafRef = useRef(0);
  const stateRef = useRef({ slots, geo, people, hoverId, cardColors, size });
  stateRef.current = { slots, geo, people, hoverId, cardColors, size };

  const draw = useCallback(() => {
    rafRef.current = 0;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext?.("2d");
    const st = stateRef.current;
    if (!canvas || !ctx || st.size.w === 0) return;
    drawFan(ctx, {
      slots: st.slots,
      geo: st.geo,
      people: st.people,
      view: viewRef.current,
      width: st.size.w,
      height: st.size.h,
      dpr: window.devicePixelRatio || 1,
      palette: readPalette(st.cardColors),
      fontFamily: getComputedStyle(document.body).fontFamily || "sans-serif",
      hoverId: st.hoverId,
    });
  }, []);
  const schedule = useCallback(() => {
    if (!rafRef.current) rafRef.current = requestAnimationFrame(draw);
  }, [draw]);

  // Cỡ khung → cỡ canvas (nét theo mật độ điểm ảnh).
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [focal, fs]);
  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.max(1, Math.round(size.w * dpr));
    c.height = Math.max(1, Math.round(size.h * dpr));
    schedule();
  }, [size, fs, schedule]);

  // Đổi người gốc / hướng / số đời / cỡ khung → về vừa khung.
  const fit = useCallback(() => {
    const f = fitView(size.w, size.h, drawGens);
    fitRef.current = f;
    viewRef.current = f;
    schedule();
  }, [size, drawGens, schedule]);
  useEffect(() => {
    fit();
  }, [fit, slots]);
  // Đổi dữ liệu / màu / hover → vẽ lại, giữ khung nhìn.
  useEffect(() => {
    schedule();
  }, [schedule, people, hoverId, cardColors, size]);
  useEffect(() => subscribeTheme(() => schedule()), [schedule]);
  useEffect(
    () => () => {
      // Đặt lại về 0: StrictMode chạy dọn dẹp rồi dựng lại, id cũ còn sót sẽ chặn mọi lần vẽ sau đó.
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    },
    [],
  );

  const zoomBy = useCallback(
    (factor: number, px: number, py: number) => {
      const min = fitRef.current.k * MIN_ZOOM_OVER_FIT;
      const max = fitRef.current.k * MAX_ZOOM_OVER_FIT;
      viewRef.current = zoomAt(viewRef.current, factor, px, py, min, max);
      schedule();
    },
    [schedule],
  );

  // Lăn chuột: phóng quanh con trỏ. Phải đăng ký không-thụ-động để chặn trang cuộn theo.
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      zoomBy(
        Math.exp(-e.deltaY * WHEEL_SENSITIVITY * (e.ctrlKey ? 4 : 1)),
        e.clientX - rect.left,
        e.clientY - rect.top,
      );
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomBy, focal, fs]);

  // Kéo (1 ngón / chuột), chụm (2 ngón), bấm (không kéo) để chọn ô.
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef({ moved: false, startX: 0, startY: 0, pinchDist: 0 });
  const local = (e: React.PointerEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const dist = () => {
    const [a, b] = [...pointers.current.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const p = local(e);
    pointers.current.set(e.pointerId, p);
    gesture.current.startX = p.x;
    gesture.current.startY = p.y;
    if (pointers.current.size === 1) gesture.current.moved = false;
    if (pointers.current.size === 2) {
      gesture.current.pinchDist = dist();
      gesture.current.moved = true;
    }
  };
  const showTip = (id: string | null, x: number, y: number) => {
    const tip = tipRef.current;
    if (!tip) return;
    const p = id ? people.get(id) : undefined;
    if (!p) {
      tip.style.display = "none";
      return;
    }
    const lines = [p.years ? `${p.name} · ${p.years}` : p.name];
    const center = focal ? kin.get(focal) : undefined;
    if (id && center && id !== center.id) {
      const { aCallsB, bCallsA } = computeKinship(center.id, id, kin);
      const name = center.full_name;
      const regions = {
        bac: t`Miền Bắc`,
        trung: t`Miền Trung`,
        nam: t`Miền Nam`,
      };
      // "—": không có liên hệ nào trong gia phả, thì thôi không ghi.
      const theirs = termWithRegions(aCallsB, regions);
      const mine = termWithRegions(bCallsA, regions);
      if (aCallsB !== "—") lines.push(t`${name} gọi là: ${theirs}`);
      if (bCallsA !== "—") lines.push(t`Gọi ${name} là: ${mine}`);
    }
    tip.textContent = lines.join("\n");
    tip.style.display = "block";
    tip.style.left = `${Math.min(x + 12, Math.max(0, size.w - 280))}px`;
    tip.style.top = `${y + 14}px`;
  };
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const p = local(e);
    const prev = pointers.current.get(e.pointerId);
    if (!prev) {
      // Chuột lướt qua (chưa bấm): làm sáng ô + hiện tên.
      if (e.pointerType === "mouse") {
        const c = screenToChart(viewRef.current, p.x, p.y);
        const s = hit(c.x, c.y);
        const next = s && s.gen > 0 ? s.personId : null;
        showTip(next, p.x, p.y);
        if (next !== stateRef.current.hoverId) setHoverId(next);
      }
      return;
    }
    pointers.current.set(e.pointerId, p);
    if (pointers.current.size === 2) {
      const d = dist();
      const [a, b] = [...pointers.current.values()];
      if (gesture.current.pinchDist > 0) {
        zoomBy(d / gesture.current.pinchDist, (a.x + b.x) / 2, (a.y + b.y) / 2);
      }
      gesture.current.pinchDist = d;
      return;
    }
    if (
      !gesture.current.moved &&
      Math.hypot(p.x - gesture.current.startX, p.y - gesture.current.startY) < 5
    )
      return;
    gesture.current.moved = true;
    viewRef.current = {
      ...viewRef.current,
      x: viewRef.current.x + (p.x - prev.x),
      y: viewRef.current.y + (p.y - prev.y),
    };
    showTip(null, 0, 0);
    schedule();
  };
  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const had = pointers.current.has(e.pointerId);
    const p = local(e);
    pointers.current.delete(e.pointerId);
    if (!had) return;
    if (pointers.current.size === 0 && !gesture.current.moved) {
      const c = screenToChart(viewRef.current, p.x, p.y);
      const s = hit(c.x, c.y);
      if (s?.personId && s.gen > 0) onPick(s.personId);
    }
  };
  const onPointerLeave = () => {
    showTip(null, 0, 0);
    if (stateRef.current.hoverId) setHoverId(null);
  };

  if (!focal) {
    return (
      <p className="rounded-xl border p-6 text-center text-muted-foreground">
        {t`Chọn một người làm tâm để vẽ biểu đồ quạt.`}
      </p>
    );
  }

  const node = (
    <div
      ref={wrapRef}
      className={
        fs
          ? "fixed inset-0 z-[60] overflow-hidden bg-card"
          : `relative overflow-hidden bg-card ${className}`
      }
    >
      <TreeBackdrop backdrop={backdrop} />
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={t`Biểu đồ quạt ${gens} đời`}
        className="absolute inset-0 h-full w-full cursor-grab select-none active:cursor-grabbing"
        style={{ touchAction: "none" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={onPointerLeave}
      />
      <div
        ref={tipRef}
        className="pointer-events-none absolute z-10 hidden max-w-[280px] whitespace-pre-line rounded-md border bg-background/95 px-2 py-1 text-xs shadow-sm"
      />
      {/* "Cách xem" nằm góc dưới trái như cây 2D; cụm nút góc dưới phải. */}
      <TreeControls
        fullscreen={fs}
        onToggleFullscreen={() => setFs((v) => !v)}
        onZoomIn={() => zoomBy(1.5, size.w / 2, size.h / 2)}
        onZoomOut={() => zoomBy(1 / 1.5, size.w / 2, size.h / 2)}
        extra={
          <button
            type="button"
            className={TREE_CONTROL_CLASS}
            aria-label={t`Vừa khung`}
            title={t`Vừa khung`}
            onClick={fit}
          >
            <IconOverview className="h-4 w-4" />
          </button>
        }
      />
      <TreeGuide
        corner
        variant="fan"
        fanDirection={dir}
        cardColors={cardColors ?? {}}
      />
    </div>
  );
  return fs ? createPortal(node, document.body) : node;
}
