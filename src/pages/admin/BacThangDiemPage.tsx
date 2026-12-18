import { useMemo, useRef, useState } from "react";

import { FilterDrawer } from "@/components/FilterDrawer";
import { IconLayers, IconSliders } from "@/components/icons";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import {
  saveLocalStepPoints,
  stepPointsFor,
  type StepPoints,
} from "@/lib/ladder/themeLayout";
import { THEMES } from "@/pages/clan/BacThang";
import { AdminShell } from "@/pages/admin/AdminShell";

import { t } from "@lingui/core/macro";

type Kind = "doc" | "ngang";
type Pt = [number, number];
const SIZE: Record<Kind, [number, number]> = {
  doc: [1500, 2000],
  ngang: [2000, 1125],
};
const MAX_STEPS = 18;
/** Cỡ người lớn mặc định của phông gốc (% chiều cao khung). */
const DEFAULT_ADULT: Record<Kind, number> = { doc: 13, ngang: 20 };

/**
 * Đánh dấu chỗ đặt người trên hình nền chủ đề: bấm lần lượt từng bậc (bậc đầu = tổ tiên xa nhất, ở trên cùng) rồi lưu.
 * Lưu thử chỉ có tác dụng trên trình duyệt này; muốn dùng cho mọi người thì sao chép JSON gửi lập trình viên đưa vào mã.
 */
export default function BacThangDiemPage() {
  const toast = useToast();
  const [theme, setTheme] = useState(THEMES[1].id);
  const [kind, setKind] = useState<Kind>("doc");
  const [size, setSize] = useState<[number, number]>(SIZE.doc);
  const [pts, setPts] = useState<Pt[]>(
    () => (stepPointsFor(THEMES[1].id, "doc")?.points as Pt[]) ?? [],
  );
  const [adult, setAdult] = useState<number>(
    () => (stepPointsFor(THEMES[1].id, "doc")?.adultH ?? 0.13) * 100,
  );
  const [opts, setOpts] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<number | null>(null);
  const moved = useRef(false);

  const load = (th: string, k: Kind) => {
    setTheme(th);
    setKind(k);
    setSize(SIZE[k]);
    const saved = stepPointsFor(th, k);
    setPts((saved?.points as Pt[]) ?? []);
    setAdult(saved?.adultH ? saved.adultH * 100 : DEFAULT_ADULT[k]);
  };

  const toImg = (e: { clientX: number; clientY: number }): Pt | null => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return null;
    return [
      Math.round(((e.clientX - r.left) / r.width) * size[0]),
      Math.round(((e.clientY - r.top) / r.height) * size[1]),
    ];
  };

  const value: StepPoints = useMemo(
    () => ({ size, points: pts, adultH: adult / 100 }),
    [size, pts, adult],
  );
  const json = JSON.stringify(value);

  return (
    <AdminShell
      icon={<IconLayers className="h-7 w-7" />}
      title={t`Điểm đặt người trên bậc thang`}
      description={t`Bấm lên hình để đánh dấu từng bậc, từ bậc đầu (tổ tiên xa nhất, trên cùng) xuống bậc cuối. Người sẽ đứng đúng các điểm đỏ.`}
      actions={
        <button
          type="button"
          className="inline-flex h-10 items-center gap-2 rounded-md border px-3 text-sm hover:bg-muted"
          onClick={() => setOpts(true)}
          aria-haspopup="dialog"
          aria-expanded={opts}
        >
          <IconSliders className="h-4 w-4" />
          {t`Tuỳ chọn`}
        </button>
      }
    >
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">
          {t`Bấm để thêm điểm (tối đa 18), kéo điểm để chỉnh. Đặt điểm vào chỗ bàn chân người đứng.`}{" "}
          <span className="tabular-nums">
            {t`Đã đánh dấu ${pts.length}/${MAX_STEPS} bậc.`}
          </span>
        </p>

        <div
          ref={box}
          className="relative mx-auto w-full max-w-5xl cursor-crosshair touch-none select-none overflow-hidden rounded-xl border"
          style={{ aspectRatio: `${size[0]} / ${size[1]}` }}
          onClick={(e) => {
            if (moved.current) return;
            const p = toImg(e);
            if (p && pts.length < MAX_STEPS) setPts([...pts, p]);
          }}
          onPointerMove={(e) => {
            if (drag.current === null) return;
            const p = toImg(e);
            if (!p) return;
            moved.current = true;
            const i = drag.current;
            setPts((cur) => cur.map((q, j) => (j === i ? p : q)));
          }}
          onPointerUp={() => {
            drag.current = null;
            setTimeout(() => (moved.current = false), 0);
          }}
        >
          <img
            src={`/bac-thang/nen/${theme}-${kind}.webp`}
            alt=""
            className="pointer-events-none block h-full w-full"
            draggable={false}
          />
          {pts.map((p, i) => (
            // Vùng bấm 20px (dễ kéo), nhưng chấm nhìn thấy chỉ 8px như đầu bút; số bậc rất nhỏ bên cạnh.
            <button
              key={i}
              type="button"
              aria-label={t`Bậc ${i + 1}`}
              className="absolute flex h-5 w-5 -translate-x-1/2 -translate-y-1/2 cursor-grab items-center justify-center"
              style={{
                left: `${(p[0] / size[0]) * 100}%`,
                top: `${(p[1] / size[1]) * 100}%`,
              }}
              onClick={(e) => e.stopPropagation()}
              onPointerDown={(e) => {
                e.stopPropagation();
                drag.current = i;
                moved.current = false;
                (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
              }}
            >
              <span className="pointer-events-none block h-2 w-2 rounded-full border border-white bg-red-600 shadow-[0_0_0_1px_rgba(0,0,0,0.35)]" />
              <span className="pointer-events-none absolute left-full top-0 -translate-y-1/3 text-[8px] font-semibold leading-none text-red-700 [text-shadow:0_0_2px_#fff]">
                {i + 1}
              </span>
            </button>
          ))}
        </div>
      </div>

      <FilterDrawer
        open={opts}
        onClose={() => setOpts(false)}
        title={t`Tuỳ chọn điểm đặt người`}
        onReset={() => setPts([])}
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-base font-medium" htmlFor="diem-theme">
              {t`Hình nền`}
            </label>
            <Select
              id="diem-theme"
              value={theme}
              onChange={(e) => load(e.target.value, kind)}
              className="h-10 text-sm"
            >
              {THEMES.filter((x) => x.id !== "mac-dinh").map((x) => (
                <option key={x.id} value={x.id}>
                  {x.label()}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-2">
            <label className="text-base font-medium" htmlFor="diem-kind">
              {t`Khổ ảnh`}
            </label>
            <Select
              id="diem-kind"
              value={kind}
              onChange={(e) => load(theme, e.target.value as Kind)}
              className="h-10 text-sm"
            >
              <option value="doc">{t`Bản dọc (điện thoại)`}</option>
              <option value="ngang">{t`Bản ngang (máy tính)`}</option>
            </Select>
          </div>
          <div className="space-y-2">
            <label className="text-base font-medium" htmlFor="diem-adult">
              {t`Cỡ người`}
            </label>
            <div className="flex items-center gap-3">
              <input
                id="diem-adult"
                type="range"
                min={5}
                max={25}
                step={0.5}
                value={adult}
                onChange={(e) => setAdult(Number(e.target.value))}
                className="w-full"
              />
              <span className="w-12 text-right text-sm tabular-nums">
                {adult}%
              </span>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-2 border-t pt-4">
            <Button
              variant="outline"
              disabled={pts.length === 0}
              onClick={() => setPts(pts.slice(0, -1))}
            >
              {t`Bỏ điểm cuối`}
            </Button>
            <Button
              disabled={pts.length < 2}
              onClick={() => {
                saveLocalStepPoints(theme, kind, value);
                toast.success(
                  t`Đã lưu thử trên máy này. Mở tab Bậc thang, chọn hình nền này để xem.`,
                );
              }}
            >
              {t`Lưu thử trên máy này`}
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                saveLocalStepPoints(theme, kind, null);
                toast.success(t`Đã bỏ bản lưu thử.`);
              }}
            >
              {t`Bỏ bản lưu thử`}
            </Button>
            <Button
              variant="outline"
              disabled={pts.length < 2}
              onClick={() => {
                navigator.clipboard?.writeText(
                  `"${theme}": { ${kind}: ${json} }`,
                );
                toast.success(
                  t`Đã sao chép. Gửi cho lập trình viên để dùng cho mọi người.`,
                );
              }}
            >
              {t`Sao chép toạ độ`}
            </Button>
          </div>
        </div>
      </FilterDrawer>
    </AdminShell>
  );
}
