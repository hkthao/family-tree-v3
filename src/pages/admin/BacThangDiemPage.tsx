import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";

import { FilterDrawer } from "@/components/FilterDrawer";
import {
  IconCopy,
  IconLayers,
  IconMaximize,
  IconPencil,
  IconTrash,
  IconPlus,
  IconUpload,
  IconUser,
} from "@/components/icons";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  parsePastedCoords,
  saveLocalStepPoints,
  stepPointsFor,
  type StepPoints,
} from "@/lib/ladder/themeLayout";
import {
  fetchLadderStepPoints,
  LADDER_POINTS_QUERY_KEY,
  saveLadderStepPoints,
} from "@/lib/queries/ladderPoints";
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
const MAX_ZOOM = 4;
/** Cỡ người lớn mặc định của phông gốc (% chiều cao khung). */
const DEFAULT_ADULT: Record<Kind, number> = { doc: 13, ngang: 20 };

/**
 * Đánh dấu chỗ đặt người trên hình nền chủ đề: bấm lần lượt từng bậc (bậc đầu = tổ tiên xa nhất, ở trên cùng) rồi lưu.
 * "Lưu lên máy chủ" ghi toạ độ cho mọi người; "Sao chép toạ độ" để đưa vào mã nguồn khi cần.
 */
export default function BacThangDiemPage() {
  const toast = useToast();
  const qc = useQueryClient();
  const { data: serverPts } = useQuery({
    queryKey: LADDER_POINTS_QUERY_KEY,
    queryFn: () => fetchLadderStepPoints(),
  });
  const [saving, setSaving] = useState(false);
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
  const scroller = useRef<HTMLDivElement>(null);
  /** Phóng to để chấm cho dễ (nhất là trên điện thoại). Khung ảnh to ra thật, toạ độ vẫn tính theo tỉ lệ trên khung nên không lệch. */
  const [zoom, setZoom] = useState(1);
  const drag = useRef<number | null>(null);
  const moved = useRef(false);
  const [sel, setSel] = useState<number | null>(null);

  const load = (th: string, k: Kind) => {
    setTheme(th);
    setKind(k);
    setSize(SIZE[k]);
    const saved = stepPointsFor(th, k, serverPts);
    setPts((saved?.points as Pt[]) ?? []);
    setSel(null);
    setAdult(saved?.adultH ? saved.adultH * 100 : DEFAULT_ADULT[k]);
  };

  // Bản trên máy chủ về sau khi trang đã mở: nạp lại một lần cho hình đang chọn (chưa ai chỉnh thì không mất gì).
  const appliedServer = useRef(false);
  useEffect(() => {
    if (!serverPts || appliedServer.current) return;
    appliedServer.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
    load(theme, kind);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverPts]);

  const toImg = (e: { clientX: number; clientY: number }): Pt | null => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return null;
    return [
      Math.round(((e.clientX - r.left) / r.width) * size[0]),
      Math.round(((e.clientY - r.top) / r.height) * size[1]),
    ];
  };

  const [paste, setPaste] = useState("");
  /**
   * Dán / sửa toạ độ là nạp ngay lên hình để xem và chỉnh; chưa ghi gì lên máy chủ cho đến khi bấm Lưu. Nội dung chưa
   * đọc được thì giữ nguyên các điểm đang có và báo ngay dưới ô.
   */
  const applyPaste = (text: string) => {
    setPaste(text);
    const r = parsePastedCoords(text, size);
    if (!r) return;
    // Luôn nạp vào hình nền đang chọn: thường là mượn toạ độ của chủ đề khác làm điểm bắt đầu, nên tên chủ đề ghi
    // trong đoạn dán không được kéo trang sang hình đó.
    const k = r.kind ?? kind;
    const target = SIZE[k];
    const fx = target[0] / r.value.size[0];
    const fy = target[1] / r.value.size[1];
    setKind(k);
    setSize(target);
    setPts(
      r.value.points.map(
        (q) => [Math.round(q[0] * fx), Math.round(q[1] * fy)] as Pt,
      ),
    );
    if (r.value.adultH) setAdult(Math.round(r.value.adultH * 100));
    setSel(null);
    toast.success(
      t`Đã nạp ${r.value.points.length} điểm để xem trước. Chỉnh xong thì bấm Lưu.`,
    );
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

  const value: StepPoints = useMemo(
    () => ({ size, points: pts, adultH: adult / 100 }),
    [size, pts, adult],
  );
  const json = JSON.stringify(value);

  return (
    <AdminShell
      guide="admin-diem-bac-thang"
      icon={<IconLayers className="h-7 w-7" />}
      title={t`Điểm đặt người trên bậc thang`}
      description={t`Bấm lên hình để đánh dấu từng bậc, từ bậc đầu (tổ tiên xa nhất, trên cùng) xuống bậc cuối. Người sẽ đứng đúng các điểm đỏ.`}
    >
      <div className="space-y-2">
        {/* Khung ngoài giữ nguyên chỗ cho các nút nổi; khung trong cuộn được khi phóng to. */}
        <div
          className="relative mx-auto max-w-5xl"
          // Vừa khít màn hình (không phải cuộn để đánh dấu): ảnh dọc thì hẹp lại theo chiều cao khung nhìn.
          style={{
            width: `min(100%, calc((100dvh - 8rem) * ${size[0] / size[1]}))`,
          }}
        >
          <div
            ref={scroller}
            className="overflow-auto rounded-xl border"
            style={{ maxHeight: "calc(100dvh - 8rem)" }}
          >
            <div
              ref={box}
              // touch-pan: vuốt để cuộn khi đã phóng to; chạm nhẹ vẫn là đặt chấm.
              className="relative cursor-crosshair touch-pan-x touch-pan-y select-none overflow-hidden"
              style={{
                aspectRatio: `${size[0]} / ${size[1]}`,
                width: `${zoom * 100}%`,
              }}
              onClick={(e) => {
                if (moved.current) return;
                const p = toImg(e);
                if (!p) return;
                if (sel !== null) {
                  setSel(null); // bấm ra ngoài: bỏ chọn
                  return;
                }
                if (pts.length < MAX_STEPS) setPts([...pts, p]);
              }}
              onPointerMove={(e) => {
                if (drag.current === null) return;
                const p = toImg(e);
                if (!p) return;
                moved.current = true;
                const i = drag.current;
                setPts((cur) => cur.map((q, j) => (j === i ? p : q)));
              }}
              onPointerCancel={() => {
                drag.current = null;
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
                                Math.min(size[0], Math.max(0, q[0] + m[0])),
                                Math.min(size[1], Math.max(0, q[1] + m[1])),
                              ]
                            : q,
                        ),
                      );
                    } else if (e.key === "Delete" || e.key === "Backspace") {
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
                    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
                  }}
                >
                  <span
                    className={`pointer-events-none block rounded-full border border-white bg-red-600 shadow-[0_0_0_1px_rgba(0,0,0,0.35)] ${
                      sel === i
                        ? "h-2.5 w-2.5 ring-2 ring-yellow-300 ring-offset-1 ring-offset-red-700"
                        : "h-2 w-2"
                    }`}
                  />
                  <span className="pointer-events-none absolute left-full top-0 -translate-y-1/3 text-[8px] font-semibold leading-none text-red-700 [text-shadow:0_0_2px_#fff]">
                    {i + 1}
                  </span>
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            aria-label={t`Chỉnh sửa`}
            title={t`Chỉnh sửa`}
            aria-haspopup="dialog"
            aria-expanded={opts}
            className="absolute right-2 top-2 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border bg-background/90 shadow hover:bg-muted"
            onClick={(e) => {
              e.stopPropagation();
              setOpts(true);
            }}
            onPointerDown={(e) => e.stopPropagation()}
          >
            <IconPencil className="h-5 w-5" />
          </button>
          <span className="pointer-events-none absolute left-2 top-2 z-10 rounded-full border bg-background/90 px-3 py-1 text-sm font-semibold tabular-nums shadow">
            {t`Đã chấm ${pts.length}/${MAX_STEPS}`}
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

      <FilterDrawer
        open={opts}
        onClose={() => setOpts(false)}
        title={t`Tuỳ chọn điểm đặt người`}
        footer={
          <>
            <Button
              disabled={pts.length < 2 || saving}
              onClick={async () => {
                // Không có chấm đỏ thì không lưu (nút đã bị khoá, đây là chốt phòng khi bị kích hoạt bằng phím tắt).
                if (pts.length < 2) return;
                setSaving(true);
                try {
                  await saveLadderStepPoints(theme, kind, value);
                  // Bản thử trên máy này (nếu có) sẽ che bản máy chủ khi xem: bỏ để thấy đúng cái vừa lưu.
                  saveLocalStepPoints(theme, kind, null);
                  await qc.invalidateQueries({
                    queryKey: LADDER_POINTS_QUERY_KEY,
                  });
                  toast.success(
                    t`Đã lưu lên máy chủ. Mọi người sẽ thấy ở tab Bậc thang.`,
                  );
                } catch (err) {
                  toast.error(
                    err instanceof Error
                      ? err.message
                      : t`Không lưu được lên máy chủ.`,
                  );
                } finally {
                  setSaving(false);
                }
              }}
            >
              <IconUpload className="h-4 w-4" />
              {t`Lưu`}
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
              <IconCopy className="h-4 w-4" />
              {t`Sao chép`}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-base font-medium" htmlFor="diem-theme">
              {t`Hình nền`}
            </label>
            <Select
              id="diem-theme"
              icon={<IconLayers className="h-4 w-4" />}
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
              icon={<IconMaximize className="h-4 w-4" />}
              value={kind}
              onChange={(e) => load(theme, e.target.value as Kind)}
              className="h-10 text-sm"
            >
              <option value="doc">{t`Bản dọc (điện thoại)`}</option>
              <option value="ngang">{t`Bản ngang (máy tính)`}</option>
            </Select>
          </div>
          <div className="space-y-2">
            <label
              className="flex items-center gap-2 text-base font-medium"
              htmlFor="diem-adult"
            >
              <IconUser className="h-4 w-4" />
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
          <div className="space-y-2">
            <label className="text-base font-medium" htmlFor="diem-paste">
              {t`Dán toạ độ`}
            </label>
            <Textarea
              id="diem-paste"
              icon={<IconCopy className="h-4 w-4" />}
              value={paste}
              onChange={(e) => applyPaste(e.target.value)}
              rows={3}
              maxRows={6}
              placeholder={t`Dán toạ độ đã sao chép vào đây`}
              className="text-sm"
            />
            {paste.trim() && !parsePastedCoords(paste, size) && (
              <p className="text-sm text-destructive">
                {t`Không đọc được toạ độ. Dán nguyên nội dung đã sao chép.`}
              </p>
            )}
          </div>
          {/* Chỉ xoá trên màn hình; toạ độ đã lưu trên máy chủ giữ nguyên cho đến khi chấm lại và bấm Lưu. */}
          <Button
            variant="outline"
            className="w-full"
            disabled={pts.length === 0}
            onClick={() => {
              setPts([]);
              setSel(null);
              setPaste("");
            }}
          >
            <IconTrash className="h-4 w-4" />
            {t`Xoá hết chấm`}
          </Button>
        </div>
      </FilterDrawer>
    </AdminShell>
  );
}
