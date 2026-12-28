import { t } from "@lingui/core/macro";
import { useLingui } from "@lingui/react";
import { Trans } from "@lingui/react/macro";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Navigate, useSearchParams } from "react-router-dom";

import {
  LADDER_BACKGROUNDS_KEY,
  ladderImageUrl,
  listLadderBackgrounds,
  type LadderBackground,
} from "@/lib/queries/ladderBackgrounds";
import { lockBodyScroll } from "@/lib/scrollLock";
import { TreeControls } from "@/components/tree/TreeControls";
import {
  fetchLadderStepPoints,
  LADDER_POINTS_QUERY_KEY,
} from "@/lib/queries/ladderPoints";

import {
  IconChevronsDown,
  IconChevronsUp,
  IconSparkles,
  IconDownload,
  IconShare2,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/Toast";
import { downloadBlob, sharePngBlob } from "@/lib/cards/exportCard";
import { TreeFallback, TreeStatus } from "@/components/tree/TreeStage";
import { TreeActions, TreeToolbar } from "@/components/tree/TreeToolbar";
import { FormSection } from "@/components/form/FormSection";
import { RichSelect } from "@/components/ui/rich-select";
import { FocalPersonField } from "@/components/tree/FocalPersonField";
import { FilterDrawer } from "@/components/FilterDrawer";
import { usePersonFocus } from "@/hooks/usePersonFocus";
import {
  childrenOf,
  type RelationsIndex,
  type RelPerson,
} from "@/lib/relations";
import {
  customStepPx,
  parseStepPoints,
  stepPointsFor,
  type ServerStepPoints,
  type StepPoints,
} from "@/lib/ladder/themeLayout";
import { canEditClan, effectiveRole, useClanContext } from "@/hooks/useClanContext";
import { DESKTOP_QUERY, useMediaQuery } from "@/hooks/useMediaQuery";
import { sceneToPng } from "@/lib/ladder/exportScene";
import {
  buildLadder,
  type ClanCategory,
  defaultLadderSide,
  isMidLineTop,
  ladderLabel,
  LADDER_SIZE,
  type LadderSide,
  type LadderSlot,
} from "@/lib/ladder/ladder";
import { LadderHelp } from "@/pages/clan/LadderHelp";

/**
 * Bố cục hai phông nền. Toạ độ đo trên ảnh gốc (px): tâm vòng tròn của bậc thứ 1, 11 và 18 (bậc nào cũng có vòng tròn
 * riêng); các bậc giữa nội suy bậc hai vì khoảng cách bậc thang tăng dần về phía dưới (phối cảnh). `adultH` = chiều cao
 * người lớn (% khung).
 */
type Layout = {
  src: string;
  kind: "doc" | "ngang";
  ratio: string;
  size: readonly [number, number];
  pads: readonly (readonly [number, number])[];
  adultH: number;
  offset: readonly [number, number];
  belowExtra: number;
  plaqueW: number;
  twoLine: boolean;
  /** Bảng toạ độ bậc riêng của hình nền chủ đề (nếu có), xem lib/ladder/themeLayout. */
  custom?: StepPoints;
};

const LAYOUT = {
  wide: {
    src: "/bac-thang/phong-nen-ngang.webp",
    kind: "ngang",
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
    belowExtra: 2.5,
    plaqueW: 15,
    twoLine: true,
  },
  tall: {
    src: "/bac-thang/phong-nen-doc.webp",
    kind: "doc",
    ratio: "1500 / 2000",
    size: [1500, 2000],
    pads: [
      [245, 858],
      [772, 1322],
      [1212, 1684],
    ],
    adultH: 0.13,
    offset: [4, 2.5],
    belowExtra: 3.5,
    plaqueW: 24,
    twoLine: true,
  },
} satisfies Record<string, Layout>;

/** Tâm vòng tròn của bậc `slot` (0 = bậc đầu), dạng tỉ lệ khung. Nội suy Newton qua ba mốc đo. */
function stepPoint(L: Layout, slot: number): [number, number] {
  // Số thứ tự bậc trong phép đo. Phông ngang: bậc đầu có vòng tròn là bậc 1; phông dọc còn thêm một bậc vòng tròn phía trên (bậc 0).
  if (L.custom) {
    const c = customStepPx(L.custom, slot);
    if (c) return [c[0] / L.custom.size[0], c[1] / L.custom.size[1]];
  }
  const n = slot + (L.kind === "doc" ? 0 : 1);
  const [p1, p11, p18] = L.pads;
  const at = (i: 0 | 1) => {
    const d1 = (p11[i] - p1[i]) / 10;
    const c = (p18[i] - p1[i] - 17 * d1) / (17 * 7);
    return p1[i] + d1 * (n - 1) + c * (n - 1) * (n - 11);
  };
  // Hiệu chỉnh tay sau khi xem thử: bậc 1–5 lùi lên-trái một chút, bậc 10–18 dịch sang trái.
  let dx = 0;
  let dy = 0;
  if (L.kind === "doc") {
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
  const { clan, idx, options, focal, isLoading, error, refetch, params, setParam } =
    usePersonFocus("youngest");
  const picked = params.get("s");
  const side: LadderSide =
    picked === "ngoai" || picked === "noi"
      ? picked
      : idx && focal
        ? defaultLadderSide(idx, focal.id)
        : "noi";
  if (effectiveRole(clan) === null)
    return <Navigate to={`/clans/${clan.id}`} replace />;
  return (
    <div className="space-y-3">
      {(isLoading || !focal) && (
        <TreeFallback clanId={clan.id} canEdit={canEditClan(clan)} loading={isLoading} error={error} onRetry={() => void refetch()} />
      )}
      {idx && focal && (
        <LadderView
          idx={idx}
          focal={focal}
          options={options}
          side={side}
          onPick={(id) => setParam("p", id)}
          refresh={{ clanId: clan.id, cachedVersion: clan.data_version }}
          onSide={(sd) => setParam("s", sd)}
          genOffset={clan.generation_offset ?? 0}
          category={
            clan.kind === "historical"
              ? (clan.historical_category as ClanCategory | null)
              : null
          }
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
  genOffset = 0,
  category = null,
  refresh,
}: {
  category?: ClanCategory | null;
  genOffset?: number;
  idx: RelationsIndex;
  focal: RelPerson;
  options: { value: string; label: string }[];
  side: LadderSide;
  onPick: (id: string) => void;
  onSide: (side: LadderSide) => void;
  /** Nút làm mới trong ô chọn (trang công khai không có). */
  refresh?: { clanId: string; cachedVersion: number | null };
}) {
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [theme, setThemeState] = useState(() => {
    try {
      return localStorage.getItem(THEME_KEY) || "mac-dinh";
    } catch {
      return "mac-dinh";
    }
  });
  const setTheme = (v: string) => {
    setThemeState(v);
    try {
      localStorage.setItem(THEME_KEY, v);
    } catch {
      /* bỏ qua */
    }
  };
  const sceneRef = useRef<HTMLDivElement>(null);
  const toast = useToast();
  const [busy, setBusy] = useState<null | "save" | "share">(null);
  const wide = useMediaQuery("(min-width: 900px)");
  const { i18n } = useLingui();
  const backgroundsQuery = useQuery({
    queryKey: [...LADDER_BACKGROUNDS_KEY, "public"],
    queryFn: () => listLadderBackgrounds(true),
    staleTime: 60_000,
    retry: false,
  });
  const backgrounds = backgroundsQuery.isError
    ? undefined
    : backgroundsQuery.data;
  const themeOptions = backgrounds === undefined
    ? THEMES
    : [
        THEMES[0],
        ...backgrounds.map((row) => ({
          id: row.id,
          label: () => i18n.locale.startsWith("en")
            ? row.name_en || row.name_vi
            : row.name_vi,
        })),
      ];
  const displayedTheme = themeOptions.some((item) => item.id === theme)
    ? theme
    : "mac-dinh";
  const { data: serverPts } = useQuery({
    queryKey: LADDER_POINTS_QUERY_KEY,
    queryFn: () => fetchLadderStepPoints(),
    enabled: backgrounds === undefined,
    staleTime: 60_000,
  });
  const L = themedLayout(
    wide ? LAYOUT.wide : LAYOUT.tall,
    displayedTheme,
    backgrounds,
    serverPts,
  );
  const [only, setOnly] = useState(false); // chỉ xem con cháu
  // Người con đã chọn thuộc về người đang xem: đổi người thì về nhánh mặc định. "" = đã bỏ chọn.
  const [childPick, setChildPick] = useState<{ of: string; id: string } | null>(null);
  const childId = childPick?.of === focal.id ? childPick.id : null;
  const setChildId = (id: string) => setChildPick({ of: focal.id, id });
  const kids = useMemo(() => childrenOf(idx, focal.id), [idx, focal]);
  const slots = useMemo(
    () =>
      buildLadder(idx, focal.id, side, undefined, category, { only, childId }),
    [idx, focal, side, category, only, childId],
  );
  // Người con đang được đi theo (mặc định hoặc do người xem chọn).
  const branch = slots.find((x) => x.index === 10)?.person ?? null;
  /** Chụp khung bậc thang thành PNG (bỏ bảng Cách xem), độ rộng theo ảnh gốc để nét. */
  const makePng = async () => {
    const node = sceneRef.current;
    if (!node) throw new Error(t`Chưa có hình để xuất`);
    const blob = await sceneToPng(node, {
      width: L.size[0],
      glow: (img) =>
        img.dataset.self !== undefined ? { color: "#d6222f", blur: 4 } : null,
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
    <div className="space-y-2.5">
      {/* Máy tính: nút nằm ngoài như các tab cây khác; điện thoại: trong ngăn Tuỳ chọn. */}
      <TreeToolbar
        actions={
          <TreeActions className="hidden sm:flex">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busy !== null}
          onClick={() => run("save")}
        >
          <IconDownload className="size-4" />
          {busy === "save" ? t`Đang tạo hình…` : t`Tải hình`}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busy !== null}
          onClick={() => run("share")}
        >
          <IconShare2 className="size-4" />
          {busy === "share" ? t`Đang tạo hình…` : t`Chia sẻ`}
        </Button>
          </TreeActions>
        }
      >
          <FocalPersonField
            id="bac-thang-person"
            value={focal.id}
            options={options}
            onChange={(v) => onPick(v)}
            refresh={refresh}
            panel={{ open: optionsOpen, onClick: () => setOptionsOpen(true) }}
          />
      </TreeToolbar>
      <TreeStatus>
        <span className="min-w-0">
          {t`Tổ tiên đi lên, con cháu đi xuống từ người đang chọn.`}
          {kids.length > 0 && (
            <>
              {" "}
              <button
                type="button"
                className="text-primary underline underline-offset-2"
                aria-haspopup="dialog"
                onClick={() => setOptionsOpen(true)}
              >
                {t`Chọn nhánh con cháu`}
              </button>
            </>
          )}
        </span>
      </TreeStatus>
      {slots.some((x) => x.moreAbove) && (
        <p className="text-xs text-muted-foreground">
          <Trans>
            Bậc thang hiện tối đa 17 đời tổ tiên gần nhất. Dấu ▲ là người còn tổ
            tiên cao hơn nữa — chọn người đó để xem tiếp lên trên.
          </Trans>
        </p>
      )}
      <Scene
        slots={slots}
        side={side}
        L={L}
        exportRef={sceneRef}
        genOffset={genOffset}
        bgSrc={L.src}
      />
      <FilterDrawer
        open={optionsOpen}
        onClose={() => setOptionsOpen(false)}
        title={t`Tuỳ chọn bậc thang`}
        presentation="popover"
        noFooter={desktop}
        footer={
          desktop ? undefined : (
            <>
              <Button type="button" variant="outline" disabled={busy !== null} onClick={() => run("save")}>
                <IconDownload className="size-[18px]" />
                {busy === "save" ? t`Đang tạo hình…` : t`Tải hình`}
              </Button>
              <Button type="button" disabled={busy !== null} onClick={() => run("share")}>
                <IconShare2 className="size-[18px]" />
                {busy === "share" ? t`Đang tạo hình…` : t`Chia sẻ`}
              </Button>
            </>
          )
        }
      >
        <FormSection>
          <RichSelect
            variant="row"
            id="bac-thang-side"
            label={t`Đi lên theo`}
            ariaLabel={t`Đi lên theo`}
            icon={<IconChevronsUp />}
            value={only ? "none" : side}
            onChange={(value) => {
              setOnly(value === "none");
              if (value !== "none") onSide(value);
            }}
            options={[
              { value: "noi", label: t`Bên nội (theo cha)` },
              { value: "ngoai", label: t`Bên ngoại (theo mẹ)` },
              { value: "none", label: t`Không đi lên (chỉ xem con cháu)` },
            ]}
          />
          {kids.length > 0 && (
            <RichSelect
              variant="row"
              id="bac-thang-child"
              label={t`Đi xuống theo`}
              ariaLabel={t`Đi xuống theo`}
              icon={<IconChevronsDown />}
              value={branch?.id ?? ""}
              onChange={(v) => setChildId(v)}
              options={[
                // Cùng dòng chọn người (ảnh, đời, năm sinh) như ô chọn người ở trên.
                ...kids.map(({ person }) => options.find((o) => o.value === person.id) ?? { value: person.id, label: person.full_name }),
              ]}
              searchable="always"
              // × bỏ chọn: ô trống và bậc thang không đi xuống nữa.
              onClear={branch ? () => setChildId("") : undefined}
              placeholder={t`Chọn người con`}
              searchPlaceholder={t`Gõ tên để tìm (không cần dấu)`}
            />
          )}
          <RichSelect
            variant="row"
            id="bac-thang-theme"
            label={t`Hình nền`}
            ariaLabel={t`Hình nền`}
            icon={<IconSparkles />}
            value={displayedTheme}
            onChange={(v) => setTheme(v)}
            options={themeOptions.map((x) => ({ value: x.id, label: x.label() }))}
          />
        </FormSection>
        {kids.length === 0 && (
          <p className="text-[15px] text-muted-foreground">{t`Người này chưa được ghi con.`}</p>
        )}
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
  genOffset,
  bgSrc,
}: {
  bgSrc: string;
  genOffset: number;
  exportRef: React.RefObject<HTMLDivElement>;
  slots: LadderSlot[];
  side: LadderSide;
  L: Layout;
}) {
  // Người có tên xếp liền nhau từ bậc số 1 (bậc nào chưa có người thì bỏ qua, không chừa chỗ trống).
  // Người đang rê chuột (hoặc chạm): hình được tô viền, biển và đường nối sáng lên.
  const [hot, setHot] = useState<number | null>(null);
  const shown: Placed[] = slots
    .filter((x) => !x.empty)
    .slice(0, LADDER_SIZE)
    .map((x, pos) => ({ ...x, pos }));
  const wrap = useRef<HTMLDivElement>(null);
  const [nativeFull, setNativeFull] = useState(false);
  // Safari trên iPhone không cho một khối trang vào toàn màn hình: phủ kín màn hình bằng CSS thay vào.
  const [cssFull, setCssFull] = useState(false);
  const full = nativeFull || cssFull;
  useEffect(() => {
    const on = () => setNativeFull(document.fullscreenElement === wrap.current);
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);
  useEffect(() => {
    if (!cssFull) return;
    const releaseScroll = lockBodyScroll();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setCssFull(false);
    window.addEventListener("keydown", onKey);
    return () => {
      releaseScroll();
      window.removeEventListener("keydown", onKey);
    };
  }, [cssFull]);
  const toggleFull = () => {
    if (cssFull) return setCssFull(false);
    if (nativeFull) return void document.exitFullscreen();
    const el = wrap.current;
    if (el?.requestFullscreen)
      el.requestFullscreen().catch(() => setCssFull(true));
    else setCssFull(true);
  };
  const [rw, rh] = L.ratio.split("/").map((n) => Number(n.trim()));
  const scrollRef = useRef<HTMLDivElement>(null);
  // Máy tính: khung cao ngang menu trái, hình phóng vừa kín khung (cắt bớt hai mép, kéo ngang để xem).
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const [fill, setFill] = useState({ k: 1, height: 0 });
  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el || !desktop || full) return setFill({ k: 1, height: 0 });
    const fit = () => {
      // Đáy khung cách mép màn 8px như menu trái; trừ thêm 2px viền.
      const height = window.innerHeight - Math.round(el.getBoundingClientRect().top + window.scrollY) - 10;
      // Quá 1,3 lần thì cắt mất nhiều hình quá: dừng ở đó.
      const k = el.clientWidth ? Math.min(1.3, Math.max(1, height / ((el.clientWidth * rh) / rw))) : 1;
      setFill({ k, height: k > 1 ? height : 0 });
    };
    fit();
    window.addEventListener("resize", fit);
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
    observer?.observe(el);
    return () => {
      window.removeEventListener("resize", fit);
      observer?.disconnect();
    };
  }, [desktop, full, rw, rh]);
  // Phóng to / thu nhỏ để xem rõ trên điện thoại: khung cuộn được, hình nở theo `zoom` (các cỡ trong hình đều theo
  // đơn vị khung nên co giãn cùng nhau). Hai ngón chụm/mở; hai nút +/−; kéo một ngón để di chuyển.
  const [zoom, setZoom] = useState(1);
  const zoomRef = useRef(1);
  zoomRef.current = zoom;
  /** Điểm cần giữ nguyên dưới ngón tay / tâm khung khi đổi cỡ (tỉ lệ trong nội dung + vị trí trong khung nhìn). */
  const pending = useRef<{
    fx: number;
    fy: number;
    cx: number;
    cy: number;
  } | null>(null);
  const pinch = useRef<{ d: number; z: number } | null>(null);
  /** Trọng tâm nhóm nhân vật (tỉ lệ khung): nút +/− phóng quanh đây để nhân vật luôn nằm giữa khung nhìn. */
  const crowd = shown.length
    ? shown
        .map((x) => stepPoint(L, x.pos))
        .reduce<[number, number]>(
          (a, [x, y]) => [a[0] + x / shown.length, a[1] + y / shown.length],
          [0, 0],
        )
    : ([0.5, 0.5] as [number, number]);
  // Cắt hai mép thì cuộn sẵn tới chỗ có người.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el && fill.k > 1) el.scrollLeft = crowd[0] * el.scrollWidth - el.clientWidth / 2;
  }, [fill.k, crowd[0]]);
  const applyZoom = (z: number, cx?: number, cy?: number) => {
    const el = scrollRef.current;
    const nz = Math.max(1, Math.min(4, Math.round(z * 100) / 100));
    if (!el || nz === zoomRef.current) return;
    if (cx === undefined || cy === undefined) {
      // Nút +/−: đặt trọng tâm nhóm nhân vật vào giữa khung nhìn.
      pending.current = {
        fx: crowd[0],
        fy: crowd[1],
        cx: el.clientWidth / 2,
        cy: el.clientHeight / 2,
      };
    } else {
      pending.current = {
        fx: (el.scrollLeft + cx) / el.scrollWidth,
        fy: (el.scrollTop + cy) / el.scrollHeight,
        cx,
        cy,
      };
    }
    // Con lăn bắn nhiều nhịp trước khi kịp vẽ lại: nhịp sau phải tính tiếp từ mức vừa đặt.
    zoomRef.current = nz;
    setZoom(nz);
  };
  const applyZoomRef = useRef(applyZoom);
  applyZoomRef.current = applyZoom;
  // Máy tính: bấm vào hình để "cầm" lấy nó, khi đó con lăn phóng to / thu nhỏ quanh con trỏ. Chưa bấm thì con lăn vẫn
  // cuộn trang như thường; bấm ra ngoài hoặc Esc để thả.
  const [focused, setFocused] = useState(false);
  const wheelZooms = focused || full;
  useEffect(() => {
    if (!focused) return;
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setFocused(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFocused(false);
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [focused]);
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !wheelZooms) return;
    // Gắn tay với passive: false, vì onWheel của React không chặn được trang cuộn.
    const onWheel = (e: WheelEvent) => {
      // Đã thu hết cỡ mà còn lăn xuống: trả con lăn lại cho trang.
      if (e.deltaY > 0 && zoomRef.current <= 1) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
      applyZoomRef.current(
        zoomRef.current * Math.exp(-delta * 0.0015),
        e.clientX - r.left,
        e.clientY - r.top,
      );
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [wheelZooms]);
  // Kéo chuột để di chuyển khi đã phóng to (cảm ứng thì trình duyệt tự cuộn).
  const pan = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  useLayoutEffect(() => {
    const el = scrollRef.current;
    const p = pending.current;
    if (!el || !p) return;
    el.scrollLeft = p.fx * el.scrollWidth - p.cx;
    el.scrollTop = p.fy * el.scrollHeight - p.cy;
    pending.current = null;
  }, [zoom]);
  const touchDist = (e: React.TouchEvent) =>
    Math.hypot(
      e.touches[0].clientX - e.touches[1].clientX,
      e.touches[0].clientY - e.touches[1].clientY,
    );
  return (
    <div
      ref={wrap}
      data-stage=""
      className={`isolate flex items-center justify-center ${
        cssFull
          ? "fixed inset-x-0 top-0 z-[200] !m-0 bg-background"
          : "relative mx-auto !mt-2 lg:min-h-[calc(100dvh-var(--stage-top,208px)-8px)] lg:overflow-hidden lg:rounded-[24px] lg:border lg:border-border lg:bg-card"
      }`}
      style={
        full
          ? {
              width: "100vw",
              height: "100dvh",
              // iPhone tai thỏ: chừa vùng trên / dưới để nút không nằm dưới thanh trạng thái.
              borderTop: "env(safe-area-inset-top) solid transparent",
              borderBottom: "env(safe-area-inset-bottom) solid transparent",
            }
          : undefined
      }
    >
      <TreeControls
        className="z-[100]"
        fullscreen={full}
        onToggleFullscreen={toggleFull}
        onZoomIn={() => applyZoom(zoom + 0.5)}
        onZoomOut={() => applyZoom(zoom - 0.5)}
        zoomInDisabled={zoom >= 4}
        zoomOutDisabled={zoom <= 1}
      />
      <LadderHelp />
      <div
        ref={scrollRef}
        className={`overflow-auto rounded-md [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
          focused && !full ? "ring-2 ring-primary" : ""
        } ${zoom > 1 ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"}`}
        onPointerDown={(e) => {
          if (e.pointerType !== "mouse" || e.button !== 0) return;
          setFocused(true);
          pan.current = { x: e.clientX, y: e.clientY, moved: false };
        }}
        onPointerMove={(e) => {
          const p = pan.current;
          const el = scrollRef.current;
          if (!p || !el || !(e.buttons & 1)) return;
          const dx = e.clientX - p.x;
          const dy = e.clientY - p.y;
          // Run tay vài px vẫn là bấm, không phải kéo.
          if (!p.moved && Math.hypot(dx, dy) < 4) return;
          if (!p.moved) e.currentTarget.setPointerCapture(e.pointerId);
          el.scrollLeft -= dx;
          el.scrollTop -= dy;
          pan.current = { x: e.clientX, y: e.clientY, moved: true };
        }}
        onClickCapture={(e) => {
          // Vừa kéo xong thì không tính là bấm vào người.
          if (pan.current?.moved) e.stopPropagation();
          pan.current = null;
        }}
        style={{
          aspectRatio: fill.height ? undefined : L.ratio,
          height: fill.height || undefined,
          width: full ? `min(100vw, calc(100dvh * ${rw / rh}))` : "100%",
          touchAction: "pan-x pan-y",
        }}
        onTouchStart={(e) => {
          if (e.touches.length === 2)
            pinch.current = { d: touchDist(e), z: zoomRef.current };
        }}
        onTouchMove={(e) => {
          if (e.touches.length !== 2 || !pinch.current) return;
          const el = scrollRef.current;
          if (!el) return;
          const r = el.getBoundingClientRect();
          applyZoom(
            pinch.current.z * (touchDist(e) / pinch.current.d),
            (e.touches[0].clientX + e.touches[1].clientX) / 2 - r.left,
            (e.touches[0].clientY + e.touches[1].clientY) / 2 - r.top,
          );
        }}
        onTouchEnd={() => {
          pinch.current = null;
        }}
      >
        <div
          ref={exportRef}
          className="relative overflow-hidden rounded-md"
          style={{
            aspectRatio: L.ratio,
            containerType: "size",
            width: `${zoom * fill.k * 100}%`,
          }}
        >
          <img
            crossOrigin="anonymous"
            src={bgSrc}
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
                  data-self={s.index === 9 ? "" : undefined}
                  className="absolute max-w-none select-none"
                  style={{
                    height: `${L.adultH * s.scale * 100}cqh`,
                    transform: "translate(-50%, -92%)",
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
              const g = plaqueGeom(L, s, zoom);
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
            const g = plaqueGeom(L, s, zoom);
            return (
              <div
                key={`l${s.index}`}
                className="absolute"
                style={{
                  left: `${g.px}%`,
                  top: `${g.py}%`,
                  transform: g.above
                    ? "translateY(-50%)"
                    : `translate(max(-100%, ${1 - g.px}cqw), -50%)`,
                  zIndex: 50,
                }}
              >
                <Plaque
                  slot={s}
                  side={side}
                  twoLine={L.twoLine}
                  plaqueW={L.plaqueW}
                  hot={hot === s.index}
                  genOffset={genOffset}
                  viaDaughter={
                    slots.find((x) => x.index === 10)?.person?.gender === "F"
                  }
                />
              </div>
            );
          })}
        </div>
      </div>
      <LadderGuide />
    </div>
  );
}

const GUIDE_KEY = "family-tree:tree-guide:bac-thang";

/** Bảng "Cách xem" nổi ở góc dưới-trái hình, cùng kiểu và cùng cách nhớ ẩn/hiện với màn hình cây. */
function LadderGuide() {
  const [open, setOpen] = useState<boolean>(() => {
    try {
      const v = localStorage.getItem(GUIDE_KEY);
      // Chưa từng chọn thì thu gọn (bảng che hình).
      return v === "1";
    } catch {
      return false;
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
        className="pointer-events-auto absolute bottom-2.5 right-2.5 z-[60] inline-flex size-10 items-center justify-center rounded-full border bg-card hover:bg-soft"
        aria-label={t`Hiện hướng dẫn`}
        title={t`Hiện hướng dẫn`}
      >
        <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-current text-xs font-bold">
          ?
        </span>
      </button>
    );
  return (
    <div
      data-no-export
      className="pointer-events-none absolute bottom-[60px] right-2.5 z-[60] max-w-[16rem] space-y-1 rounded-lg border border-border bg-background/85 px-3 py-2 text-xs text-muted-foreground shadow-sm backdrop-blur"
    >
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="font-medium text-foreground">{t`Cách xem`}</span>
        <button
          type="button"
          onClick={() => set(false)}
          className="pointer-events-auto -mr-1 -mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:bg-soft hover:text-foreground"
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
      <div className="hidden sm:block">
        <b className="text-foreground">{t`Bấm vào hình rồi lăn chuột`}</b>{" "}
        {t`— phóng to / thu nhỏ, kéo để di chuyển`}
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

/** Phông nền chủ đề: cùng bậc thang với phông gốc, đổi khung cảnh hai bên (ghép bằng scripts/bac-thang-compose.mjs, file ở public/bac-thang/nen). */
export const THEMES: { id: string; label: () => string }[] = [
  { id: "mac-dinh", label: () => t`Mặc định (làng quê Bắc Bộ)` },
  { id: "muagat", label: () => t`Đồng quê mùa gặt` },
  { id: "mientay", label: () => t`Miền Tây sông nước` },
  { id: "tayboc", label: () => t`Tây Bắc ruộng bậc thang` },
  { id: "tayguyen", label: () => t`Tây Nguyên` },
  { id: "bien", label: () => t`Làng chài miền Trung` },
  { id: "hue", label: () => t`Cố đô Huế` },
  { id: "tet", label: () => t`Làng quê ngày Tết` },
  { id: "noel", label: () => t`Noel` },
  { id: "ongtao", label: () => t`Ông Công Ông Táo` },
  { id: "vulan", label: () => t`Vu Lan báo hiếu` },
];
const THEME_KEY = "family-tree:bac-thang:nen";
/** Layout đã áp chủ đề: đổi ảnh nền và (nếu ảnh có bảng toạ độ bậc riêng) dùng bảng đó thay cho cách tính của phông gốc. */
const themedLayout = (
  L: Layout,
  theme: string,
  backgrounds: LadderBackground[] | undefined,
  server?: ServerStepPoints,
): Layout => {
  if (theme === "mac-dinh") return L;
  const kind = L.kind;
  if (backgrounds !== undefined) {
    const row = backgrounds.find((item) => item.id === theme);
    const image = row?.[`image_${kind}`];
    if (!image) return L;
    const custom = parseStepPoints(row?.[`points_${kind}`]);
    return {
      ...L,
      src: ladderImageUrl(image),
      adultH: custom?.adultH ?? L.adultH,
      custom,
    };
  }
  const custom = stepPointsFor(theme, kind, server);
  return {
    ...L,
    src: `/bac-thang/nen/${theme}-${kind}.webp`,
    adultH: custom?.adultH ?? L.adultH,
    custom,
  };
};

type Placed = LadderSlot & { pos: number };

/** Điểm đầu người (hx, hy) và điểm gắn biển gỗ (px, py), đều theo % khung. Biển nằm phía trên bên phải, chừa chỗ cho chữ. */
function plaqueGeom(L: Layout, s: Placed, zoom: number) {
  const [x, y] = stepPoint(L, s.pos);
  const above = s.pos % 2 === 0;
  const hx = x * 100;
  // Biển tên giữ cỡ chữ gần như cố định khi phóng to, nên độ lệch (tính theo % khung) phải chia cho mức phóng;
  // không thì khung nở ra là biển trôi xa khỏi người.
  const dx = L.offset[0] / zoom;
  const dy = L.offset[1] / zoom;
  const plaqueW = L.plaqueW / zoom;
  // Xen kẽ: bậc chẵn đặt biển trên đầu (lên-phải), bậc lẻ đặt dưới chân (xuống-trái). Cả hai dùng cùng độ lệch
  // nên mọi đường nối song song, cùng một độ dốc.
  if (above) {
    const hy = y * 100 - L.adultH * s.scale * 92;
    return {
      above,
      hx,
      hy,
      // Kẹp vào khung: biển (rộng tối đa plaqueW %) không tràn mép phải.
      px: Math.min(hx + dx, 99 - plaqueW),
      py: hy - dy,
    };
  }
  const hy = y * 100;
  // Biển nằm bên trái điểm gắn. Không kẹp theo bề rộng tối đa (biển tên ngắn sẽ bị đẩy xa mép trái); việc giữ biển
  // không tràn mép làm ở CSS theo đúng bề rộng thật của nó (xem `transform` của biển).
  return {
    above,
    hx,
    hy,
    px: Math.max(hx - dx, 3),
    py: hy + dy + L.belowExtra / zoom, // thêm khoảng cách để biển dưới chân không đè lên hình
  };
}

/** Biển gỗ khắc: nền gỗ nâu, viền vàng đồng; một dòng "Bậc  Tên · năm sinh". */
function Plaque({
  slot,
  side,
  twoLine,
  plaqueW,
  hot,
  genOffset,
  viaDaughter,
}: {
  viaDaughter: boolean;
  genOffset: number;
  hot: boolean;
  slot: LadderSlot;
  side: LadderSide;
  twoLine: boolean;
  plaqueW: number;
}) {
  const self = slot.index === 9;
  const maternal = slot.index === 11 && viaDaughter;
  const child = slot.index === 10 && slot.person;
  const title = self
    ? t`Đang chọn`
    : child
      ? slot.person?.gender === "F"
        ? t`Con gái`
        : t`Con trai`
      : maternal
        ? t`Cháu ngoại`
        : isMidLineTop(slot, genOffset)
          ? t`Tiên tổ`
          : ladderLabel(slot.index, side);
  const gen = slot.person?.generation;
  const name = slot.person?.full_name ?? t`Chưa rõ`;
  const genText = gen != null ? t`Đời ${gen - genOffset}` : "";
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
      <div style={{ color: "#ffd878", fontWeight: 700 }}>
        {title}
        {genText ? ` · ${genText}` : ""}
        {slot.moreAbove ? " ▲" : ""}
      </div>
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
