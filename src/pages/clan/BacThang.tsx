import { t } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";
import { useEffect, useMemo, useRef, useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";

import { IconDownload, IconShare2, IconSliders } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/Toast";
import { downloadBlob, sharePngBlob } from "@/lib/cards/exportCard";
import { PersonSelect } from "@/components/PersonSelect";
import { FilterDrawer } from "@/components/FilterDrawer";
import { Select } from "@/components/ui/select";
import { usePersonFocus } from "@/hooks/usePersonFocus";
import type { RelationsIndex, RelPerson } from "@/lib/relations";
import { effectiveRole, useClanContext } from "@/hooks/useClanContext";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import {
  buildLadder,
  FACES_LEFT,
  ladderLabel,
  LADDER_SIZE,
  type LadderSide,
  type LadderSlot,
} from "@/lib/ladder/ladder";

/**
 * Bố cục hai phông nền. Toạ độ đo trên ảnh gốc (px): tâm vòng tròn của bậc thứ 1, 11 và 18 (bậc nào cũng có vòng tròn
 * riêng); các bậc giữa nội suy bậc hai vì khoảng cách bậc thang tăng dần về phía dưới (phối cảnh). `adultH` = chiều cao
 * người lớn (% khung).
 */
const LAYOUT = {
  wide: {
    src: "/bac-thang/phong-nen-ngang.webp",
    ratio: "2000 / 1125",
    size: [2000, 1125],
    pads: [
      [245, 341],
      [939, 658],
      [1500, 895],
    ],
    adultH: 0.2,
    // Biển gỗ chia hai làn xen kẽ (lệch phải so với đầu, % bề rộng), nâng lên so với đỉnh đầu (% chiều cao).
    offset: [4, 4],
    plaqueW: 15,
    twoLine: true,
  },
  tall: {
    src: "/bac-thang/phong-nen-doc.webp",
    ratio: "1500 / 2000",
    size: [1500, 2000],
    pads: [
      [245, 858],
      [772, 1322],
      [1212, 1684],
    ],
    adultH: 0.13,
    offset: [4, 2.5],
    plaqueW: 13,
    twoLine: false,
  },
} as const;

/** Tâm vòng tròn của bậc `slot` (0 = bậc đầu), dạng tỉ lệ khung. Nội suy Newton qua ba mốc đo. */
function stepPoint(
  L: (typeof LAYOUT)[keyof typeof LAYOUT],
  slot: number,
): [number, number] {
  // Số thứ tự bậc trong phép đo. Phông ngang: bậc đầu có vòng tròn là bậc 1; phông dọc còn thêm một bậc vòng tròn phía trên (bậc 0).
  const n = slot + (L.src.includes("doc") ? 0 : 1);
  const [p1, p11, p18] = L.pads;
  const at = (i: 0 | 1) => {
    const d1 = (p11[i] - p1[i]) / 10;
    const c = (p18[i] - p1[i] - 17 * d1) / (17 * 7);
    return p1[i] + d1 * (n - 1) + c * (n - 1) * (n - 11);
  };
  // Hiệu chỉnh tay sau khi xem thử: bậc 1–5 lùi lên-trái một chút, bậc 10–18 dịch sang trái.
  let dx = 0;
  let dy = 0;
  if (L.src.includes("doc")) {
    if (n <= 5) {
      const w = 1 - Math.max(0, n - 1) / 5;
      dx = -8 * w;
      dy = -7 * w;
    } else if (n >= 10) dx = (-14 * (n - 9)) / 9;
    // Bậc 11–16 tiến về phía trước (xuống-phải theo chiều bậc thang) một chút.
    if (n >= 17) {
      // Bậc 17–18: lùi trái 8px rồi tiến về phía trước (+8, +6); riêng bậc 18 lùi trái thêm 8px.
      dx += n === 18 ? -8 : 0;
      dy += 6;
    }
    if (n >= 11 && n <= 16) {
      const w = Math.min(1, (n - 10) / 1.5, (17 - n) / 1.5);
      dx += 8 * w;
      dy += 6 * w;
    }
  }
  return [(at(0) + dx) / L.size[0], (at(1) + dy) / L.size[1]];
}

/** Tab Bậc thang: dựng từ người đang chọn (ô chọn người dùng chung với tab Quan hệ), hình theo tuổi + giới + thời đại. */
export function BacThangContent() {
  const { clan, idx, options, focal, isLoading, error, params, setParam } =
    usePersonFocus("youngest");
  const side: LadderSide = params.get("s") === "ngoai" ? "ngoai" : "noi";
  if (effectiveRole(clan) === null)
    return <Navigate to={`/clans/${clan.id}`} replace />;
  return (
    <div className="space-y-3">
      {isLoading && (
        <p className="text-sm text-muted-foreground">
          <Trans>Đang tải…</Trans>
        </p>
      )}
      {error && (
        <p className="text-sm text-destructive">
          <Trans>Không tải được dữ liệu.</Trans>
        </p>
      )}
      {idx && focal && (
        <LadderView
          idx={idx}
          focal={focal}
          options={options}
          side={side}
          onPick={(id) => setParam("p", id)}
          onSide={(sd) => setParam("s", sd === "noi" ? null : sd)}
        />
      )}
    </div>
  );
}

/**
 * Khung bậc thang thuần dữ liệu (không phụ thuộc đăng nhập): ô chọn người, hình, ngăn Tuỳ chọn (bên nội/ngoại,
 * tải hình, chia sẻ). Dùng cho tab Bậc thang trong Danh bạ và cho cây share công khai.
 */
export function LadderView({
  idx,
  focal,
  options,
  side,
  onPick,
  onSide,
}: {
  idx: RelationsIndex;
  focal: RelPerson;
  options: { value: string; label: string }[];
  side: LadderSide;
  onPick: (id: string) => void;
  onSide: (side: LadderSide) => void;
}) {
  const [optionsOpen, setOptionsOpen] = useState(false);
  const sceneRef = useRef<HTMLDivElement>(null);
  const toast = useToast();
  const [busy, setBusy] = useState<null | "save" | "share">(null);
  const wide = useMediaQuery("(min-width: 900px)");
  const L = wide ? LAYOUT.wide : LAYOUT.tall;
  const slots = useMemo(
    () => buildLadder(idx, focal.id, side),
    [idx, focal, side],
  );
  /** Chụp khung bậc thang thành PNG (bỏ bảng Cách xem), độ rộng theo ảnh gốc để nét. */
  const makePng = async () => {
    const node = sceneRef.current;
    if (!node) throw new Error(t`Chưa có hình để xuất`);
    const { toBlob } = await import("html-to-image");
    const blob = await toBlob(node, {
      pixelRatio: Math.min(3, L.size[0] / node.offsetWidth),
      cacheBust: true,
      filter: (n) => !(n instanceof HTMLElement && "noExport" in n.dataset),
    });
    if (!blob) throw new Error(t`Không tạo được ảnh`);
    return blob;
  };
  const fileName = `bac-thang-${focal.full_name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .toLowerCase()}.png`;
  const run = async (kind: "save" | "share") => {
    setBusy(kind);
    try {
      const blob = await makePng();
      if (kind === "save") {
        downloadBlob(blob, fileName);
        toast.success(t`Đã tải hình`, { description: fileName });
      } else {
        const r = await sharePngBlob(
          blob,
          fileName,
          t`Bậc thang tổ tông của ${focal.full_name}`,
        );
        if (r === "downloaded")
          toast.success(t`Đã tải hình về máy`, {
            description: t`Thiết bị này chưa hỗ trợ chia sẻ trực tiếp — gửi hình bạn vừa tải.`,
          });
      }
    } catch (e) {
      toast.error(t`Không xuất được hình`, {
        description: (e as Error).message,
      });
    } finally {
      setBusy(null);
    }
  };
  return (
    <div className="space-y-3">
      <PersonSelect
        id="bac-thang-person"
        value={focal.id}
        options={options}
        onChange={(v) => onPick(v)}
        rightSlot={
          <button
            type="button"
            className={`inline-flex h-8 w-8 items-center justify-center rounded-md hover:bg-muted ${optionsOpen ? "text-primary" : "text-muted-foreground"}`}
            onClick={() => setOptionsOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={optionsOpen}
            aria-label={t`Tuỳ chọn`}
            title={t`Tuỳ chọn`}
          >
            <IconSliders className="h-4 w-4" />
          </button>
        }
      />
      <Scene slots={slots} side={side} L={L} exportRef={sceneRef} />
      <FilterDrawer
        open={optionsOpen}
        onClose={() => setOptionsOpen(false)}
        title={t`Tuỳ chọn bậc thang`}
      >
        <div className="space-y-2">
          <label className="text-base font-medium" htmlFor="bac-thang-side">
            {t`Đi lên theo`}
          </label>
          <Select
            id="bac-thang-side"
            value={side}
            onChange={(e) =>
              onSide(e.target.value === "ngoai" ? "ngoai" : "noi")
            }
            className="h-10 text-sm"
          >
            <option value="noi">{t`Bên nội (theo cha)`}</option>
            <option value="ngoai">{t`Bên ngoại (theo mẹ)`}</option>
          </Select>
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            {t`Bên nội: Cha, Ông nội, Cụ nội… theo dòng cha. Bên ngoại: Mẹ, Ông ngoại, Cụ ngoại… đi lên qua mẹ.`}
          </p>
        </div>
        <div className="mt-4 space-y-2 border-t pt-4">
          <p className="text-base font-medium">{t`Hình ảnh`}</p>
          <Button
            type="button"
            variant="outline"
            className="w-full justify-start"
            disabled={busy !== null}
            onClick={() => run("save")}
          >
            <IconDownload className="mr-1.5 h-4 w-4" />
            {busy === "save" ? t`Đang tạo hình…` : t`Tải hình`}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="w-full justify-start"
            disabled={busy !== null}
            onClick={() => run("share")}
          >
            <IconShare2 className="mr-1.5 h-4 w-4" />
            {busy === "share" ? t`Đang tạo hình…` : t`Chia sẻ`}
          </Button>
        </div>
      </FilterDrawer>
    </div>
  );
}

/** Đường cũ /bac-thang: chuyển sang tab Bậc thang trong Danh bạ, giữ ?p / ?s. */
export default function BacThangRedirect() {
  const { clan } = useClanContext();
  const [params] = useSearchParams();
  const next = new URLSearchParams(params);
  next.set("view", "ladder");
  return <Navigate to={`/clans/${clan.id}/people?${next}`} replace />;
}

function Scene({
  slots,
  side,
  L,
  exportRef,
}: {
  exportRef: React.RefObject<HTMLDivElement>;
  slots: LadderSlot[];
  side: LadderSide;
  L: (typeof LAYOUT)[keyof typeof LAYOUT];
}) {
  // Người có tên xếp liền nhau từ bậc số 1 (bậc nào chưa có người thì bỏ qua, không chừa chỗ trống).
  // Người đang rê chuột (hoặc chạm): hình được tô viền, biển và đường nối sáng lên.
  const [hot, setHot] = useState<number | null>(null);
  const shown: Placed[] = slots
    .slice(0, LADDER_SIZE)
    .filter((x) => !x.empty)
    .map((x, pos) => ({ ...x, pos }));
  const wrap = useRef<HTMLDivElement>(null);
  const [full, setFull] = useState(false);
  useEffect(() => {
    const on = () => setFull(document.fullscreenElement === wrap.current);
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);
  const [rw, rh] = L.ratio.split("/").map((n) => Number(n.trim()));
  return (
    <div
      ref={wrap}
      className="relative mx-auto flex items-center justify-center"
      style={full ? { width: "100vw", height: "100vh" } : undefined}
    >
      <button
        type="button"
        onClick={() =>
          full ? document.exitFullscreen() : wrap.current?.requestFullscreen()
        }
        className="absolute right-2 top-2 z-[100] rounded-md border bg-background/90 px-2.5 py-1 text-xs shadow"
      >
        {full ? t`Thoát toàn màn hình` : t`Toàn màn hình`}
      </button>
      <div
        ref={exportRef}
        className="relative overflow-hidden rounded-md"
        style={{
          aspectRatio: L.ratio,
          containerType: "size",
          width: full ? `min(100vw, calc(100vh * ${rw / rh}))` : "100%",
        }}
      >
        <img
          src={L.src}
          alt=""
          className="absolute inset-0 h-full w-full select-none"
          draggable={false}
        />
        {shown.map((s) => {
          const [x, y] = stepPoint(L, s.pos);
          return (
            <div
              key={s.index}
              className="absolute"
              style={{
                left: `${x * 100}%`,
                top: `${y * 100}%`,
                zIndex: s.pos + 1,
              }}
            >
              <img
                src={`/bac-thang/s/${s.sprite}.webp`}
                alt=""
                draggable={false}
                className="absolute max-w-none select-none"
                style={{
                  height: `${L.adultH * s.scale * 100}cqh`,
                  transform: `translate(-50%, -92%)${FACES_LEFT.has(s.sprite) ? " scaleX(-1)" : ""}`,
                  opacity: s.empty ? 0.4 : 1,
                  filter:
                    hot === s.index
                      ? OUTLINE
                      : s.index === 9
                        ? OUTLINE_SELF
                        : s.empty
                          ? "grayscale(1)"
                          : undefined,
                }}
                onMouseEnter={() => s.index !== 9 && setHot(s.index)}
                onMouseLeave={() => setHot(null)}
                onClick={() =>
                  s.index !== 9 &&
                  setHot((h) => (h === s.index ? null : s.index))
                }
              />
            </div>
          );
        })}
        <svg
          className="pointer-events-none absolute inset-0 z-[49] h-full w-full"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden
        >
          {shown.map((s) => {
            const g = plaqueGeom(L, s);
            return (
              <path
                key={s.index}
                // Đường cong mềm: rời đầu/chân người theo chiều dọc rồi uốn ngang vào biển.
                d={`M ${g.hx} ${g.hy} C ${g.hx} ${g.hy + (g.py - g.hy) * 0.85}, ${g.hx + (g.px - g.hx) * 0.5} ${g.py}, ${g.px} ${g.py}`}
                fill="none"
                stroke={hot === s.index ? "#e0b84f" : "#8c1624"}
                strokeWidth={hot === s.index ? 3.5 : 2}
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                opacity={s.person ? 0.95 : 0.5}
              />
            );
          })}
        </svg>
        {shown.map((s) => {
          const g = plaqueGeom(L, s);
          return (
            <div
              key={`l${s.index}`}
              className="absolute"
              style={{
                left: `${g.px}%`,
                top: `${g.py}%`,
                transform: g.above
                  ? "translateY(-50%)"
                  : "translate(-100%, -50%)",
                zIndex: 50,
              }}
            >
              <Plaque
                slot={s}
                side={side}
                twoLine={L.twoLine}
                plaqueW={L.plaqueW}
                hot={hot === s.index}
              />
            </div>
          );
        })}
        <LadderGuide />
      </div>
    </div>
  );
}

const GUIDE_KEY = "family-tree:tree-guide:bac-thang";

/** Bảng "Cách xem" nổi ở góc dưới-trái hình, cùng kiểu và cùng cách nhớ ẩn/hiện với màn hình cây. */
function LadderGuide() {
  const [open, setOpen] = useState<boolean>(() => {
    try {
      const v = localStorage.getItem(GUIDE_KEY);
      // Chưa từng chọn: máy tính mở sẵn, điện thoại thu gọn (bảng che nửa hình).
      if (v === null) return window.matchMedia("(min-width: 640px)").matches;
      return v === "1";
    } catch {
      return true;
    }
  });
  const set = (v: boolean) => {
    setOpen(v);
    try {
      localStorage.setItem(GUIDE_KEY, v ? "1" : "0");
    } catch {
      /* chế độ riêng tư — bỏ qua */
    }
  };
  if (!open)
    return (
      <button
        data-no-export
        type="button"
        onClick={() => set(true)}
        className="pointer-events-auto absolute bottom-3 left-3 z-[60] inline-flex items-center gap-1 rounded-lg border border-border bg-background/85 px-2.5 py-1.5 text-xs text-muted-foreground shadow-sm backdrop-blur hover:text-foreground"
        aria-label={t`Hiện hướng dẫn`}
        title={t`Hiện hướng dẫn`}
      >
        <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-current text-[10px] font-bold">
          ?
        </span>
        {t`Cách xem`}
      </button>
    );
  return (
    <div
      data-no-export
      className="pointer-events-none absolute bottom-3 left-3 z-[60] max-w-[16rem] space-y-1 rounded-lg border border-border bg-background/85 px-3 py-2 text-xs text-muted-foreground shadow-sm backdrop-blur"
    >
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="font-medium text-foreground">{t`Cách xem`}</span>
        <button
          type="button"
          onClick={() => set(false)}
          className="pointer-events-auto -mr-1 -mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label={t`Ẩn hướng dẫn`}
          title={t`Ẩn hướng dẫn`}
        >
          ✕
        </button>
      </div>
      <div>
        <b className="text-foreground">{t`Mỗi bậc`}</b>{" "}
        {t`— một đời, từ Thuỷ tổ xuống Nhĩ tôn`}
      </div>
      <div>
        <b className="text-foreground">{t`Viền đỏ`}</b>{" "}
        {t`— người đang chọn ở ô phía trên`}
      </div>
      <div>
        <b className="text-foreground">{t`Rê chuột / chạm`}</b>{" "}
        {t`— làm nổi người đó và biển tên`}
      </div>
      <div>
        <b className="text-foreground">{t`Ô chọn người`}</b>{" "}
        {t`— đổi người đang chọn`}
      </div>
      <div>
        <b className="text-foreground">{t`Bên nội / Bên ngoại`}</b>{" "}
        {t`— đi lên theo cha hoặc theo mẹ`}
      </div>
    </div>
  );
}

/** Viền sáng quanh hình (hình đã tách nền nên bóng đổ ôm đúng hình dáng). */
const OUTLINE =
  "drop-shadow(1.5px 0 0 #ffd878) drop-shadow(-1.5px 0 0 #ffd878) drop-shadow(0 1.5px 0 #ffd878) drop-shadow(0 -1.5px 0 #ffd878) drop-shadow(0 0 5px #a3222f)";

/** Viền đỏ mặc định cho người đang chọn. */
const OUTLINE_SELF =
  "drop-shadow(1.5px 0 0 #d6222f) drop-shadow(-1.5px 0 0 #d6222f) drop-shadow(0 1.5px 0 #d6222f) drop-shadow(0 -1.5px 0 #d6222f) drop-shadow(0 0 4px #d6222f)";

type Placed = LadderSlot & { pos: number };

/** Điểm đầu người (hx, hy) và điểm gắn biển gỗ (px, py), đều theo % khung. Biển nằm phía trên bên phải, chừa chỗ cho chữ. */
function plaqueGeom(L: (typeof LAYOUT)[keyof typeof LAYOUT], s: Placed) {
  const [x, y] = stepPoint(L, s.pos);
  const above = s.pos % 2 === 0;
  const hx = x * 100;
  const [dx, dy] = L.offset;
  // Xen kẽ: bậc chẵn đặt biển trên đầu (lên-phải), bậc lẻ đặt dưới chân (xuống-trái). Cả hai dùng cùng độ lệch
  // nên mọi đường nối song song, cùng một độ dốc.
  if (above) {
    const hy = y * 100 - L.adultH * s.scale * 92;
    return {
      above,
      hx,
      hy,
      // Kẹp vào khung: biển (rộng tối đa plaqueW %) không tràn mép phải.
      px: Math.min(hx + dx, 99 - L.plaqueW),
      py: hy - dy,
    };
  }
  const hy = y * 100;
  // Biển nằm bên trái điểm gắn: không tràn mép trái.
  return { above, hx, hy, px: Math.max(hx - dx, 1 + L.plaqueW), py: hy + dy };
}

/** Biển gỗ khắc: nền gỗ nâu, viền vàng đồng; một dòng "Bậc  Tên · năm sinh". */
function Plaque({
  slot,
  side,
  twoLine,
  plaqueW,
  hot,
}: {
  hot: boolean;
  slot: LadderSlot;
  side: LadderSide;
  twoLine: boolean;
  plaqueW: number;
}) {
  const self = slot.index === 9;
  const child = slot.index === 10 && slot.person;
  const title = self
    ? t`Người đang chọn`
    : child
      ? slot.person?.gender === "F"
        ? t`Con gái`
        : t`Con trai`
      : ladderLabel(slot.index, side);
  const name = slot.person?.full_name ?? t`Chưa rõ`;
  return (
    <div
      className="whitespace-nowrap text-center leading-none"
      style={{
        padding: "0.3cqw 0.8cqw",
        fontSize: self
          ? "clamp(10px, 1.2cqw, 16px)"
          : "clamp(9px, 1.05cqw, 14px)",
        color: "#fbeccb",
        background:
          "repeating-linear-gradient(90deg, rgba(0,0,0,.10) 0 2px, transparent 2px 7px), linear-gradient(180deg, #a3222f, #6b0f1b)",
        border: `0.2cqw solid ${hot || self ? "#ffd878" : "#d9b25c"}`,
        borderRadius: "0.5cqw",
        boxShadow:
          "inset 0 0 0 0.12cqw #3d060d, inset 0 0.2cqw 0.4cqw rgba(255,220,150,.25), 0 0.3cqw 0.6cqw rgba(0,0,0,.45)",
        opacity: slot.person ? 1 : 0.7,
        transform: hot ? "scale(1.08)" : undefined,
      }}
    >
      <div style={{ color: "#ffd878", fontWeight: 700 }}>{title}</div>
      {twoLine && (
        <div
          className="overflow-hidden text-ellipsis"
          style={{
            fontStyle: slot.person ? "normal" : "italic",
            fontSize: "0.9em",
            maxWidth: `${plaqueW}cqw`,
            marginTop: "0.25em",
          }}
        >
          {name}
        </div>
      )}
    </div>
  );
}
