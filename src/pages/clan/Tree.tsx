import { CheckControl } from "@/components/ui/check-control";
import { EmptyTreeActions } from "@/components/EmptyTreeActions";
import { drawPersonRole } from "@/lib/tree/personRoleCard";
import { isPersonRole } from "@/lib/personRoles";
import { lockBodyScroll } from "@/lib/scrollLock";
import { useTreeExpansion } from "@/lib/tree/expandView";
import { redrawInPlace, toggledId } from "@/lib/tree/inPlace";
import { applyMoreBadge } from "@/lib/tree/moreBadge";
import {
  fitTspan,
  TALL_EXTRA_LINE,
  tallChipShift,
  tallNameLines,
  wrapTallExtra,
} from "@/lib/tree/tallCard";
import { currentIntlTag } from "@/lib/i18n";
import { useQuery } from "@tanstack/react-query";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { avatarFrameSvg, PersonAvatar } from "@/components/PersonAvatar";
import { useNavigate, useSearchParams } from "react-router-dom";

import {
  IconDownload,
  IconSliders,
  IconChevronDown,
  IconGrid,
  IconCube,
  IconFileTree,
  IconCompass,
  IconList,
  IconLayers,
  IconMaximize,
  IconOverview,
  IconMinimize,
  IconPencil,
  IconPlus,
  IconTree,
  IconUser,
  IconUsers,
  IconUserPlus,
  IconX,
} from "@/components/icons";
import { FullscreenHint } from "@/components/tree/FullscreenHint";
import { MiniMapToggle } from "@/components/tree/MiniMapToggle";
import { SHOW_2D_IMAGE_EXPORT } from "@/components/tree/TreeControls";
import { FilterDrawer } from "@/components/FilterDrawer";
import { usePanel } from "@/components/panel/usePanel";
import { PersonActionDialog } from "@/components/tree/PersonActionDialog";
import type { Tree3DApi } from "@/components/Tree3DView";
import { SidePanel } from "@/components/SidePanel";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { PanelActionBar } from "@/components/ui/form-actions";
import { PageGuide } from "@/components/PageGuide";
import { PageHeader } from "@/components/PageHeader";
import { CardCapNote } from "@/components/tree/CardCapNote";
import { F3MiniMap } from "@/components/tree/F3MiniMap";
import { TreeBackdrop } from "@/components/tree/TreeBackdrop";
import { TreeGuide } from "@/components/tree/TreeGuide";
import { TreeOptionsPanel } from "@/components/tree/TreeOptionsPanel";
import { applyCardColor, cardRole, linkColor } from "@/lib/tree/cardColors";
import {
  ORIENTATION_KEY,
  readSavedDepth,
  writeSaved,
} from "@/lib/tree/savedTreeOptions";
import { useFanPrefs } from "@/lib/tree/useFanPrefs";
import { useTreeViewPrefs } from "@/lib/tree/viewPrefs";
import { nameFontFamily as fontFamilyOf } from "@/lib/tree/nameFonts";
import { MemoryRoomCtaButton } from "@/components/MemoryRoomCta";
import { RefreshButton } from "@/components/RefreshButton";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import {
  BOOK_WATERMARKS,
  type BookWatermarkId,
} from "@/lib/pdf/bookWatermarks";
import {
  BOOK_BANNERS,
  bannerSrc,
  type BookBannerId,
} from "@/lib/pdf/bookBanners";

// Lazy — kéo cả three.js + 3d-force-graph ra chunk riêng, chỉ tải khi bật 3D.
// Cây thư mục nhẹ (không kéo three.js) nhưng vẫn tách chunk cho đồng bộ.
const TreeFolderView = lazy(() =>
  import("@/components/TreeFolderView").then((m) => ({
    default: m.TreeFolderView,
  })),
);
const FanChartView = lazy(() =>
  import("@/components/tree/FanChartView").then((m) => ({
    default: m.FanChartView,
  })),
);
const Tree3DView = lazy(() =>
  import("@/components/Tree3DView").then((m) => ({ default: m.Tree3DView })),
);
import { Select } from "@/components/ui/select";
import { zoomF3 } from "@/lib/tree/zoomF3";
import {
  TAB_BAR_IN_FRAME,
  TabFrame,
  UnderlineTabs,
} from "@/components/ui/underline-tabs";
import { PersonSelect } from "@/components/PersonSelect";
import { BacThangContent } from "@/pages/clan/BacThang";
import type { TreeMode } from "@/components/tree/TreeOptionsPanel";

/** Các tab của trang Cây: bốn kiểu vẽ cây + Bậc thang. */
type PageMode = TreeMode | "ladder";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { listClanMembers } from "@/lib/queries/members";
import {
  canEditClan,
  effectiveRole,
  useClanContext,
} from "@/hooks/useClanContext";
import {
  addInlawGhosts,
  addUnknownBranch,
  genderAvatar,
  pickDefaultFocal,
  toFamilyChart,
} from "@/lib/familyChartAdapter";
import { getSignedPhotoUrlMap, PHOTO_URL_STALE_MS } from "@/lib/photoUpload";
import { queryKeys } from "@/lib/queries/keys";
import {
  getInlawGhostSpouses,
  listLinksForClan,
  linkTypeFromSide,
  listLinksForPerson,
} from "@/lib/queries/person-links";
import { InlawFamilyCard } from "@/components/InlawFamilyCard";
import { QuickAddSheet } from "@/components/QuickAddSheet";
import { RelationSheet } from "@/components/RelationSheet";
import { ShareTreeButton } from "@/components/ShareTreeButton";
import { EditPersonForm } from "@/pages/clan/EditPerson";
import { LineageContent } from "@/pages/clan/MyLineage";
import { track } from "@/lib/analytics";
import { bloodlineIds } from "@/lib/bloodline";
import { paternalTreeData } from "@/lib/tree/paternal";
import type { ClanDetail } from "@/lib/queries/clan-detail";
import { getTreeData } from "@/lib/queries/tree";

import "family-chart/styles/family-chart.css";

import { exportStageLabel } from "@/lib/pdf/exportStageLabel";
import { Trans } from "@lingui/react/macro";
import { t, msg } from "@lingui/core/macro";
import { lazyMessages } from "@/lib/i18n/lazy";
interface F3Chart {
  setCardYSpacing: (n: number) => F3Chart;
  setCardXSpacing: (n: number) => F3Chart;
  setOrientationHorizontal?: () => F3Chart;
  setOrientationVertical?: () => F3Chart;
  // Giới hạn số đời hiển thị tính từ node tâm (xuống dưới = progeny,
  // lên trên = ancestry). Không gọi = hiện tất cả.
  setProgenyDepth?: (n: number) => F3Chart;
  setAncestryDepth?: (n: number) => F3Chart;
  setTransitionTime: (n: number) => F3Chart;
  setSingleParentEmptyCard: (b: boolean, opts?: { label?: string }) => F3Chart;
  updateTree: (opts: {
    initial?: boolean;
    tree_position?: "fit" | "main_to_middle" | "inherit";
    scale?: number;
    transition_time?: number;
  }) => void;
  updateData: (data: unknown) => unknown;
  updateMainId?: (id: string) => void;
  // setCardSvg / setCardHtml return a NEW Card instance (CardSvg /
  // CardHtml), not the Chart. Configuration like setCardDisplay,
  // setCardDim etc. lives on that returned instance — calling them
  // on the Chart silently no-ops (which is what was hiding the card
  // text before).
  setCardSvg?: () => F3Card;
  setCardHtml?: () => F3Card;
}

interface F3Card {
  setCardDisplay: (lines: (CardDisplayFn | string | string[])[]) => F3Card;
  setCardDim: (dim: {
    w?: number;
    h?: number;
    img_w?: number;
    img_h?: number;
    img_x?: number;
    img_y?: number;
    text_x?: number;
    text_y?: number;
  }) => F3Card;
  setCardImageField?: (field: string) => F3Card;
  setOnCardUpdate: (fn: OnCardUpdateFn) => F3Card;
  setOnCardClick: (
    fn: (
      e: unknown,
      d: { data?: { id?: string; data?: Record<string, unknown> } },
    ) => void,
  ) => F3Card;
}

type OnCardUpdateFn = (this: SVGGElement, d: { data?: DatumNode }) => void;

/**
 * Shape that family-chart's display function receives — the whole
 * datum {id, data, rels}, not just the inner field bag. The library
 * does `cd(d.data)` where `d` is the d3 node, so `d.data` is our
 * outer datum and `d.data.data` is the field bag.
 */
interface DatumNode {
  id?: string;
  data?: Record<string, unknown>;
  rels?: unknown;
}
type CardDisplayFn = (d: DatumNode) => string;

// Lazy import — family-chart pulls in d3 (big), don't ship to login bundle.
let f3Module: typeof import("family-chart") | null = null;
async function loadF3(): Promise<typeof import("family-chart")> {
  if (!f3Module) f3Module = await import("family-chart");
  return f3Module;
}

type Orientation = "vertical" | "horizontal";

/** Viết hoa chữ đầu mỗi tiếng của tên: "lê  thị hà" → "Lê Thị Hà" (cả sau "(" và "-"). */
function titleCaseName(name: string): string {
  return name
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("vi")
    .replace(
      /(^|[\s(\-])(\p{L})/gu,
      (_m, pre: string, ch: string) => pre + ch.toLocaleUpperCase("vi"),
    );
}

function readOrientation(): Orientation {
  try {
    return localStorage.getItem(ORIENTATION_KEY) === "horizontal"
      ? "horizontal"
      : "vertical";
  } catch {
    return "vertical";
  }
}

/**
 * Số đời hiển thị quanh người làm tâm. 0 = "tất cả". Nhớ lựa chọn lần trước theo từng dòng họ; họ lớn không làm đứng máy
 * vì cây còn bị trần số thẻ (lib/tree/expandView).
 */
const DEPTH_OPTIONS = [3, 4, 5, 8, 0] as const;
type TreeDepth = (typeof DEPTH_OPTIONS)[number];
const FALLBACK_DEPTH: TreeDepth = 8;

/**
 * Vị trí chữ số trong ô "Đời" sao cho NÉT CHỮ (không phải khung chữ) nằm đúng giữa ô: các chữ số có độ cao / lề trái khác nhau
 * nên căn giữa theo khung chữ (text-anchor middle + dominant-baseline central) vẫn lệch.
 */
let badgeCtx: CanvasRenderingContext2D | null | undefined;
function badgeTextPos(
  text: string,
  cx: number,
  cy: number,
): { x: number; y: number } {
  try {
    if (badgeCtx === undefined)
      badgeCtx = document.createElement("canvas").getContext("2d");
    if (badgeCtx) {
      badgeCtx.font = `700 11px "Be Vietnam Pro", system-ui, sans-serif`;
      const m = badgeCtx.measureText(text);
      return {
        x: cx - (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2,
        y: cy + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2,
      };
    }
  } catch {
    /* dùng căn giữa mặc định bên dưới */
  }
  return { x: cx - 3, y: cy + 4 };
}

/**
 * Nhớ vị trí đang xem trên cây (zoom + kéo) để sau khi sửa một người rồi lưu / quay lại, màn hình vẫn ở chỗ người đó
 * thay vì nhảy về thuỷ tổ. Cây dựng lại khi dữ liệu đổi; tránh phụ thuộc vào cùng một lần gắn component nên lưu sessionStorage.
 * `sig` gom những thứ quyết định bố cục (tâm, hướng, kiểu thẻ…): đổi một trong số đó thì không khôi phục.
 */
type ViewSnap = { sig: string; k: number; x: number; y: number; t: number };
const VIEW_TTL_MS = 30 * 60 * 1000;
const viewSnapKey = (clanId: string) => `family-tree:tree-view:${clanId}`;
function readViewSnap(clanId: string, sig: string): ViewSnap | null {
  try {
    const v = JSON.parse(
      sessionStorage.getItem(viewSnapKey(clanId)) || "null",
    ) as ViewSnap | null;
    if (!v || v.sig !== sig || Date.now() - v.t > VIEW_TTL_MS) return null;
    return Number.isFinite(v.k) && Number.isFinite(v.x) && Number.isFinite(v.y)
      ? v
      : null;
  } catch {
    return null;
  }
}
function writeViewSnap(clanId: string, snap: ViewSnap) {
  try {
    sessionStorage.setItem(viewSnapKey(clanId), JSON.stringify(snap));
  } catch {
    /* bỏ qua */
  }
}
/** Phép biến đổi zoom hiện tại của SVG cây (d3-zoom lưu ở thuộc tính __zoom). */
function readZoom(
  node: HTMLElement,
): { k: number; x: number; y: number } | null {
  const svgEl = node.querySelector("svg.main_svg") as
    (SVGSVGElement & { __zoomObj?: unknown }) | null;
  if (!svgEl) return null;
  const listener = (svgEl.__zoomObj ? svgEl : svgEl.parentElement) as
    (Element & { __zoom?: { k: number; x: number; y: number } }) | null;
  const z = listener?.__zoom;
  return z ? { k: z.k, x: z.x, y: z.y } : null;
}

export default function Tree() {
  const { clan } = useClanContext();
  const canEdit = canEditClan(clan);
  const clanId = clan.id;
  const { user } = useAuth();
  const userId = user?.id ?? "";
  // Chế độ xem: "tree" (cả cây) | "lineage" (đường trực hệ của tôi).
  // Lưu ở URL (?view=lineage) để chia sẻ được + route cũ /my-lineage
  // chuyển hướng sang đây. Chỉ thành viên mới có chế độ trực hệ.
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const isMember = effectiveRole(clan) !== null;
  const view: "tree" | "lineage" =
    isMember && searchParams.get("view") === "lineage" ? "lineage" : "tree";
  const setView = (v: "tree" | "lineage") =>
    setSearchParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        if (v === "lineage") p.set("view", "lineage");
        else p.delete("view");
        return p;
      },
      { replace: true },
    );
  // Chế độ hiển thị: "2d" (family-chart) | "3d" (3d-force-graph). Lưu ở URL.
  const modeParam = searchParams.get("mode");
  const mode: PageMode =
    modeParam === "3d"
      ? "3d"
      : modeParam === "folder"
        ? "folder"
        : modeParam === "fan"
          ? "fan"
          : modeParam === "ladder" && isMember
            ? "ladder"
            : "2d";
  const setMode = (m: PageMode) => {
    if (m === "3d") track("tree_3d_opened");
    setSearchParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        if (m !== "2d") p.set("mode", m);
        else p.delete("mode");
        return p;
      },
      { replace: true },
    );
  };
  // Đo lượt mở trang cây (một lần mỗi lần vào trang).
  useEffect(() => {
    track("tree_viewed");
  }, []);
  const containerRef = useRef<HTMLDivElement>(null);
  const treeWrapRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<F3Chart | null>(null);
  // Xem cây toàn màn hình bằng OVERLAY CSS (fixed inset-0) — KHÔNG dùng
  // Fullscreen API vì iOS Safari không cho fullscreen phần tử thường
  // (chỉ <video>). Cách này chạy đồng nhất mọi trình duyệt/mobile.
  const [isFullscreen, setIsFullscreen] = useState(false);
  const toast = useToast();
  function toggleFullscreen() {
    setIsFullscreen((v) => {
      const next = !v;
      if (next) setChartActive(true); // toàn màn hình thì cho tương tác luôn
      return next;
    });
  }
  // Khoá cuộn nền + Esc để thoát + fit lại chart khi kích thước đổi.
  useEffect(() => {
    const refit = requestAnimationFrame(() =>
      chartRef.current?.updateTree({ initial: false }),
    );
    if (!isFullscreen) return () => cancelAnimationFrame(refit);
    const releaseScroll = lockBodyScroll();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(refit);
      releaseScroll();
      window.removeEventListener("keydown", onKey);
    };
  }, [isFullscreen]);
  // Toàn màn hình → portal khối cây thẳng ra <body> để phủ kín mọi thứ
  // (kể cả header sticky), không bị kẹt trong stacking context của trang.
  const renderTreeWrap = (node: React.ReactNode) =>
    isFullscreen ? createPortal(node, document.body) : node;
  // Touch-mode gate: on phones, the chart starts "locked" so the
  // user can scroll the page past it with one finger; tapping the
  // overlay unlocks pan/zoom. Desktops (hover-capable pointers) keep
  // the chart unlocked since there's no scroll-conflict with a mouse.
  const [chartActive, setChartActive] = useState(true);
  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(hover: none)").matches
    ) {
      setChartActive(false);
    }
  }, []);
  const [orientation, setOrientation] = useState<Orientation>(() =>
    readOrientation(),
  );

  // Persist the chosen orientation so the user gets the same layout
  // next time they open the tree.
  useEffect(() => {
    try {
      localStorage.setItem(ORIENTATION_KEY, orientation);
    } catch {
      /* private mode — ignore */
    }
  }, [orientation]);

  // Tuỳ chọn hiển thị (nền, khung, kiểu thẻ, ảnh, font, avatar) dùng CHUNG với trang Chia sẻ.
  const prefs = useTreeViewPrefs();
  const fanPrefs = useFanPrefs();
  const {
    backdrop,
    cardFrame,
    cardLayout,
    cardAvatar,
    nameFont,
    avatarStyle,
    cardColors,
    linkMode,
  } = prefs;
  const nameFontFamily = fontFamilyOf(nameFont);

  // Số đời quanh người trung tâm: nằm trên URL (?depth=) để quay lại từ trang khác vẫn giữ nguyên.
  // Mặc định lấy từ cài đặt dòng họ (clans.tree_default_depth); ?depth= ghi đè tạm thời.
  const DEFAULT_DEPTH: TreeDepth = (
    DEPTH_OPTIONS as readonly number[]
  ).includes(clan.tree_default_depth)
    ? (clan.tree_default_depth as TreeDepth)
    : FALLBACK_DEPTH;
  const depthKey = `family-tree:tree-depth:${clan.id}`;
  const savedDepth = readSavedDepth(depthKey, DEPTH_OPTIONS, DEFAULT_DEPTH);
  const depthParam = searchParams.get("depth");
  const depth: TreeDepth =
    depthParam !== null &&
    (DEPTH_OPTIONS as readonly number[]).includes(Number(depthParam))
      ? (Number(depthParam) as TreeDepth)
      : savedDepth;
  const setDepth = (d: TreeDepth) => {
    writeSaved(depthKey, d);
    setSearchParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        p.delete("depth");
        return p;
      },
      { replace: true },
    );
  };
  // Mobile: ẩn bớt tuỳ chọn hiển thị (hướng/xuất/chia sẻ/số đời) sau nút
  // gạt để tiết kiệm chỗ; desktop luôn hiện. Mặc định ẩn trên mobile.
  const [showOpts, setShowOpts] = useState(false);
  // Điện thoại: nút Phòng ký ức / Xuất sổ / Chia sẻ nằm trong ngăn kéo Tuỳ chọn (một hàng riêng thì rớt dòng).
  const isPhone = !useMediaQuery("(min-width: 640px)");
  // Tuỳ chọn hiển thị thêm trên thẻ — nay là cài đặt cấp dòng họ (quản
  // trị bật/tắt ở Cài đặt dòng họ), áp đồng nhất cho mọi người xem cây.
  const showDeceasedDetails = clan.display_death_details;
  const showLivingDob = clan.display_living_full_dob;

  // Non-members of a public clan need the masked views — same pattern
  // as /people. Without this the tree shows "no data" on public clans
  // for visitors who aren't joined yet.
  const treeSource =
    effectiveRole(clan) === null ? "persons_public_safe" : "persons";
  const { data, isLoading } = useQuery({
    queryKey: queryKeys.treeData(clan.id, userId, treeSource),
    queryFn: () => getTreeData(clan.id, treeSource),
    enabled: !!userId,
  });

  // Batch-resolve signed URLs for every uploaded photo on the tree.
  const treePhotoPaths = useMemo(
    () =>
      [
        ...new Set(
          (data?.persons ?? [])
            .map((p) => p.photo_path)
            .filter((p): p is string => !!p),
        ),
      ].sort(),
    [data],
  );
  const { data: photoUrls } = useQuery({
    queryKey: ["signed-photos-batch", clan.id, "tree", treePhotoPaths],
    queryFn: () => getSignedPhotoUrlMap(treePhotoPaths),
    enabled: treePhotoPaths.length > 0,
    staleTime: PHOTO_URL_STALE_MS,
  });

  // Ghost spouses: peer-clan spouses of locally-mirrored inlaws,
  // synthesised onto the local tree as dashed-border placeholder
  // cards. Loaded in parallel with the main tree data — when missing,
  // the tree still renders without ghosts so a slow Edge call never
  // blocks the main view.
  const { data: ghostSpouses } = useQuery({
    queryKey: queryKeys.inlawGhostSpouses(clan.id, userId),
    queryFn: () => getInlawGhostSpouses(clan.id),
    enabled: !!userId,
    staleTime: 60_000,
  });

  // Phả đồ nội tộc: bỏ con (và hậu duệ) của các con gái; giữ vợ/chồng của người nội tộc, cắt cha mẹ của họ.
  const chartSource = useMemo(() => {
    if (!data || !prefs.paternalOnly) return data;
    return paternalTreeData(data);
  }, [data, prefs.paternalOnly]);

  const f3Data = useMemo(() => {
    if (!chartSource) return null;
    const base = toFamilyChart(
      chartSource.persons,
      chartSource.families,
      photoUrls,
      avatarStyle,
    );
    if (ghostSpouses && ghostSpouses.length > 0) {
      addInlawGhosts(base, ghostSpouses, avatarStyle);
    }
    if (prefs.showUnlinked)
      addUnknownBranch(
        base,
        chartSource.persons.find((p) => p.is_root)?.id,
        t`Chưa rõ`,
        genderAvatar("M", avatarStyle),
      );
    return base;
  }, [chartSource, photoUrls, ghostSpouses, avatarStyle, prefs.showUnlinked]);

  // Persons with an active cross-clan in-law link — used to decorate
  // their card with a "↔" badge. We only need the set of ids; the
  // peek itself is fetched on badge click.
  const { data: clanLinks } = useQuery({
    queryKey: queryKeys.personLinksForClan(clan.id, userId),
    queryFn: () => listLinksForClan(clan.id, undefined, "all"),
    enabled: !!userId,
  });
  const linkedPersonIds = useMemo(() => {
    const set = new Set<string>();
    for (const l of clanLinks ?? []) {
      if (l.status !== "confirmed") continue;
      // Either side could be in this clan; only the local-clan id is
      // useful for matching cards we'll render.
      if (l.clan_a_id === clan.id && l.person_a_id) set.add(l.person_a_id);
      if (l.clan_b_id === clan.id && l.person_b_id) set.add(l.person_b_id);
    }
    return set;
  }, [clanLinks, clan.id]);

  // "Tôi" trên cây: người mà tài khoản này đã nhận là mình VÀ quản trị đã xác thực. Chưa xác thực thì chưa đánh dấu
  // (tránh ai cũng tự nhận là một người bất kỳ trên cây).
  const { data: clanMembers } = useQuery({
    queryKey: queryKeys.clanMembers(clan.id, userId),
    queryFn: () => listClanMembers(clan.id),
    enabled: !!userId,
  });
  const myPersonId = useMemo(() => {
    const mine = clanMembers?.find((m) => m.user_id === userId);
    return mine?.self_person_id && mine.self_person_verified
      ? mine.self_person_id
      : null;
  }, [clanMembers, userId]);
  const [menuPersonId, setMenuPersonId] = useState<string | null>(null);
  // Màn Xưng hô chỉ mình thấy, nên điền sẵn cả khi liên kết chưa được xác thực.
  const selfPersonId =
    clanMembers?.find((m) => m.user_id === userId)?.self_person_id ?? null;
  const myPersonIdRef = useRef<string | null>(myPersonId);
  useEffect(() => {
    myPersonIdRef.current = myPersonId;
  }, [myPersonId]);

  // Badge dialog state. The card-update closure runs inside
  // family-chart's d3 render — refs let it read the latest values
  // without rebuilding the whole chart whenever a new link confirms.
  // Số người cây 3D đang vẽ, để viết chung vào dòng mô tả phía trên khung.
  const [count3d, setCount3d] = useState<{
    shown: number;
    total: number;
  } | null>(null);
  const [badgePersonId, setBadgePersonId] = useState<string | null>(null);
  const setBadgePersonRef = useRef(setBadgePersonId);
  useEffect(() => {
    setBadgePersonRef.current = setBadgePersonId;
  }, [setBadgePersonId]);

  // Zoom helpers wired to the family-chart d3.zoom instance. The
  // library stashes its zoom object on `__zoomObj` of the listener
  // element (the main SVG); we use scaleBy via dynamic-import d3 to
  // avoid pulling d3 into the initial bundle.
  function zoomBy(factor: number) {
    void zoomF3(containerRef.current, factor);
  }

  // Pencil-icon edit opens an inline sheet instead of navigating away
  // — the d3 card closure reads `setEditPersonRef.current` so it can
  // call the latest setter without forcing a chart rebuild.
  const [editPersonId, setEditPersonId] = useState<string | null>(null);
  const api3dRef = useRef<Tree3DApi | null>(null);
  const setEditPersonRef = useRef(setEditPersonId);
  useEffect(() => {
    setEditPersonRef.current = setEditPersonId;
  }, [setEditPersonId]);

  // "+" button opens the quick-add sheet (relation picker + mini-form
  // for con/vợ-chồng/cha-mẹ). Same ref-bridge pattern as edit above so
  // the d3 closure doesn't pin a stale setter.
  const [quickAddPersonId, setQuickAddPersonId] = useState<string | null>(null);
  const setQuickAddRef = useRef(setQuickAddPersonId);
  useEffect(() => {
    setQuickAddRef.current = setQuickAddPersonId;
  }, [setQuickAddPersonId]);
  // Bấm thẻ → hộp thoại chọn việc: xem chi tiết (ngăn kéo) / xem nhanh (đưa vào giữa cây) / thêm người / sửa.
  const { open: openPanel } = usePanel();
  const openCardMenuRef = useRef(setMenuPersonId);
  useEffect(() => {
    openCardMenuRef.current = setMenuPersonId;
  }, [setMenuPersonId]);
  const linkedIdsRef = useRef<Set<string>>(linkedPersonIds);
  // Viền avatar chung của dòng họ, vẽ đè lên avatar trong thẻ SVG.
  const frameSvgRef = useRef("");
  frameSvgRef.current = avatarFrameSvg(clan.avatar_frame);
  useEffect(() => {
    linkedIdsRef.current = linkedPersonIds;
  }, [linkedPersonIds]);

  // Compute the default focal (Thuỷ tổ, or oldest if none flagged).
  // Cached so the "Về mặc định" button can compare cheaply and the
  // initialisation effect below doesn't recompute on every render.
  const defaultFocal = useMemo(
    () => (data ? pickDefaultFocal(data.persons, data.families) : null),
    [data],
  );
  // Người trung tâm nằm trên URL (?p=<id>): bấm vào một người rồi Back vẫn ở đúng người đó. Không có
  // (hoặc id không còn trong họ) thì dùng Thuỷ tổ mặc định.
  const focalParam = searchParams.get("p");
  const focal: string | null =
    focalParam && data?.persons.some((p) => p.id === focalParam)
      ? focalParam
      : defaultFocal;
  const setFocal = (id: string) =>
    setSearchParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        if (id === defaultFocal) p.delete("p");
        else p.set("p", id);
        return p;
      },
      { replace: true },
    );

  // "Mở rộng nhánh" tại chỗ (dùng chung với trang Chia sẻ): chưa mở nút nào thì chartData / chartDepth chính là f3Data / depth.
  const expansion = useTreeExpansion(f3Data, focal, depth);
  // Người đang là trung tâm THẬT của biểu đồ: "Xem nhánh người này" đổi nó mà không đổi `focal` trên URL.
  const mainRef = useRef<string | null>(null);
  const { chartData, chartDepth } = expansion;
  // Mở / thu nhánh KHÔNG dựng lại cây: hiệu ứng dựng cây đọc dữ liệu qua ref, còn thay đổi về sau đi qua redrawRef.
  const expansionRef = useRef(expansion);
  expansionRef.current = expansion;
  const redrawRef = useRef<(() => void) | null>(null);
  const anchorRef = useRef<string | null>(null);
  const prevExpandedRef = useRef(expansion.expanded);

  const toggleBranch = (id: string) => {
    // Người trung tâm đã đổi bằng "Xem nhánh người này": dựng lại quanh họ rồi mới mở rộng.
    const main = mainRef.current;
    if (!expansion.isExpanded(id) && main && main !== focal) {
      expansion.queueExpand(id);
      setFocal(main);
      return;
    }
    expansion.toggle(id);
  };
  const toggleBranchRef = useRef(toggleBranch);
  toggleBranchRef.current = toggleBranch;
  const branch =
    mode === "3d" && api3dRef.current
      ? api3dRef.current
      : {
          canExpand: expansion.canExpand,
          isExpanded: expansion.isExpanded,
          toggle: toggleBranch,
        };

  // Human-readable name of the current focal — used in the "Về mặc
  // định" hint so the user knows what they're switching away from.
  const focalName = useMemo(() => {
    if (!data || !focal) return null;
    return data.persons.find((p) => p.id === focal)?.full_name ?? null;
  }, [data, focal]);

  // Xuất ảnh cây ĐANG HIỂN THỊ (người trung tâm + mức zoom hiện tại) ra PNG.
  // Chụp thẳng khung .f3 bằng html-to-image (card là SVG thuần nên serialize
  // được; ảnh avatar được nội tuyến). Nền theo sáng/tối.
  const [savingImg, setSavingImg] = useState(false);
  const exportTreeImage = async () => {
    const el = containerRef.current;
    if (!el || savingImg) return;
    setSavingImg(true);
    try {
      const { exportFamilyChartPng, fileSlug } =
        await import("@/lib/tree/exportTreePng");
      const slug = fileSlug(`${clan.name}${focalName ? "-" + focalName : ""}`);
      await exportFamilyChartPng(el, `cay-gia-pha-${slug || "clan"}.png`);
      track("export", { kind: "tree_image", from: "tree" });
      toast.success(t`Đã xuất ảnh cây gia phả.`);
    } catch {
      toast.error(t`Không xuất được ảnh. Thử lại hoặc dùng chức năng In.`);
    } finally {
      setSavingImg(false);
    }
  };

  // Xuất VECTOR SVG cây đang hiển thị (nét căng, chỉnh sửa/in ấn tốt).
  const [savingSvg, setSavingSvg] = useState(false);
  const exportTreeSvg = async () => {
    const el = containerRef.current;
    if (!el || savingSvg) return;
    setSavingSvg(true);
    try {
      const { exportFamilyChartSvg, fileSlug } =
        await import("@/lib/tree/exportTreePng");
      const slug = fileSlug(`${clan.name}${focalName ? "-" + focalName : ""}`);
      await exportFamilyChartSvg(el, `cay-gia-pha-${slug || "clan"}.svg`);
      track("export", { kind: "tree_svg", from: "tree" });
      toast.success(t`Đã xuất cây gia phả (SVG).`);
    } catch {
      toast.error(t`Không xuất được SVG. Thử lại hoặc dùng chức năng In.`);
    } finally {
      setSavingSvg(false);
    }
  };

  // Popup chọn loại ảnh khi bấm nút xuất (PNG / SVG).
  const [exportMenuOpen, setExportMenuOpen] = useState(false);

  // Initialize / re-render the family-chart instance
  useEffect(() => {
    // Ở chế độ 3D thì khung 2D KHÔNG được mount, nên không có gì để dựng.
    if (mode !== "2d") return;
    if (!containerRef.current || !expansionRef.current.chartData || !focal)
      return;

    // Tập huyết thống (thuỷ tổ + hậu duệ) để đánh dấu dâu/rể chính xác — kể cả
    // khi dâu/rể có cha/mẹ được ghi.
    const blood = data
      ? bloodlineIds(data.persons, data.families)
      : new Set<string>();

    let disposed = false;
    const viewSig = [
      focal,
      orientation,
      cardLayout,
      cardFrame,
      cardAvatar,
      depth,
    ].join("|");
    const node = containerRef.current;
    let chart: F3Chart | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let linkObserver: MutationObserver | null = null;
    let linkRaf = 0;

    (async () => {
      const f3 = await loadF3();
      if (disposed) return;
      // Tải trước font tên (đúng subset tiếng Việt) để đo độ dài tên chính xác.
      try {
        await document.fonts?.load(
          `600 13px ${nameFontFamily}`,
          t`Đỗ Việt Nguyễn`,
        );
      } catch {
        /* bỏ qua */
      }
      if (disposed) return;

      node.innerHTML = "";

      try {
        let drawn = expansionRef.current.chartData!;
        let drawnDepth = expansionRef.current.chartDepth;
        const built = (
          f3 as unknown as {
            createChart: (el: HTMLElement | string, data: unknown) => F3Chart;
          }
        ).createChart(node, structuredClone(drawn));

        // Vietnamese gia phả routinely don't record wives — the lib's
        // default "?" placeholder makes the tree look broken on those
        // families. Turn it off entirely: single-parent families draw
        // children straight under the recorded parent (no phantom
        // partner), and multi-parent families still show both cards
        // normally — the lib supports both shapes on the same tree.
        built.setSingleParentEmptyCard(false);

        // setCardSvg returns a CardSvg instance — every config call
        // (setCardDisplay, setCardDim, …) must chain off THAT, not the
        // Chart. Calling them on the Chart silently no-ops which is
        // what was hiding the card text before.
        //
        // Function form of setCardDisplay receives the OUTER datum
        // ({id, data, rels}); fields live under `.data`. String
        // entries also work — the library wraps them as
        // d1 => d1.data[key] internally.
        const card = (
          built as F3Chart & {
            setCardSvg?: () => F3Card;
          }
        ).setCardSvg?.();

        // Display: name on line 1 (left-aligned by default); lifespan
        // "YYYY - YYYY" on line 2 (centered via the onCardUpdate hook
        // below — the library hard-codes x=0 on every tspan, so we
        // post-process). Unknown years render as "?".
        // Line 2: năm sinh–mất. Với người sống, nếu user bật tuỳ chọn
        // thì hiện ngày-tháng-năm sinh đầy đủ thay vì chỉ năm.
        const dateLine = (d: DatumNode): string => {
          const f = d.data ?? {};
          const isLiving = f["is_living"] !== false;
          if (isLiving && showLivingDob) {
            const full = (f["birth_full"] as string) || "";
            if (full) return `Sinh ${full}`;
          }
          const b = (f["birthday"] as string) || "?";
          const death = (f["death_year"] as string) || (isLiving ? "" : "?");
          return death ? `${b} - ${death}` : b;
        };
        // Line 3 (chỉ khi bật tuỳ chọn): ngày giỗ + tuổi thọ cho người
        // đã mất. Người sống → dòng trống.
        const deceasedExtra = (d: DatumNode): string => {
          const f = d.data ?? {};
          if (f["is_living"] !== false) return "";
          const parts: string[] = [];
          // Đã gồm sẵn "Thọ …" / "Hưởng dương …" theo phong tục.
          const tho = (f["lifespan_text"] as string) || "";
          if (tho) parts.push(tho);
          const anniv = (f["death_anniv"] as string) || "";
          if (anniv) parts.push(t`Giỗ ${anniv}`);
          return parts.join(" · ");
        };

        const displayLines: CardDisplayFn[] = [
          (d) =>
            titleCaseName(String((d as DatumNode).data?.["full name"] ?? "")),
          (d) => dateLine(d as DatumNode),
        ];
        if (showDeceasedDetails) {
          displayLines.push((d) => deceasedExtra(d as DatumNode));
        }

        // Bề ngang thẻ — 248 để chứa tên Việt 4 chữ + chừa góc phải cho
        // badge "Đời"/thông gia. Tên dài hơn sẽ tự thu nhỏ cỡ chữ trong
        // onCardUpdate nên không bao giờ bị cắt/đè badge.
        const tall = cardLayout === "tall";
        const cardW = tall ? 108 : 248;
        // Thẻ dọc: mỗi chữ của tên một dòng; chiều cao theo tên dài nhất (2–4 chữ)
        // để mọi thẻ vẫn bằng nhau.
        const NAME_LINE = 26;
        const noAvatar = tall && !cardAvatar;
        const nameTop = noAvatar ? 26 : 72;
        const nameLines = tall
          ? Math.max(
              2,
              ...(f3Data as { data?: Record<string, unknown> }[]).map(
                (n) =>
                  tallNameLines(String(n.data?.["full name"] ?? "")).length,
              ),
            )
          : 1;
        // Đáy thẻ dọc dành một hàng cho nút mở / thu nhánh (không đè lên dòng năm sinh – mất).
        const tallActionRow = 22; // hàng cho nút "+N" / "Thu gọn" (nút cao 25 tính từ đáy thẻ)
        // Dòng giỗ / tuổi thọ có thể ngắt thành nhiều dòng (thẻ dọc hẹp): chừa chỗ cho số dòng nhiều nhất.
        const tallExtraLines =
          tall && showDeceasedDetails
            ? Math.max(
                1,
                ...(f3Data as unknown as DatumNode[]).map(
                  (n) => wrapTallExtra(deceasedExtra(n)).length,
                ),
              )
            : 1;
        const tallContentH =
          nameTop +
          24 +
          (nameLines - 1) * NAME_LINE +
          30 +
          (showDeceasedDetails
            ? 20 + (tallExtraLines - 1) * TALL_EXTRA_LINE
            : 0) +
          6 +
          tallActionRow;
        // Thẻ dọc luôn là hình chữ nhật đứng cân đối (cao ≥ ~1,55 × rộng);
        // phần dôi ra chia đều quanh khối tên, năm vẫn nằm đáy thẻ.
        const tallH = Math.max(tallContentH, Math.round(cardW * 1.55));
        const tallSlack = tallH - tallContentH;
        const hasChips = (f3Data as unknown as typeof drawn).some(
          ({ data: { is_root, role } }) => is_root || isPersonRole(role),
        );
        // Thẻ dọc: khoảng phải đẩy chữ xuống để nhường hàng chip, tính riêng theo độ dài tên từng người.
        const chipShiftFor = (fullName: string) =>
          tallChipShift(
            tallSlack / 2 +
              ((nameLines - tallNameLines(fullName).length) * NAME_LINE) / 2,
            cardAvatar,
          );
        // Thẻ chỉ cao thêm đúng phần còn thiếu của người cần nhiều nhất (thường là 0).
        const chipSpace = !hasChips
          ? 0
          : tall
            ? Math.max(
                0,
                ...(f3Data as unknown as typeof drawn)
                  .filter(
                    ({ data: { is_root, role } }) =>
                      is_root || isPersonRole(role),
                  )
                  .map(({ data }) =>
                    chipShiftFor(String(data["full name"] ?? "")),
                  ),
              )
            : 10;
        const cardH =
          (tall ? tallH : showDeceasedDetails ? 74 : 64) + chipSpace;
        const imgX = tall ? (cardW - 50) / 2 : 8;
        const imgY = tall ? 8 : showDeceasedDetails ? 12 : 7;
        const textX = tall ? cardW / 2 : 64;
        card
          ?.setCardDisplay(
            displayLines as unknown as Parameters<F3Card["setCardDisplay"]>[0],
          )
          // Avatar tròn 50px inset 8px, text bắt đầu ở x=64 (avatar +
          // 6px gap). Khi bật chi tiết người mất, thẻ cao hơn để chứa
          // dòng giỗ/thọ.
          .setCardDim({
            w: cardW,
            h: cardH,
            text_x: textX,
            text_y: tall ? nameTop : 18,
            img_w: 50,
            img_h: 50,
            img_x: imgX,
            img_y: imgY,
          })
          // Bấm thẻ → hộp thoại chọn việc (xem chi tiết / xem nhanh / thêm / sửa) thay cho các nút tròn nhỏ trên thẻ.
          .setOnCardClick((_e, d) => {
            if (
              d.data?.data?.["is_ghost"] === true ||
              d.data?.data?.["is_unknown"] === true
            )
              return;
            if (d.data?.id) openCardMenuRef.current(d.data.id);
          })
          .setOnCardUpdate(function (d) {
            const datum = d.data as DatumNode | undefined;
            const fields = datum?.data ?? {};
            if (!(fields["is_ghost"] === true)) {
              applyCardColor(
                this,
                cardColors,
                cardRole(
                  fields["gender"] as string | undefined,
                  !!datum?.id && !blood.has(datum.id),
                ),
              );
            }
            const personId = datum?.id;
            const isGhost = fields["is_ghost"] === true;

            // Viền avatar của dòng họ: vẽ lại mỗi lần cập nhật thẻ (xoá bản cũ
            // trước). Khung 100×100 thu 0.5 → đúng avatar 50px, đè lên mép ảnh.
            // `this` là .card_cont; avatar nằm trong .card (đã dịch về góc thẻ).
            const cardEl = this.querySelector(".card");
            cardEl?.querySelector(":scope > .clan-frame")?.remove();
            if (noAvatar) cardEl?.querySelector(".card_image")?.remove();
            if (frameSvgRef.current && cardEl && !noAvatar) {
              const fg = document.createElementNS(
                "http://www.w3.org/2000/svg",
                "g",
              );
              fg.setAttribute("class", "clan-frame");
              fg.setAttribute(
                "transform",
                `translate(${imgX} ${imgY}) scale(0.5)`,
              );
              fg.setAttribute("pointer-events", "none");
              fg.innerHTML = frameSvgRef.current;
              cardEl.appendChild(fg);
            }

            const tspans = this.querySelectorAll<SVGTSpanElement>(
              ".card-text text tspan",
            );
            // Tên (dòng 1): tự thu nhỏ cỡ chữ nếu quá dài để không bị
            // cắt ở mép phải hoặc đè vào badge "Đời"/thông gia ở góc.
            const nameTspan = tspans[0];
            let nameLinesUsed = 1;
            if (tall && nameTspan) {
              // Mỗi chữ một dòng; chữ thứ 6 trở đi dồn vào dòng cuối.
              nameTspan.parentNode
                ?.querySelectorAll(".name-extra")
                .forEach((n) => n.remove());
              const lines = tallNameLines(String(fields["full name"] ?? ""));
              nameTspan.textContent = lines[0] ?? "";
              // Căn khối tên giữa vùng chữ: nửa phần dôi + nửa số dòng còn thiếu.
              const padTop =
                tallSlack / 2 + ((nameLines - lines.length) * NAME_LINE) / 2;
              nameTspan.setAttribute("dy", String(24 + padTop));
              nameTspan.style.fontWeight = "700";
              fitTspan(nameTspan, cardW - 8, 18);
              let anchor: Element = nameTspan;
              nameLinesUsed = lines.length;
              for (const ln of lines.slice(1)) {
                const t = nameTspan.cloneNode(false) as SVGTSpanElement;
                t.setAttribute("class", "name-extra");
                t.setAttribute("text-anchor", "middle");
                t.setAttribute("x", "0");
                t.setAttribute("dy", String(NAME_LINE));
                t.textContent = ln;
                // CSS chỉ định dòng thứ 2 là dòng năm (nhỏ, mờ): trả lại kiểu tên.
                t.style.opacity = "1";
                t.style.fontWeight = "700";
                anchor.after(t);
                fitTspan(t, cardW - 8, 18);
                anchor = t;
              }
            } else if (
              nameTspan &&
              typeof nameTspan.getComputedTextLength === "function"
            ) {
              const genVal = fields["generation"];
              const hasGen = typeof genVal === "number" && genVal > 0;
              const hasInlaw = !!(
                personId && linkedIdsRef.current.has(personId)
              );
              // Mép phải vùng tên = trước badge (inlaw nằm trái badge Đời).
              // Thẻ dọc: huy hiệu nằm ở hàng trên cùng, tên có cả bề ngang thẻ.
              const badgeLeft = tall
                ? cardW - 6
                : hasInlaw
                  ? cardW - 64
                  : hasGen
                    ? cardW - 46
                    : cardW - 8;
              const avail = tall ? cardW - 12 : badgeLeft - 64 - 4; // text_x=64, chừa 4px
              nameTspan.removeAttribute("font-size"); // reset trước khi đo
              const len = nameTspan.getComputedTextLength();
              if (len > avail && avail > 0) {
                const cur =
                  parseFloat(
                    (typeof getComputedStyle === "function"
                      ? getComputedStyle(nameTspan).fontSize
                      : "") || "",
                  ) || 15;
                const next = Math.max(10, Math.floor((cur * avail) / len));
                nameTspan.setAttribute("font-size", String(next));
              }
            }
            if (tall && nameTspan)
              nameTspan.setAttribute("text-anchor", "middle");
            const meta = tspans[1];
            if (meta) {
              meta.setAttribute("text-anchor", tall ? "middle" : "start");
              if (tall) {
                meta.textContent = (meta.textContent ?? "").trim();
                meta.style.opacity = "0.7";
                meta.style.fontWeight = "400";
                fitTspan(meta, cardW - 10, 14);
              }
              meta.setAttribute("x", "0");
              // Thẻ dọc: năm luôn nằm đáy thẻ — bù số dòng tên còn thiếu.
              meta.setAttribute(
                "dy",
                String(
                  tall
                    ? 28 +
                        tallSlack / 2 +
                        ((nameLines - nameLinesUsed) * NAME_LINE) / 2
                    : 18,
                ),
              );
            }
            // Dòng 3 (giỗ + tuổi thọ) — đặt dưới dòng năm, chữ nhỏ + mờ.
            const extra = tspans[2];
            if (extra) {
              extra.setAttribute("text-anchor", tall ? "middle" : "start");
              extra.parentNode
                ?.querySelectorAll(".extra-wrap")
                .forEach((n) => n.remove());
              const extraLines = tall
                ? wrapTallExtra((extra.textContent ?? "").trim())
                : [];
              if (tall) extra.textContent = extraLines[0] ?? "";
              extra.setAttribute("x", "0");
              extra.setAttribute("dy", tall ? "20" : "16");
              extra.setAttribute("font-size", tall ? "10.5" : "11");
              // Chữ đỏ = người đã mất (dòng này chỉ có ở người đã mất); chú giải ở góc dưới cây.
              extra.setAttribute("fill", "#B3261E");
              extra.style.fill = "var(--tree-death-note, #B3261E)";
              // Các dòng tiếp theo: bản sao của dòng đầu, mỗi dòng thấp hơn một nấc.
              let prev: Element = extra;
              for (const ln of extraLines.slice(1)) {
                const c = extra.cloneNode(false) as SVGTSpanElement;
                c.setAttribute("class", "extra-wrap");
                c.setAttribute("dy", String(TALL_EXTRA_LINE));
                c.textContent = ln;
                prev.after(c);
                prev = c;
                fitTspan(c, cardW - 8, 10.5);
              }
              // Thẻ dọc chỉ rộng 108px: thu nhỏ dòng nào còn dài.
              if (tall) fitTspan(extra as SVGTSpanElement, cardW - 8, 10.5);
            }

            // Ghost-spouse styling: dashed bronze border + "Họ X" tag
            // along the top edge. Re-apply on every update because
            // family-chart owns the inner DOM and may rebuild it.
            if (isGhost) {
              const rect = this.querySelector(".card-body rect");
              if (rect) {
                rect.setAttribute("stroke", "#B8862A");
                rect.setAttribute("stroke-dasharray", "4 3");
                rect.setAttribute("stroke-width", "1.5");
                rect.setAttribute("fill", "#FBF7F0");
              }
              this.querySelector(".ghost-clan-tag")?.remove();
              // Bỏ phần "(1225–1400)" cuối tên cho thẻ gọn; đặt thẻ ở góc trên phải
              // BÊN TRONG khung (ghost không có badge "Đời") để không bị cắt/đè mép
              // dưới hay dòng năm; tên tự thu nhỏ nếu chạm thẻ.
              let clanName = (
                (fields["ghost_peer_clan_name"] as string | undefined) ?? ""
              )
                .replace(/\s*\([^)]*\)\s*$/, "")
                .trim();
              // Thẻ dọc: nhãn nằm góc trên-trái, ngắn lại để không đè ảnh.
              if (tall && clanName.length > 5)
                clanName = `${clanName.slice(0, 4)}…`;
              if (clanName) {
                const ns = "http://www.w3.org/2000/svg";
                const tag = document.createElementNS(ns, "g");
                tag.setAttribute("class", "ghost-clan-tag");
                const tagW = 10 + clanName.length * 6;
                const tagX = tall ? 4 : cardW - tagW - 6;
                if (
                  nameTspan &&
                  typeof nameTspan.getComputedTextLength === "function"
                ) {
                  const availG = tall ? cardW - 12 : tagX - 64 - 4;
                  nameTspan.removeAttribute("font-size");
                  const lenG = nameTspan.getComputedTextLength();
                  if (lenG > availG && availG > 0) {
                    const curG =
                      parseFloat(getComputedStyle(nameTspan).fontSize || "") ||
                      15;
                    nameTspan.setAttribute(
                      "font-size",
                      String(Math.max(9, Math.floor((curG * availG) / lenG))),
                    );
                  }
                }
                const tagY = 6;
                const bg = document.createElementNS(ns, "rect");
                bg.setAttribute("x", String(tagX));
                bg.setAttribute("y", String(tagY));
                bg.setAttribute("rx", "4");
                bg.setAttribute("ry", "4");
                bg.setAttribute("height", "14");
                bg.setAttribute("width", String(tagW));
                bg.setAttribute("fill", "#B8862A");
                const txt = document.createElementNS(ns, "text");
                txt.setAttribute("x", String(tagX + tagW / 2));
                txt.setAttribute("y", String(tagY + 10));
                txt.setAttribute("text-anchor", "middle");
                txt.setAttribute("fill", "#FFFFFF");
                txt.setAttribute("font-size", "9");
                txt.setAttribute("font-weight", "600");
                txt.style.fontFamily =
                  "var(--tree-name-font, 'Be Vietnam Pro'), system-ui, sans-serif";
                txt.textContent = clanName;
                tag.appendChild(bg);
                tag.appendChild(txt);
                this.querySelector(".card-body")?.appendChild(tag);
              }
              // Clickable transparent overlay → open the badge dialog
              // for the LOCAL anchor person (dialog already shows
              // peer family card). Remove the old overlay first to
              // avoid handler accumulation across re-renders.
              const localId = fields["ghost_local_person_id"] as
                string | undefined;
              this.querySelector(".ghost-click-overlay")?.remove();
              if (localId) {
                const ns = "http://www.w3.org/2000/svg";
                const overlay = document.createElementNS(ns, "rect");
                overlay.setAttribute("class", "ghost-click-overlay");
                overlay.setAttribute("x", "0");
                overlay.setAttribute("y", "0");
                overlay.setAttribute("width", String(cardW));
                overlay.setAttribute("height", String(cardH));
                overlay.setAttribute("fill", "transparent");
                overlay.style.cursor = "pointer";
                overlay.addEventListener("click", (e) => {
                  e.stopPropagation();
                  setBadgePersonRef.current(localId);
                });
                this.querySelector(".card-body")?.appendChild(overlay);
              }
              // Skip the gen badge / inlaw badge / edit actions for
              // ghosts — they're stubs, not real persons in this clan.
              return;
            }

            // Dâu/rể = KHÔNG thuộc huyết thống (không phải hậu duệ thuỷ tổ),
            // nối vào cây bằng hôn nhân → viền ĐỨT bronze, khớp "Cách xem".
            // Đúng cả khi dâu/rể có cha/mẹ được ghi.
            const isInLaw = !!personId && !blood.has(personId);
            {
              // Khung thẻ kiểu khung gỗ viền chỉ vàng: góc vuông hơn + viền vàng
              // ngoài, thêm một đường chỉ mảnh bên trong (vẽ lại mỗi lần cập nhật).
              const rect = this.querySelector(".card-body rect");
              if (rect) {
                this.querySelector(".card-body .card-inner-line")?.remove();
                this.querySelector(".card-body .card-corners")?.remove();
                if (cardFrame === "simple") {
                  if (isInLaw) {
                    rect.setAttribute("stroke", "#B8862A");
                    rect.setAttribute("stroke-dasharray", "4 3");
                    rect.setAttribute("stroke-width", "1.5");
                  }
                } else {
                  rect.setAttribute("rx", "4");
                  rect.setAttribute("ry", "4");
                  rect.setAttribute("stroke", "#B8862A");
                  rect.setAttribute("stroke-width", isInLaw ? "1.5" : "1.2");
                  if (isInLaw) rect.setAttribute("stroke-dasharray", "4 3");
                  const line = document.createElementNS(
                    "http://www.w3.org/2000/svg",
                    "rect",
                  );
                  line.setAttribute("class", "card-inner-line");
                  line.setAttribute("x", "3");
                  line.setAttribute("y", "3");
                  line.setAttribute("width", String(cardW - 6));
                  line.setAttribute("height", String(cardH - 6));
                  line.setAttribute("rx", "2");
                  line.setAttribute("fill", "none");
                  line.setAttribute("stroke", "#D4A94A");
                  line.setAttribute("stroke-width", "0.6");
                  line.setAttribute("opacity", "0.4");
                  line.setAttribute("pointer-events", "none");
                  rect.parentNode?.insertBefore(line, rect.nextSibling);

                  // Hoa văn chạm khắc 4 góc: góc vuông chữ L vàng + chấm tròn nhỏ.
                  const L = 7; // badge "Đời"/thông gia lùi vào trong để chừa góc trên-phải
                  const o = 3;
                  const w = cardW;
                  const h = cardH;
                  const corners = document.createElementNS(
                    "http://www.w3.org/2000/svg",
                    "path",
                  );
                  corners.setAttribute("class", "card-corners");
                  corners.setAttribute(
                    "d",
                    [
                      `M${o} ${o + L}V${o}H${o + L}`,
                      `M${o} ${h - o - L}V${h - o}H${o + L}`,
                      `M${w - o - L} ${o}H${w - o}V${o + L}`,
                      `M${w - o - L} ${h - o}H${w - o}V${h - o - L}`,
                    ].join(""),
                  );
                  corners.setAttribute("fill", "none");
                  corners.setAttribute("stroke", "#D4A94A");
                  corners.setAttribute("stroke-width", "1.4");
                  corners.setAttribute("stroke-linecap", "round");
                  corners.setAttribute("pointer-events", "none");
                  line.parentNode?.insertBefore(corners, line.nextSibling);
                }
              }
            }

            // Generation badge — small pill in the top-right corner.
            // DB lưu generation thực (1-based); trừ clan.generation_offset
            // khi render để tôn trọng cài đặt "Thủy tổ là Đời 0".
            const hasRoleChips = drawPersonRole(
              this,
              fields["role"],
              cardW,
              tall,
              cardAvatar,
              fields["is_root"] === true,
              tall && !cardAvatar ? 26 : 0,
            );
            const textGroup = this.querySelector<SVGGElement>(".card-text");
            if (textGroup)
              textGroup.style.translate = hasRoleChips
                ? tall
                  ? `0 ${chipShiftFor(String(fields["full name"] ?? ""))}px`
                  : "0 10px"
                : // Thẻ không chip trong biểu đồ có thẻ chip: chia đều phần cao dôi ra ở trên/dưới (không dồn khoảng trống xuống đáy).
                  chipSpace
                  ? `0 ${chipSpace / 2}px`
                  : "";
            const moveBadges = hasRoleChips && !tall;
            const badgeY = moveBadges ? cardH - 23 : 6;
            // "+N ▾" / "Thu gọn ▴": mở hoặc thu nhánh ngay trên thẻ.
            const branchId =
              fields["is_ghost"] === true ? undefined : datum?.id;
            applyMoreBadge(this, {
              count: branchId ? expansionRef.current.hiddenCount(branchId) : 0,
              open: !!branchId && expansionRef.current.isExpanded(branchId),
              w: cardW,
              h: cardH,
              // Thẻ ngang có chip vai vế: huy hiệu "Đời" nằm ở góc dưới-phải, lùi nút sang trái.
              right: moveBadges ? 46 : 5,
              onToggle:
                branchId && !expansionRef.current.isLabelOnly(branchId)
                  ? () => toggleBranchRef.current(branchId)
                  : undefined,
            });
            const gen = fields["generation"];
            if (typeof gen === "number" && gen > 0) {
              this.querySelector(".gen-badge")?.remove();
              const badge = document.createElementNS(
                "http://www.w3.org/2000/svg",
                "g",
              );
              badge.setAttribute("class", "gen-badge");
              // Ghim sát góc trên bên phải, NẰM TRONG thẻ (y dương) để
              // không bị mép thẻ cắt mất.
              // Dạng triện đỏ (con dấu sơn): khối vuông bo nhẹ, viền chỉ trong, chữ serif.
              const gx = tall ? cardW - 30 : cardW - 42;
              const genText = String(gen - clan.generation_offset);
              const gp = badgeTextPos(genText, gx + 12, badgeY + 9);
              badge.innerHTML = `
                <rect x="${gx}" y="${badgeY}" width="24" height="18" rx="2"
                      fill="#7A2E2E" />
                <rect class="seal-in" x="${gx + 2}" y="${badgeY + 2}" width="20" height="14"
                      rx="1" fill="none" stroke="#F2D68A" stroke-width="0.8"
                      opacity="0.75" />
                <text x="${gp.x}" y="${gp.y}" text-anchor="start"
                      fill="#FFFFFF" font-size="11" font-weight="700"
                      style="font-family: 'Be Vietnam Pro', system-ui, sans-serif">
                  ${genText}
                </text>
                <title>${t`Đời ${gen - clan.generation_offset}`}</title>`;
              this.querySelector(".card-body")?.appendChild(badge);
            }

            // In-law link badge — small "↔" pill on the same top row
            // as the generation badge (left of it). Solid bronze fill
            // + white glyph so it stays legible on both light and dark
            // card backgrounds. Previously sat on the right edge at
            // mid-height where it collided with the hover action
            // buttons (add / edit) at y=46.
            this.querySelector(".inlaw-badge")?.remove();
            if (personId && linkedIdsRef.current.has(personId)) {
              const inlaw = document.createElementNS(
                "http://www.w3.org/2000/svg",
                "g",
              );
              inlaw.setAttribute("class", "inlaw-badge");
              const ix = tall ? 16 : cardW - 55;
              inlaw.innerHTML = `
                <circle cx="${ix}" cy="${badgeY + 9}" r="9" fill="#B8862A"
                        stroke="#FBF7F0" stroke-width="1" />
                <path d="M${ix - 5} ${badgeY + 9}h10M${ix - 2} ${badgeY + 6}l-3 3 3 3M${ix + 2} ${badgeY + 6}l3 3-3 3"
                      fill="none" stroke="#FFFFFF" stroke-width="1.6"
                      stroke-linecap="round" stroke-linejoin="round" />
                <title>${t`Liên kết — bấm để xem`}</title>`;
              inlaw.style.cursor = "pointer";
              inlaw.addEventListener("click", (e) => {
                e.stopPropagation();
                setBadgePersonRef.current(personId);
              });
              this.querySelector(".card-body")?.appendChild(inlaw);
            }

            // Thẻ của CHÍNH người đang đăng nhập (đã được xác thực): nhãn "Tôi".
            this.querySelector(".me-mark")?.remove();
            if (personId && myPersonIdRef.current === personId) {
              const me = document.createElementNS(
                "http://www.w3.org/2000/svg",
                "g",
              );
              me.setAttribute("class", "me-mark");
              me.setAttribute("pointer-events", "none");
              const hasInlawBadge = linkedIdsRef.current.has(personId);
              const mx = tall ? (hasInlawBadge ? 28 : 6) : 10;
              const my = tall ? 6 : cardH - 15;
              me.innerHTML = `
                <rect x="${mx}" y="${my}" width="30" height="15" rx="7.5"
                      fill="#C8962E" stroke="#FBF7F0" stroke-width="1" />
                <text x="${mx + 15}" y="${my + 11}" text-anchor="middle"
                      fill="#FFFFFF" font-size="10.5" font-weight="700">${t`Tôi`}</text>
                <title>${t`Đây là bạn`}</title>`;
              this.querySelector(".card-body")?.appendChild(me);
            }

            // Quick actions: pencil = edit, plus = open detail (where
            // add-spouse / add-child / etc. live). Visible only when the
            // viewer can edit (admin/editor incl. platform admin); hidden
            // until the card is hovered (CSS in index.css). Routes
            // reuse our existing /people/:id/edit + detail pages so the
            // f3 library doesn't need its built-in editTree UI.
            this.querySelector(".card-actions")?.remove();
          });

        // Spacing tuned per orientation. family-chart swaps the X/Y
        // pair internally when horizontal, so the centre-to-centre
        // gap each axis enforces *on screen* stays consistent:
        //   X = horizontal screen distance,
        //   Y = vertical screen distance.
        // Cards are 220×64, so X ≥ ~250 to avoid horizontal overlap
        // and Y ≥ ~92 to clear the card height. Vertical mode allows
        // tighter Y because siblings stack horizontally instead.
        built.setTransitionTime(200);
        // Thẻ rộng hơn khi hiện giỗ/thọ (w≈312) → nới khoảng cách ngang
        // tương ứng để các thẻ không đè lên nhau.
        // Thẻ rộng 248 + cao hơn khi bật giỗ/thọ → nới khoảng cách để
        // không đè ngang (anh-em/vợ-chồng) lẫn dọc (các đời).
        const wide = showDeceasedDetails;
        const tallCards = cardLayout === "tall";
        if (orientation === "horizontal") {
          built.setOrientationHorizontal?.();
          // Generations flow left→right → X must clear card width.
          // Siblings stack top→bottom → Y must clear card height.
          built
            .setCardXSpacing(tallCards ? cardW + 40 : 300)
            .setCardYSpacing(tallCards ? cardH + 20 : wide ? 116 : 92);
        } else {
          built.setOrientationVertical?.();
          // Siblings stack left→right → X must clear card width.
          // Generations flow top→bottom → Y must clear card height.
          built
            .setCardXSpacing(tallCards ? cardW + 22 : 292)
            .setCardYSpacing(tallCards ? cardH + 58 : wide ? 168 : 152);
        }

        // Giới hạn số đời hiển thị quanh người làm tâm. Họ lớn
        // (4000-5000 người) render toàn bộ sẽ lag + thẻ nhỏ xíu; mặc
        // định chỉ 5 đời. Người dùng bấm vào một thẻ để đặt làm tâm rồi
        // xem sâu tiếp.
        // family-chart đếm theo "số tầng quanh tâm", nên "3 đời" (tính
        // cả người làm tâm) = depth - 1 tầng mỗi phía. 0 = tất cả.
        const d = chartDepth === 0 ? 999 : chartDepth - 1;
        built.setProgenyDepth?.(d);
        built.setAncestryDepth?.(d);

        // Anchor the chart on the chosen focal (Thuỷ tổ by default).
        // Tô màu đường nối theo giới người CON (con trai vàng kim / con gái vàng hồng)
        // và đỏ cho hôn nhân — đồng bộ với cây 3D. family-chart 0.9 không gọi
        // afterUpdate, nên post-process SVG: mỗi path.link có __data__ =
        // {spouse?, source, target} (source/target là node, một đầu là mảng
        // [cha,mẹ] với link cha-con). Người con = đầu KHÔNG phải mảng.
        const colorLinks = () => {
          const dark = document.documentElement.classList.contains("dark");
          const MARRIAGE = dark ? "#D24545" : "#9B3535";
          node
            .querySelectorAll<SVGPathElement>(".links_view .link")
            .forEach((p) => {
              const d = (
                p as unknown as {
                  __data__?: {
                    spouse?: boolean;
                    source?: unknown;
                    target?: unknown;
                  };
                }
              ).__data__;
              if (!d) return;
              let color = MARRIAGE;
              if (!d.spouse) {
                const parents = Array.isArray(d.source)
                  ? d.source
                  : Array.isArray(d.target)
                    ? d.target
                    : [];
                const child = Array.isArray(d.source) ? d.target : d.source;
                const gender = (
                  child as { data?: { data?: { gender?: string } } } | undefined
                )?.data?.data?.gender;
                const familyKey = (parents as { data?: { id?: string } }[])
                  .map((x) => x?.data?.id ?? "")
                  .sort()
                  .join("+");
                color = linkColor({
                  mode: linkMode,
                  dark,
                  childGender: gender,
                  familyKey,
                });
              }
              // style.stroke (inline) thắng cả presentation attr "#fff" lẫn CSS.
              p.style.stroke = color;
            });
        };

        // Gắn observer NGAY (SVG + .links_view đã tạo bởi createChart, dù rỗng)
        // để tô mọi path.link family-chart thêm vào lúc updateTree/đổi tâm/bung.
        const linksView0 = node.querySelector(".links_view");
        if (linksView0) {
          linkObserver = new MutationObserver(() => {
            if (linkRaf) cancelAnimationFrame(linkRaf);
            linkRaf = requestAnimationFrame(colorLinks);
          });
          linkObserver.observe(linksView0, { childList: true });
        }

        // Without this, family-chart picks an arbitrary first row as
        // "main" and Đời 1 ends up collapsed off-screen.
        if (focal && built.updateMainId) built.updateMainId(focal);
        mainRef.current = focal;

        // updateTree({ initial: true }) calls treeFit which measures the
        // SVG via getBoundingClientRect. Wait one paint frame so the
        // browser has actually laid the container out — otherwise the
        // initial fit anchors at the top-left and cards stay tiny.
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => resolve()),
        );
        if (disposed) return;
        built.updateTree({ initial: true });
        chart = built;
        chartRef.current = built;
        redrawRef.current = () => {
          const { chartData: next, chartDepth: nextDepth } =
            expansionRef.current;
          if (!next || (next === drawn && nextDepth === drawnDepth)) return;
          drawn = next;
          drawnDepth = nextDepth;
          const limit = nextDepth === 0 ? 999 : nextDepth - 1;
          built.setProgenyDepth?.(limit);
          built.setAncestryDepth?.(limit);
          const anchor = anchorRef.current;
          anchorRef.current = null;
          redrawInPlace(node, built, next, anchor);
          requestAnimationFrame(colorLinks);
        };
        // Dữ liệu đã đổi trong lúc cây đang được dựng.
        redrawRef.current();

        // Cây đông người thì "vừa khít" làm chữ nhỏ không đọc được: nếu tỉ lệ vừa
        // khít dưới ngưỡng đọc được thì phóng lên ngưỡng đó và đặt người làm tâm
        // giữa khung (kéo/lăn chuột để xem phần còn lại).
        const currentK = async (): Promise<number> => {
          const svgEl = node.querySelector("svg.main_svg") as
            (SVGSVGElement & { __zoomObj?: unknown }) | null;
          if (!svgEl) return 1;
          const listener = (
            svgEl.__zoomObj ? svgEl : svgEl.parentElement
          ) as Element;
          const { zoomTransform } = await import("d3-zoom");
          return zoomTransform(listener).k;
        };
        const READABLE_K = 0.85;
        const k0 = await currentK();
        if (disposed) return;
        if (k0 < READABLE_K) {
          built.updateTree({
            initial: false,
            tree_position: "main_to_middle",
            scale: READABLE_K,
            transition_time: 0,
          });
        }

        // Khôi phục vị trí đang xem (sau khi sửa người rồi lưu cây dựng lại): về đúng chỗ cũ, không nhảy về thuỷ tổ.
        const snap = readViewSnap(clanId, viewSig);
        if (snap) {
          const svgEl = node.querySelector("svg.main_svg") as
            (SVGSVGElement & { __zoomObj?: { transform: unknown } }) | null;
          const listener = (svgEl?.__zoomObj ? svgEl : svgEl?.parentElement) as
            (Element & { __zoomObj?: { transform: unknown } }) | null;
          const zoomObj = svgEl?.__zoomObj ?? listener?.__zoomObj;
          if (listener && zoomObj) {
            const [{ zoomIdentity }, { select }] = await Promise.all([
              import("d3-zoom"),
              import("d3-selection"),
            ]);
            if (disposed) return;
            select(listener).call(
              zoomObj.transform as never,
              zoomIdentity.translate(snap.x, snap.y).scale(snap.k),
            );
          }
        }

        // Tô link ngay + vài frame sau (phòng updateTree dựng path trễ trong
        // rAF/transition). Observer ở trên lo các lần cập nhật về sau.
        colorLinks();
        requestAnimationFrame(colorLinks);
        requestAnimationFrame(() => requestAnimationFrame(colorLinks));

        // Re-fit on container resize (window resize, drawer expand/collapse,
        // orientation change). family-chart's updateTree with no `initial`
        // and tree_position='fit' (the default) re-runs the same fit math.
        if (typeof ResizeObserver !== "undefined") {
          let last = node.getBoundingClientRect().width;
          resizeObserver = new ResizeObserver(() => {
            const next = node.getBoundingClientRect().width;
            if (Math.abs(next - last) < 1) return; // ignore sub-pixel noise
            last = next;
            // Giữ mức zoom đang xem, chỉ đặt lại người tâm giữa khung.
            void currentK().then((k) =>
              chart?.updateTree(
                k < READABLE_K
                  ? {
                      initial: false,
                      tree_position: "main_to_middle",
                      scale: Math.max(k, 0.2),
                      transition_time: 0,
                    }
                  : { initial: false },
              ),
            );
          });
          resizeObserver.observe(node);
        }
      } catch (err) {
        console.error("family-chart init failed:", err);
      }
    })();

    return () => {
      disposed = true;
      redrawRef.current = null;
      resizeObserver?.disconnect();
      linkObserver?.disconnect();
      if (linkRaf) cancelAnimationFrame(linkRaf);
      if (chart) {
        const z = readZoom(node);
        if (z) writeViewSnap(clanId, { sig: viewSig, ...z, t: Date.now() });
      }
      chartRef.current = null;
      node.innerHTML = "";
    };
  }, [
    f3Data,
    !!chartData,
    focal,
    myPersonId,
    orientation,
    clan.generation_offset,
    clan.display_death_details,
    clan.display_living_full_dob,
    depth,
    cardFrame,
    cardLayout,
    cardAvatar,
    // Quyền sửa quyết định có hàng nút +/sửa ở đáy thẻ (đổi chiều cao thẻ).
    canEdit,
    nameFont,
    cardColors,
    linkMode,
    // Vẽ lại khi quay từ "Trực hệ" về "Cả cây" (container được mount lại).
    view,
    // Vào/ra toàn màn hình → container được portal sang body (node mới)
    // nên phải dựng lại chart vào node đó.
    isFullscreen,
    // 2D ↔ 3D: khung 2D bị gỡ khỏi DOM khi sang 3D, quay lại là một NODE
    // MỚI. Thiếu `mode` ở đây thì effect không chạy lại, chart không được
    // dựng vào node mới, và người dùng thấy CÂY TRỐNG — không lỗi, không
    // báo gì, chỉ là khoảng trắng. Đúng lỗi đã gặp trên production.
    mode,
  ]);

  useEffect(() => {
    const toggled = toggledId(prevExpandedRef.current, expansion.expanded);
    prevExpandedRef.current = expansion.expanded;
    if (toggled) anchorRef.current = toggled;
    redrawRef.current?.();
  }, [chartData, chartDepth, expansion.expanded]);

  // Before the OS print dialog opens (either via our "In" button or
  // OS-level Cmd/Ctrl+P), refit the tree to the printable area.
  // family-chart measures the container via getBoundingClientRect,
  // but `beforeprint` fires while the on-screen layout is still
  // active — the chart would otherwise fit to viewport, not page.
  //
  // The trick: temporarily force the container's inline size to
  // match A3 landscape minus margins + title (40×27 cm rendered as
  // CSS pixels — 96 dpi → 1512×1020). updateTree({initial:true})
  // then fits everything into that target box. The print engine
  // snapshots the resized SVG; the print stylesheet (.f3 width/
  // height in cm) just clips to the same area.
  //
  // afterprint restores the original screen layout.
  useEffect(() => {
    if (typeof window === "undefined") return;
    // 96 dpi assumption — Chrome/Firefox use 96 css px per inch
    // for printable layout regardless of the physical printer.
    const PRINT_PX = {
      w: Math.round((40 / 2.54) * 96),
      h: Math.round((27 / 2.54) * 96),
    };

    let savedWidth = "";
    let savedHeight = "";

    const onBeforePrint = () => {
      const c = chartRef.current;
      const node = containerRef.current;
      if (!c || !node) return;
      savedWidth = node.style.width;
      savedHeight = node.style.height;
      node.style.width = `${PRINT_PX.w}px`;
      node.style.height = `${PRINT_PX.h}px`;
      c.setTransitionTime(0);
      c.updateTree({ initial: true });
    };

    const onAfterPrint = () => {
      const c = chartRef.current;
      const node = containerRef.current;
      if (!c || !node) return;
      node.style.width = savedWidth;
      node.style.height = savedHeight;
      c.setTransitionTime(200);
      c.updateTree({ initial: false });
    };

    window.addEventListener("beforeprint", onBeforePrint);
    window.addEventListener("afterprint", onAfterPrint);
    return () => {
      window.removeEventListener("beforeprint", onBeforePrint);
      window.removeEventListener("afterprint", onAfterPrint);
    };
  }, []);

  // Giá trị đặc biệt của dòng "Tôi" đầu danh sách chọn trung tâm (người đã được xác thực là mình).
  const ME_OPTION = "__me__";

  // Danh sách chọn người làm trung tâm: theo đời rồi theo tên; nhãn kèm đời + năm sinh để
  // phân biệt người trùng tên. Ô chọn tự có ô tìm không dấu.
  const personOptions = useMemo(() => {
    if (!data) return [];
    const off = clan.generation_offset ?? 0;
    return [...data.persons]
      .sort(
        (x, y) =>
          (x.generation ?? 999) - (y.generation ?? 999) ||
          x.full_name.localeCompare(y.full_name, "vi"),
      )
      .map((p) => ({
        value: p.id,
        label: p.full_name,
        leading: (size: number) => <PersonAvatar gender={p.gender} photoUrl={p.photo_path ? photoUrls?.get(p.photo_path) : undefined} size={size} />,
        description: [
          p.generation !== null ? t`Đời ${p.generation - off}` : null,
          p.birth_date ? t`sinh ${p.birth_date.slice(0, 4)}` : null,
        ]
          .filter(Boolean)
          .join(" · ") || undefined,
      }));
  }, [data, clan.generation_offset, photoUrls]);
  // Dòng "Tôi (tên)" đứng đầu danh sách, ngay dưới "Chọn thuỷ tổ làm trung tâm"; chọn thì lấy mình làm tâm.
  const focalOptions = useMemo(() => {
    const me = myPersonId
      ? data?.persons.find((p) => p.id === myPersonId)
      : null;
    return me
      ? [
          { value: ME_OPTION, label: t`Tôi · ${me.full_name}`, leading: (size: number) => <PersonAvatar gender={me.gender} photoUrl={me.photo_path ? photoUrls?.get(me.photo_path) : undefined} size={size} /> },
          ...personOptions,
        ]
      : personOptions;
  }, [data, myPersonId, personOptions, photoUrls]);

  // Phòng ký ức / Xuất sổ / Chia sẻ không phụ thuộc kiểu vẽ cây (chỉ là đường
  // dẫn / dựng PDF từ dữ liệu) nên luôn có, kể cả 3D. Đứng cùng hàng ô tìm kiếm.
  const actionButtons = (
    <div className="flex shrink-0 items-center gap-2">
      {isMember && <MemoryRoomCtaButton clanId={clan.id} />}
      {effectiveRole(clan) !== null && (
        <>
          <ExportBookButton key={clan.id} clan={clan} />
          <ShareTreeButton clanId={clan.id} clanName={clan.name} />
        </>
      )}
    </div>
  );

  // Ô "Đặt người trung tâm" — dùng CHUNG cho cả cây 2D và 3D.
  const focalSearch =
    data && data.persons.length > 0 ? (
      <div className="relative print-hide">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="flex min-w-0 items-center gap-2 sm:flex-1">
            <div className="min-w-0 flex-1">
              {/* Tuỳ chọn + làm mới: icon trong ô, cùng kiểu ô tìm kiếm ở mọi màn danh sách. */}
              <PersonSelect
                id="tree-focal"
                value={focal ?? ""}
                onChange={(v) => {
                  // Dòng đầu "Chọn thuỷ tổ làm trung tâm" (giá trị rỗng) = về Thuỷ tổ mặc định.
                  if (!v) {
                    if (defaultFocal) setFocal(defaultFocal);
                    return;
                  }
                  setFocal(v === ME_OPTION && myPersonId ? myPersonId : v);
                }}
                options={focalOptions}
                emptyLabel={t`Chọn thuỷ tổ làm trung tâm`}
                filterLabel={t`Tìm người làm trung tâm`}
                slots={2}
                rightSlot={
                  <>
                    <RefreshButton
                      clanId={clan.id}
                      cachedVersion={clan.data_version}
                      compact
                      className="h-8 w-8 border-0 bg-transparent text-muted-foreground shadow-none hover:bg-muted"
                    />
                    <button
                      type="button"
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-md hover:bg-muted ${showOpts ? "text-primary" : "text-muted-foreground"}`}
                      onClick={() => setShowOpts((v) => !v)}
                      aria-haspopup="dialog"
                      aria-expanded={showOpts}
                      aria-label={t`Tuỳ chọn`}
                      title={t`Tuỳ chọn`}
                    >
                      <IconSliders className="h-4 w-4" />
                    </button>
                  </>
                }
              />
            </div>
          </div>
          {/* Hàng nút bên cạnh ô chọn người (điện thoại: các nút nằm ở ngăn kéo Tuỳ chọn). "Về Thuỷ tổ" không còn nút riêng vì
              dòng đầu của danh sách chọn người đã là Thuỷ tổ. */}
          <div className="flex items-center justify-end gap-2 max-sm:hidden">
            {!isPhone && actionButtons}
          </div>
        </div>
      </div>
    ) : null;

  /** Mục "tôi gọi người này là gì" trong menu thẻ: bấm sang màn Xưng hô, điền sẵn người đã biết. */
  function kinshipAction(personId: string) {
    // Chưa nhận mình là ai trên cây thì để trống ô của "tôi" cho người dùng tự chọn.
    const me = selfPersonId ? `&a=${selfPersonId}` : "";
    return {
      key: "kinship",
      icon: <IconUsers />,
      title: t`Tôi gọi người này là gì?`,
      desc: t`Mở màn Xưng hô để xem bạn và người này gọi nhau thế nào theo từng miền.`,
      onSelect: () =>
        navigate(`/clans/${clan.id}/people?view=kinship${me}&b=${personId}`),
    };
  }

  const tabs = [
    { id: "2d", label: t`Cây 2D`, icon: <IconTree /> },
    { id: "3d", label: t`Cây 3D`, icon: <IconCube /> },
    { id: "folder", label: t`Thư mục`, icon: <IconFileTree /> },
    { id: "fan", label: t`Quạt`, icon: <IconCompass /> },
    ...(isMember ? [{ id: "ladder", label: t`Bậc thang`, icon: <IconLayers /> }] : []),
  ];

  const showChartControls =
    chartActive && view !== "lineage" && !!data?.persons.length;

  return (
    // Mobile: flex-col, tiêu đề trang đứng trên, rồi tới ô "Đặt người trung tâm".
    <div className="flex flex-col gap-1 sm:block sm:space-y-2">
      {/* Print-only title strip — shows "Họ Nguyễn — Cây gia phả · 2026-06-01"
          at the top of the printed page. The on-screen flow ignores it. */}
      <div className="print-only" aria-hidden="true">
        <h1
          style={{ fontSize: "18pt", fontWeight: 600, marginBottom: "0.4cm" }}
        >
          {clan.name} — {t`Cây gia phả`}
        </h1>
        <p style={{ fontSize: "10pt", color: "#555", marginBottom: "0.6cm" }}>
          {t`In ngày ${new Date().toLocaleDateString(currentIntlTag())}`}
        </p>
      </div>

      <div className="print-hide">
        <PageHeader
          icon={<IconTree className="h-7 w-7" />}
          title={t`Cây gia phả`}
          helpLink={
            <PageGuide
              page="tree"
              tab={mode}
              tabs={tabs}
              hidden={isFullscreen}
              options={{
                showLineage: view === "lineage",
                showOverview: showChartControls,
                showImageExport: showChartControls && SHOW_2D_IMAGE_EXPORT,
              }}
            />
          }
          description={
            view === "lineage"
              ? t`Đường trực hệ — từ tôi về thuỷ tổ, chọn bên nội/ngoại ở từng đời.`
              : t`Sơ đồ phả hệ — zoom/pan, đặt người làm tâm, đổi hướng.`
          }
        />
        <FilterDrawer
          open={showOpts}
          onClose={() => setShowOpts(false)}
          title={t`Tuỳ chọn cây`}
        >
          {isPhone && (
            // Cùng các nút của hàng trên máy tính, hiện đủ nhãn, xếp dọc full chiều ngang.
            <div className="space-y-2 border-b pb-3 [&>div]:flex-col [&>div]:items-stretch [&_:is(a,button)]:w-full [&_:is(a,button)]:justify-start [&_:is(a,button)>span]:!inline [&_:is(a,button)>svg]:mr-1.5 [&_div.relative]:w-full">
              {actionButtons}
            </div>
          )}
          <TreeOptionsPanel
            prefs={prefs}
            mode={mode === "ladder" ? "2d" : mode}
            onModeChange={setMode}
            hideMode
            depth={depth}
            onDepthChange={(d) => setDepth(d as TreeDepth)}
            view={view}
            onViewChange={isMember ? setView : undefined}
            orientation={orientation}
            onOrientationChange={setOrientation}
            paternalOption
            fan={{
              dir: fanPrefs.dir,
              gens: fanPrefs.gens,
              onChange: fanPrefs.setPrefs,
            }}
          />
        </FilterDrawer>
      </div>

      <TabFrame
        bar={
          <UnderlineTabs
            ariaLabel={t`Kiểu hiển thị cây`}
            className={TAB_BAR_IN_FRAME}
            tabs={tabs}
            value={mode}
            onChange={(id) => setMode(id as PageMode)}
          />
        }
      >
        {/* Báo mặc định chỉ hiện một số đời để người dùng biết còn nữa — xem thêm ở Tuỳ chọn. */}
        {/* Mọi tab đều có đúng MỘT dòng mô tả cùng kiểu, để đổi tab không làm khung nhảy. */}
        {/* Tab Bậc thang tự vẽ dòng mô tả (kèm link chọn nhánh) trong LadderView. */}
        {mode !== "ladder" && (
          <div className="print-hide flex items-start gap-1.5 text-sm text-muted-foreground">
            <IconLayers
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span className="min-w-0">
              {mode === "folder" ? (
                t`Danh sách thụt lề từ Thuỷ tổ xuống — bấm mũi tên từng người để mở các nhánh con.`
              ) : mode === "fan" ? (
                t`Biểu đồ quạt quanh người làm tâm — bấm một ô để đổi người làm tâm; hướng và số đời chỉnh ở Tuỳ chọn.`
              ) : mode === "2d" && view === "lineage" ? (
                t`Đường trực hệ — từ tôi về Thuỷ tổ, chọn bên nội/ngoại ở từng đời.`
              ) : (
                <CardCapNote
                  view={mode === "3d" ? "3d" : "2d"}
                  count={mode === "3d" ? count3d : expansion.count}
                  depth={depth}
                  onOptions={() => setShowOpts(true)}
                  book
                />
              )}
            </span>
          </div>
        )}

        {mode === "ladder" ? (
          <BacThangContent />
        ) : mode === "folder" ? (
          // KHÔNG hiện ô "đặt người trung tâm" ở đây: cây thư mục đi từ
          // thuỷ tổ xuống, chưa hỗ trợ đổi gốc — để một ô bấm vào không
          // làm gì còn tệ hơn là không có.
          // Cây thụt sâu nhiều đời: đặt bề ngang tối thiểu rồi cho cuộn ngang trên
          // điện thoại, thay vì ép tên người thành cột hẹp xuống nhiều dòng.
          <>
            <div className="space-y-2 overflow-x-auto">
              <div className="min-w-[640px] sm:min-w-0">
                <Suspense
                  fallback={
                    <p className="p-4 text-sm text-muted-foreground">
                      {t`Đang tải danh sách…`}
                    </p>
                  }
                >
                  <TreeFolderView
                    canAdd={canEdit}
                    backdrop={backdrop}
                    key={`${nameFont}-${avatarStyle}`}
                    clanId={clan.id}
                    source={treeSource}
                    onOptions={() => setShowOpts(true)}
                    actions={!isPhone ? actionButtons : undefined}
                  />
                </Suspense>
              </div>
            </div>
          </>
        ) : mode === "fan" ? (
          <>
            {focalSearch}
            <div className="space-y-2">
              {isLoading && (
                <p className="text-muted-foreground">{t`Đang tải cây…`}</p>
              )}
              {data && (
                <Suspense
                  fallback={
                    <div className="grid h-[calc(100dvh-260px)] min-h-[440px] place-items-center rounded-xl border text-muted-foreground">
                      {t`Đang tải biểu đồ quạt…`}
                    </div>
                  }
                >
                  <FanChartView
                    data={data}
                    focal={focal}
                    onPick={setFocal}
                    cardColors={cardColors}
                    dir={fanPrefs.dir}
                    gens={fanPrefs.gens}
                    backdrop={backdrop}
                    paternalOnly={prefs.paternalOnly}
                    className="h-[calc(100dvh-260px)] min-h-[440px] rounded-xl border"
                  />
                </Suspense>
              )}
            </div>
          </>
        ) : mode === "3d" ? (
          <>
            {focalSearch}
            <div className="space-y-2">
              <Suspense
                fallback={
                  <div className="grid h-[calc(100dvh-260px)] min-h-[440px] place-items-center rounded-xl border text-muted-foreground">
                    {t`Đang tải khung 3D…`}
                  </div>
                }
              >
                <Tree3DView
                  backdrop={backdrop}
                  key={`${nameFont}-${avatarStyle}`}
                  clanId={clan.id}
                  genOffset={clan.generation_offset}
                  focal={focal}
                  depth={depth}
                  onCount={setCount3d}
                  onPersonClick={setMenuPersonId}
                  apiRef={api3dRef}
                  className="h-[calc(100dvh-260px)] min-h-[440px] rounded-xl border"
                />
              </Suspense>
            </div>
          </>
        ) : view === "lineage" ? (
          <LineageContent clanId={clanId} userId={userId} />
        ) : (
          <>
            {isLoading && (
              <p className="text-muted-foreground">{t`Đang tải cây…`}</p>
            )}

            {!isLoading && data && data.persons.length === 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>{t`Chưa có dữ liệu`}</CardTitle>
                  <CardDescription>
                    {canEdit
                      ? t`Bắt đầu bằng cách thêm Thuỷ tổ và người thân, hoặc nhập gia phả từ tệp.`
                      : t`Quản trị/biên tập viên sẽ thêm thành viên trước.`}
                  </CardDescription>
                </CardHeader>
                {canEdit && (
                  <CardFooter className="justify-end">
                    <EmptyTreeActions clanId={clanId} />
                  </CardFooter>
                )}
              </Card>
            )}

            {data && data.persons.length > 0 && (
              <>
                {focalSearch}

                {renderTreeWrap(
                  <div
                    ref={treeWrapRef}
                    className={
                      isFullscreen
                        ? "fixed inset-0 z-[60] bg-background p-2"
                        : "relative"
                    }
                  >
                    {/* Nền phượng / rồng (chọn ở Tuỳ chọn): lớp trang trí sau biểu đồ, rất mờ
                để không át chữ trong thẻ; PNG đen trong suốt nên đảo màu ở giao diện tối. */}
                    <div
                      className={isFullscreen ? "relative h-full" : "relative"}
                    >
                      <TreeBackdrop backdrop={backdrop} />
                      <div
                        ref={containerRef}
                        // The `f3` class is required — family-chart's stylesheet scopes
                        // `svg.main_svg { width:100%; height:100% }` under it. Without
                        // the class, the SVG (and the f3Canvas it lives in) renders at
                        // intrinsic size and the cards clump in the corner.
                        //
                        // CSS-var overrides shift the default saturated blue/pink card
                        // fills toward the paper/oxblood palette from plan §10:
                        // male = cool muted, female = warm muted, text in ink colour.
                        className={`f3 relative border bg-transparent overflow-hidden text-foreground ${
                          isFullscreen
                            ? "h-full max-h-none min-h-0 rounded-lg"
                            : "rounded-lg h-[70vh] min-h-[480px] max-h-[820px]"
                        }`}
                        style={
                          {
                            "--male-color": "var(--tree-card-male)",
                            "--female-color": "var(--tree-card-female)",
                            "--genderless-color": "var(--tree-card-genderless)",
                            "--tree-name-font": nameFontFamily,
                            // Only opt out of native scroll when the chart is
                            // "active" — otherwise we let the page scroll
                            // through, important on phones where the chart
                            // takes up the entire viewport.
                            touchAction: chartActive ? "none" : "auto",
                          } as React.CSSProperties
                        }
                        aria-label={t`Cây gia phả tương tác`}
                      />
                    </div>
                    {!chartActive && (
                      <button
                        type="button"
                        data-testid="tree-activate-overlay"
                        onClick={() => setChartActive(true)}
                        className="absolute inset-0 z-10 flex items-center justify-center rounded-lg bg-card/40 backdrop-blur-[1px] print-hide"
                        style={{ touchAction: "pan-y" }}
                        aria-label={t`Mở chế độ di chuyển cây`}
                      >
                        <span className="px-4 py-2 rounded-full bg-card border shadow text-sm font-medium">
                          {t`Chạm để di chuyển / phóng to cây`}
                        </span>
                      </button>
                    )}
                    {isFullscreen && (
                      <FullscreenHint onExit={toggleFullscreen} />
                    )}
                    {chartActive && (
                      <div
                        className="absolute bottom-2 right-2 z-10 flex flex-col items-end gap-1 print-hide"
                        aria-label={t`Phóng to / thu nhỏ cây`}
                      >
                        {SHOW_2D_IMAGE_EXPORT && (
                          <div className="relative mb-1">
                            <button
                              type="button"
                              onClick={() => setExportMenuOpen((v) => !v)}
                              disabled={savingImg || savingSvg}
                              aria-haspopup="menu"
                              aria-expanded={exportMenuOpen}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-card/90 border shadow-sm text-foreground hover:bg-card hover:border-primary backdrop-blur-sm disabled:opacity-60"
                              aria-label={t`Xuất ảnh cây gia phả`}
                              title={
                                savingImg || savingSvg
                                  ? t`Đang xuất…`
                                  : t`Xuất ảnh cây (PNG / SVG)`
                              }
                            >
                              <IconDownload className="h-4 w-4" />
                            </button>
                            {exportMenuOpen && (
                              <>
                                {/* Nền bắt click ra ngoài để đóng popup. */}
                                <button
                                  type="button"
                                  aria-hidden="true"
                                  tabIndex={-1}
                                  onClick={() => setExportMenuOpen(false)}
                                  className="fixed inset-0 z-10 cursor-default"
                                />
                                <div
                                  role="menu"
                                  className="absolute right-full top-0 z-20 mr-2 w-56 overflow-hidden rounded-lg border bg-card shadow-lg"
                                >
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      setExportMenuOpen(false);
                                      exportTreeImage();
                                    }}
                                    className="flex w-full items-start gap-2 px-3 py-2.5 text-left hover:bg-muted"
                                  >
                                    <IconDownload className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                                    <span className="min-w-0">
                                      <span className="block text-sm font-medium">
                                        {t`Ảnh PNG`}
                                      </span>
                                      <span className="block text-xs text-muted-foreground">
                                        {t`Ảnh thường — phần đang xem`}
                                      </span>
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      setExportMenuOpen(false);
                                      exportTreeSvg();
                                    }}
                                    className="flex w-full items-start gap-2 border-t px-3 py-2.5 text-left hover:bg-muted"
                                  >
                                    <IconDownload className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                                    <span className="min-w-0">
                                      <span className="block text-sm font-medium">
                                        {t`Ảnh vector (SVG)`}
                                      </span>
                                      <span className="block text-xs text-muted-foreground">
                                        {t`Cả cây — in khổ lớn, phóng to không vỡ`}
                                      </span>
                                    </span>
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        )}
                        <MiniMapToggle className="mb-1 inline-flex h-9 w-9 items-center justify-center rounded-md bg-card/90 border shadow-sm text-foreground hover:bg-card hover:border-primary backdrop-blur-sm" />
                        <button
                          type="button"
                          onClick={() =>
                            chartRef.current?.updateTree({
                              initial: false,
                              tree_position: "fit",
                            })
                          }
                          className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-card/90 border shadow-sm text-foreground hover:bg-card hover:border-primary backdrop-blur-sm mb-1"
                          aria-label={t`Toàn cảnh`}
                          title={t`Toàn cảnh`}
                        >
                          <IconOverview className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          data-testid="tree-fullscreen"
                          onClick={toggleFullscreen}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-card/90 border shadow-sm text-foreground hover:bg-card hover:border-primary backdrop-blur-sm mb-1"
                          aria-label={
                            isFullscreen
                              ? t`Thoát toàn màn hình`
                              : t`Xem toàn màn hình`
                          }
                          title={
                            isFullscreen
                              ? t`Thoát toàn màn hình`
                              : t`Xem toàn màn hình`
                          }
                        >
                          {isFullscreen ? (
                            <IconMinimize className="h-4 w-4" />
                          ) : (
                            <IconMaximize className="h-4 w-4" />
                          )}
                        </button>
                        <button
                          type="button"
                          data-testid="tree-zoom-in"
                          onClick={() => zoomBy(1.3)}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-card/90 border shadow-sm text-foreground hover:bg-card hover:border-primary backdrop-blur-sm text-lg font-medium"
                          aria-label={t`Phóng to`}
                          title={t`Phóng to`}
                        >
                          +
                        </button>
                        <button
                          type="button"
                          data-testid="tree-zoom-out"
                          onClick={() => zoomBy(1 / 1.3)}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-card/90 border shadow-sm text-foreground hover:bg-card hover:border-primary backdrop-blur-sm text-lg font-medium"
                          aria-label={t`Thu nhỏ`}
                          title={t`Thu nhỏ`}
                        >
                          −
                        </button>
                      </div>
                    )}
                    {chartActive && (
                      // Màn cảm ứng: chừa chỗ cho nút "Khoá để cuộn trang" ở góc trên.
                      <F3MiniMap
                        rootRef={containerRef}
                        className="right-2 top-2 [@media(hover:none)]:top-12"
                      />
                    )}
                    {chartActive && (
                      <button
                        type="button"
                        onClick={() => setChartActive(false)}
                        className="hidden [@media(hover:none)]:inline-flex absolute top-2 right-2 z-10 items-center gap-1 px-2.5 py-1.5 rounded-md bg-card/90 border shadow text-xs font-medium backdrop-blur-sm print-hide"
                        style={{ touchAction: "pan-y" }}
                        title={t`Tắt chế độ di chuyển cây để cuộn trang`}
                      >
                        {t`Khoá để cuộn trang`}
                      </button>
                    )}
                    {/* Cách xem — hướng dẫn + chú thích: component dùng chung với trang Chia sẻ. */}
                    <TreeGuide
                      cardColors={cardColors}
                      linkMode={linkMode}
                      clickAction="menu"
                      extra={
                        showDeceasedDetails ? (
                          <span className="inline-flex items-center gap-1">
                            <b style={{ color: "var(--tree-death-note)" }}>
                              Aa
                            </b>{" "}
                            {t`Chữ đỏ: người đã mất (tuổi thọ, ngày giỗ)`}
                          </span>
                        ) : undefined
                      }
                    />
                  </div>,
                )}
                <p className="text-xs text-muted-foreground print-hide">
                  {chartActive
                    ? t`Vuốt để di chuyển, kéo 2 ngón để phóng to/thu nhỏ. Chạm vào thẻ người để mở rộng nhánh.`
                    : t`Khoá để cuộn trang. Chạm vào ảnh cây để mở chế độ di chuyển.`}
                </p>
              </>
            )}

            <InlawBadgeDialog
              personId={badgePersonId}
              userId={userId}
              viewingClanId={clan.id}
              onClose={() => setBadgePersonId(null)}
            />
          </>
        )}

        <RelationSheet
          open={editPersonId !== null}
          title={t`Sửa thông tin`}
          onClose={() => setEditPersonId(null)}
        >
          {editPersonId && (
            <EditPersonForm
              clanId={clan.id}
              personId={editPersonId}
              onSaved={() => setEditPersonId(null)}
              onCancel={() => setEditPersonId(null)}
            />
          )}
        </RelationSheet>

        <PersonActionDialog
          open={menuPersonId !== null}
          name={
            data?.persons.find((p) => p.id === menuPersonId)?.full_name ?? ""
          }
          subtitle={t`Cây gia phả ${clan.name}`}
          onClose={() => setMenuPersonId(null)}
          actions={
            menuPersonId
              ? [
                  {
                    key: "detail",
                    icon: <IconUser />,
                    title: t`Xem chi tiết`,
                    desc: t`Mở hồ sơ đầy đủ ở ngăn bên cạnh: tiểu sử, quan hệ, ngày giỗ, ảnh… Bạn vẫn ở lại trang cây.`,
                    onSelect: () =>
                      openPanel("person-view", { pid: menuPersonId }),
                  },
                  ...(isMember && menuPersonId !== selfPersonId
                    ? [kinshipAction(menuPersonId)]
                    : []),
                  {
                    key: "focus",
                    icon: <IconTree />,
                    title: t`Xem nhánh người này trên cây`,
                    desc: t`Đưa người này vào giữa cây để thấy ngay tổ tiên và con cháu quanh họ.`,
                    onSelect: () => {
                      if (mode === "3d")
                        return api3dRef.current?.focus(menuPersonId);
                      // Đang mở rộng: dữ liệu đã cắt quanh người trung tâm cũ → dựng lại quanh người mới.
                      if (expansion.expanded.length > 0) {
                        expansion.reset();
                        setFocal(menuPersonId);
                        return;
                      }
                      chartRef.current?.updateMainId?.(menuPersonId);
                      mainRef.current = menuPersonId;
                      chartRef.current?.updateTree({});
                    },
                  },
                  {
                    key: "ladder",
                    icon: <IconLayers />,
                    title: t`Quan hệ và dòng dõi`,
                    desc: t`Mở "bậc thang" các đời: tổ tiên đi lên, con cháu đi xuống của người này, mỗi bậc một thế hệ.`,
                    onSelect: () =>
                      navigate(
                        `/clans/${clan.id}/people?view=ladder&p=${menuPersonId}`,
                      ),
                  },
                  ...(branch.canExpand(menuPersonId)
                    ? [
                        {
                          key: "expand",
                          icon: <IconPlus />,
                          title: branch.isExpanded(menuPersonId)
                            ? t`Thu gọn nhánh này`
                            : t`Mở rộng nhánh này`,
                          desc: branch.isExpanded(menuPersonId)
                            ? t`Ẩn phần đã mở thêm của người này, giữ nguyên cây đang xem.`
                            : t`Hiện thêm cha mẹ và con cháu của người này ngay trên cây đang xem, không đổi người trung tâm.`,
                          onSelect: () => branch.toggle(menuPersonId),
                        },
                      ]
                    : []),
                  ...(canEdit
                    ? [
                        {
                          key: "add",
                          icon: <IconUserPlus />,
                          title: t`Thêm người`,
                          desc: t`Thêm con, vợ/chồng hoặc cha/mẹ cho người này, nhập nhanh vài thông tin.`,
                          onSelect: () => setQuickAddPersonId(menuPersonId),
                        },
                        {
                          key: "edit",
                          icon: <IconPencil />,
                          title: t`Chỉnh sửa`,
                          desc: t`Sửa tên, ngày sinh, ngày mất, nơi ở và các thông tin khác của người này.`,
                          onSelect: () => setEditPersonId(menuPersonId),
                        },
                      ]
                    : []),
                ]
              : []
          }
        />

        <QuickAddSheet
          open={quickAddPersonId !== null}
          onClose={() => setQuickAddPersonId(null)}
          clanId={clan.id}
          personId={quickAddPersonId ?? ""}
        />
      </TabFrame>
    </div>
  );
}

// ─── In-law badge popup ──────────────────────────────────────────────

/**
 * Lightweight modal that pops up from the tree when the user taps a
 * "↔" badge. Lists every confirmed link the focal person is part of,
 * showing the peer projection via get_link_peek — same data path
 * PersonDetail uses, so visibility/masking is consistent.
 */
function InlawBadgeDialog({
  personId,
  userId,
  viewingClanId,
  onClose,
}: {
  personId: string | null;
  userId: string;
  viewingClanId: string;
  onClose: () => void;
}) {
  const open = !!personId;

  // ESC + body-scroll lock
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const releaseScroll = lockBodyScroll();
    return () => {
      window.removeEventListener("keydown", onKey);
      releaseScroll();
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-lg border bg-card shadow-lg overflow-hidden"
      >
        <header className="border-b px-5 py-3 flex items-center justify-between">
          <h2 className="font-semibold inline-flex items-center gap-2">
            <span aria-hidden="true">↔</span>
            {t`Liên kết`}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t`Đóng`}
            className="h-8 w-8 inline-flex items-center justify-center rounded-md hover:bg-muted text-muted-foreground"
          >
            ✕
          </button>
        </header>
        <div className="p-5">
          <InlawBadgeBody
            personId={personId!}
            userId={userId}
            viewingClanId={viewingClanId}
          />
        </div>
      </div>
    </div>
  );
}

function InlawBadgeBody({
  personId,
  userId,
  viewingClanId,
}: {
  personId: string;
  userId: string;
  viewingClanId: string;
}) {
  // Reuse PersonDetail's typed helper + the canonical "person-links"
  // cache prefix so mutations (revoke / accept / propose) invalidate
  // this query too. The earlier one-off ["tree-inlaw-dialog", personId]
  // key sat outside the inlaws invalidation set and went stale after
  // every state change.
  const { data: links, isLoading } = useQuery({
    queryKey: queryKeys.personLinksForPerson(personId, userId),
    queryFn: () => listLinksForPerson(personId, undefined, "all"),
    enabled: !!userId,
  });
  if (isLoading)
    return <p className="text-sm text-muted-foreground">{t`Đang tải…`}</p>;
  if (!links || links.length === 0)
    return (
      <p className="text-sm text-muted-foreground">{t`Không còn liên kết nào.`}</p>
    );
  return (
    <div className="space-y-5">
      {links.map((l, idx) => (
        <div key={l.id}>
          {idx > 0 && <hr className="my-5 border-t" />}
          <p className="mb-2 text-xs font-medium text-primary">
            {linkTypeFromSide(l.link_type, l.clan_a_id === viewingClanId)}
          </p>
          <InlawFamilyCard linkId={l.id} viewingClanId={viewingClanId} />
        </div>
      ))}
    </div>
  );
}

// ─── Export sổ PDF button ──────────────────────────────────────────
// Lazy-imports the PDF renderer (react-pdf bundle is heavy) so the
// Tree page still loads quickly when the user never clicks export.

const EXPORT_DENSITY: { v: number; label: string }[] = lazyMessages([
  { v: 12, label: msg`Gọn — thẻ to, dễ đọc` },
  { v: 24, label: msg`Vừa (mặc định)` },
  { v: 45, label: msg`Nhiều người mỗi trang` },
  { v: 80, label: msg`Tối đa — thẻ nhỏ, ít trang` },
]) as unknown as { v: number; label: string }[];

/** Lựa chọn của lần xuất sổ gần nhất, nhớ riêng từng dòng họ trên trình duyệt này. */
const exportPrefsKey = (clanId: string) => `book-export:${clanId}`;

function loadExportPrefs(clanId: string) {
  const fallback = {
    perPage: 24,
    folderTree: true,
    treeUnlinked: false,
    directoryOrder: "generation" as "generation" | "branch" | "combined",
    inLaws: true,
    timeline: false,
    stats: false,
    mapPage: false,
    singlePage: false,
    watermark: "phoenix" as BookWatermarkId | "",
    border: "vine" as "vine" | "fret",
    banner: "" as BookBannerId | "",
    bannerText: "",
  };
  try {
    const saved = JSON.parse(
      localStorage.getItem(exportPrefsKey(clanId)) ?? "{}",
    );
    const prefs = { ...fallback, ...saved };
    // Mẫu hình có thể đã bị gỡ ở bản sau: quay về mặc định.
    if (prefs.watermark && !(prefs.watermark in BOOK_WATERMARKS))
      prefs.watermark = fallback.watermark;
    if (prefs.banner && !(prefs.banner in BOOK_BANNERS))
      prefs.banner = fallback.banner;
    return prefs as typeof fallback;
  } catch {
    return fallback;
  }
}

/** Một nhóm cấu hình trong hộp Xuất sổ; bấm tiêu đề để thu gọn / mở rộng. */
function ExportCard({
  title,
  hint,
  defaultOpen,
  children,
}: {
  title: string;
  hint: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  return (
    <details
      open={defaultOpen}
      className="group rounded-xl border border-border bg-card"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          {title}
          <span className="mt-0.5 block text-xs font-normal leading-relaxed text-muted-foreground">
            {hint}
          </span>
        </span>
        <IconChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-4 border-t border-border p-3">{children}</div>
    </details>
  );
}

/** Một ô trong hộp Xuất sổ: nhãn, điều khiển, mô tả nhỏ bên dưới. */
function ExportField({
  label,
  hint,
  children,
}: {
  label: string;
  hint: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium">{label}</p>
      {children}
      <p className="text-xs leading-relaxed text-muted-foreground">
        {hint}
      </p>
    </div>
  );
}

function ExportBookButton({ clan }: { clan: ClanDetail }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [stage, setStage] =
    useState<Parameters<typeof exportStageLabel>[0]>(null);
  const [open, setOpen] = useState(false);
  const [saved] = useState(() => loadExportPrefs(clan.id));
  const [perPage, setPerPage] = useState(saved.perPage);
  const [folderTree, setFolderTree] = useState(saved.folderTree);
  const [treeUnlinked, setTreeUnlinked] = useState(saved.treeUnlinked);
  const [directoryOrder, setDirectoryOrder] = useState(saved.directoryOrder);
  const [inLaws, setInLaws] = useState(saved.inLaws);
  const [timeline, setTimeline] = useState(saved.timeline);
  const [stats, setStats] = useState(saved.stats);
  const [mapPage, setMapPage] = useState(saved.mapPage);
  const [singlePage, setSinglePage] = useState(saved.singlePage);
  const [watermark, setWatermark] = useState(saved.watermark);
  const [border, setBorder] = useState(saved.border);
  const [banner, setBanner] = useState(saved.banner);
  const [bannerText, setBannerText] = useState(saved.bannerText);

  async function doExport() {
    if (busy) return;
    setOpen(false);
    setBusy(true);
    try {
      localStorage.setItem(
        exportPrefsKey(clan.id),
        JSON.stringify({
          perPage,
          folderTree,
          treeUnlinked,
          directoryOrder,
          inLaws,
          timeline,
          stats,
          mapPage,
          singlePage,
          watermark,
          border,
          banner,
          bannerText,
        }),
      );
    } catch {
      // Trình duyệt chặn bộ nhớ: vẫn xuất bình thường, chỉ không nhớ.
    }
    try {
      const { downloadClanBookPdf } = await import("@/lib/pdf/exportClanBook");
      await downloadClanBookPdf(clan, {
        tree: true,
        detail: true,
        treePerPage: perPage,
        treeSinglePage: singlePage,
        folderTree,
        treeUnlinked,
        directoryOrder,
        inLaws,
        timeline,
        stats,
        map: mapPage,
        watermark: watermark || null,
        border,
        banner: banner || null,
        bannerText,
        onProgress: setStage,
      });
      track("export", { kind: "clan_book_pdf", from: "tree" });
      toast.success(t`Đã tải sổ PDF`);
    } catch (e) {
      toast.error(t`Không xuất được`, { description: (e as Error).message });
    } finally {
      setBusy(false);
      setStage(null);
    }
  }

  return (
    <div className="relative">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="px-2.5 sm:px-3"
        onClick={() => setOpen(true)}
        disabled={busy}
        aria-label={t`Xuất sổ PDF`}
        title={t`Xuất toàn bộ thông tin dòng họ thành sổ PDF`}
      >
        <IconDownload className="h-4 w-4 sm:mr-1.5" />
        <span className="hidden sm:inline">
          {busy ? exportStageLabel(stage) : t`Xuất sổ`}
        </span>
      </Button>
      <SidePanel
        open={open}
        title={t`Xuất sổ PDF`}
        subtitle={t`Toàn bộ thông tin dòng họ thành một cuốn sổ PDF.`}
        onClose={() => setOpen(false)}
        guard={false}
      >
        <div className="flex flex-1 flex-col space-y-3">
          <ExportCard
            title={t`Bìa và trang trí`}
            hint={t`Hoành phi, khung viền và hình nền của sổ.`}
            defaultOpen
          >
            <ExportField
              label={t`Hoành phi trang bìa`}
              hint={t`Tên dòng họ in uốn cong trên tấm hoành phi ở bìa.`}
            >
              <Select
                value={banner}
                onChange={(e) => setBanner(e.target.value as BookBannerId | "")}
                icon={<IconGrid />}
                aria-label={t`Hoành phi trang bìa`}
              >
                <option value="">{t`Không có`}</option>
                {Object.entries(BOOK_BANNERS).map(([id, b]) => (
                  <option key={id} value={id}>
                    {b.label}
                  </option>
                ))}
              </Select>
              {banner && (
                <img
                  src={bannerSrc(banner)}
                  alt={BOOK_BANNERS[banner].label}
                  className="mx-auto max-h-28 w-auto max-w-full"
                />
              )}
            </ExportField>
            {banner && (
              <ExportField
                label={t`Chữ trên hoành phi`}
                hint={t`Để trống là tên dòng họ. Tên dài nên gõ bản ngắn cho dễ đọc.`}
              >
                <input
                  value={bannerText}
                  onChange={(e) => setBannerText(e.target.value)}
                  maxLength={60}
                  aria-label={t`Chữ trên hoành phi`}
                  placeholder={t`Ví dụ: ${clan.name}`}
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
                />
              </ExportField>
            )}
            <ExportField
              label={t`Khung viền trang`}
              hint={t`Đường viền trang trí quanh mọi trang.`}
            >
              <Select
                value={border}
                onChange={(e) => setBorder(e.target.value as "vine" | "fret")}
                icon={<IconGrid />}
                aria-label={t`Khung viền trang`}
              >
                <option value="vine">{t`Hoa dây (mặc định)`}</option>
                <option value="fret">{t`Hồi văn`}</option>
              </Select>
            </ExportField>
            <ExportField
              label={t`Hình nền mờ`}
              hint={t`In chìm, rất nhạt, dưới mọi trang của sổ.`}
            >
              <Select
                value={watermark}
                onChange={(e) =>
                  setWatermark(e.target.value as BookWatermarkId | "")
                }
                icon={<IconGrid />}
                aria-label={t`Hình nền mờ của sổ`}
              >
                <option value="">{t`Không có`}</option>
                {Object.entries(BOOK_WATERMARKS).map(([id, w]) => (
                  <option key={id} value={id}>
                    {w.label}
                  </option>
                ))}
              </Select>
            </ExportField>
          </ExportCard>
          <ExportCard
            title={t`Sơ đồ cây`}
            hint={t`Cách vẽ cây gia phả và chia trang để in.`}
          >
            <ExportField
              label={t`Trang sơ đồ cây`}
              hint={
                singlePage
                  ? t`Cả sơ đồ liền trên một trang, khổ giấy tự tính theo cây — hợp để xem trên máy hoặc in khổ lớn.`
                  : t`Sơ đồ được chia thành nhiều trang A4, đóng được thành sách.`
              }
            >
              <Select
                value={singlePage ? "single" : "paged"}
                onChange={(e) => setSinglePage(e.target.value === "single")}
                icon={<IconGrid />}
                aria-label={t`Cách trình bày sơ đồ cây`}
              >
                <option value="paged">{t`Mọi trang khổ A4, để in thành sách (mặc định)`}</option>
                <option value="single">{t`Một trang lớn chứa cả cây`}</option>
              </Select>
            </ExportField>
            {!singlePage && (
              <ExportField
                label={t`Số người mỗi trang sơ đồ`}
                hint={t`Dòng họ nhỏ (ít người mỗi đời) chọn “Gọn” để thẻ to, nhiều đời vẫn đẹp trên một trang. Họ đông chọn mức cao để gói nhiều người/trang.`}
              >
                <Select
                  value={perPage}
                  onChange={(e) => setPerPage(Number(e.target.value))}
                  icon={<IconGrid />}
                  aria-label={t`Số người mỗi trang sơ đồ`}
                >
                  {EXPORT_DENSITY.map((o) => (
                    <option key={o.v} value={o.v}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              </ExportField>
            )}
            <label className="flex items-start gap-2 pt-1 text-sm">
              <CheckControl
                type="checkbox"
                className="mt-0.5"
                checked={folderTree}
                onChange={(e) => setFolderTree(e.target.checked)}
              />
              <span>
                {t`Kèm trang “Sơ đồ cây gia phả” (dạng thư mục)`}
                <span className="block text-xs leading-relaxed text-muted-foreground">
                  <Trans>
                    Cả dòng họ liền một cột, mỗi người một dòng; chia trang A4
                    khi chọn in thành sách.
                  </Trans>
                </span>
              </span>
            </label>
            <label className="flex items-start gap-2 pt-1 text-sm">
              <CheckControl
                type="checkbox"
                className="mt-0.5"
                checked={treeUnlinked}
                onChange={(e) => setTreeUnlinked(e.target.checked)}
              />
              <span>
                {t`Kèm cả thành viên chưa gắn vào cây`}
                <span className="block text-xs leading-relaxed text-muted-foreground">
                  <Trans>
                    Những người chưa nối được tới Thuỷ tổ (chưa có cha mẹ trong
                    cây) sẽ xếp rời ở cuối sơ đồ. Mặc định tắt cho cây gọn đẹp;
                    danh bạ trong sổ vẫn có đủ mọi người.
                  </Trans>
                </span>
              </span>
            </label>
          </ExportCard>
          <ExportCard
            title={t`Nội dung trong sổ`}
            hint={t`Thứ tự danh bạ và các trang kèm thêm.`}
          >
            <ExportField
              label={t`Thứ tự liệt kê trong danh bạ`}
              hint={t`Theo đời: hết đời 1 sang đời 2, dễ nhận vai vế. Theo chi: đi hết một chi rồi sang chi khác, dễ nắm từng nhánh. Dòng họ lớn nên chọn kiểu kết hợp.`}
            >
              <Select
                icon={<IconList />}
                aria-label={t`Thứ tự liệt kê trong danh bạ`}
                value={directoryOrder}
                onChange={(e) =>
                  setDirectoryOrder(e.target.value as typeof directoryOrder)
                }
              >
                <option value="generation">{t`Theo đời (hợp dựng)`}</option>
                <option value="branch">{t`Theo chi (đơn dựng)`}</option>
                <option value="combined">{t`Theo chi, trong chi theo đời`}</option>
              </Select>
            </ExportField>
            <label className="flex items-start gap-2 pt-1 text-sm">
              <CheckControl
                type="checkbox"
                className="mt-0.5"
                checked={inLaws}
                onChange={(e) => setInLaws(e.target.checked)}
              />
              <span>
                {t`Kèm mục “Dâu / rể kết hôn vào họ”`}
                <span className="block text-xs leading-relaxed text-muted-foreground">
                  <Trans>
                    Xếp theo đời của vợ/chồng trong họ. Dâu rể đã có tên kèm bên
                    vợ/chồng ở phần Phả hệ, nên có thể bỏ chọn cho sổ gọn hơn.
                  </Trans>
                </span>
              </span>
            </label>
            <label className="flex items-start gap-2 pt-1 text-sm">
              <CheckControl
                type="checkbox"
                className="mt-0.5"
                checked={timeline}
                onChange={(e) => setTimeline(e.target.checked)}
              />
              <span>
                {t`Kèm trang “Dòng thời gian”`}
                <span className="block text-xs leading-relaxed text-muted-foreground">
                  <Trans>
                    Các mốc của dòng họ xếp theo trục dọc, mỗi mốc một con dấu
                    năm — cùng kiểu với dòng thời gian trên trang chia sẻ.
                  </Trans>
                </span>
              </span>
            </label>
            <label className="flex items-start gap-2 pt-1 text-sm">
              <CheckControl
                type="checkbox"
                className="mt-0.5"
                checked={stats}
                onChange={(e) => setStats(e.target.checked)}
              />
              <span>
                {t`Kèm trang “Số liệu dòng họ”`}
                <span className="block text-xs leading-relaxed text-muted-foreground">
                  <Trans>
                    Số thành viên, số đời, tỉ lệ nam – nữ, còn sống – đã mất và
                    số người theo từng đời — giống phần Số liệu ở Tổng quan.
                  </Trans>
                </span>
              </span>
            </label>
            <label className="flex items-start gap-2 pt-1 text-sm">
              <CheckControl
                type="checkbox"
                className="mt-0.5"
                checked={mapPage}
                onChange={(e) => setMapPage(e.target.checked)}
              />
              <span>
                {t`Kèm trang “Bản đồ dòng họ”`}
                <span className="block text-xs leading-relaxed text-muted-foreground">
                  <Trans>
                    Bản đồ Việt Nam tô theo số con cháu từng tỉnh. Cần đã nhập
                    “Nơi ở hiện tại” cho các thành viên; chưa có dữ liệu thì
                    trang này không xuất hiện.
                  </Trans>
                </span>
              </span>
            </label>
          </ExportCard>
          <PanelActionBar>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              <IconX className="h-4 w-4 mr-1.5" />
              {t`Đóng`}
            </Button>
            <Button type="button" onClick={doExport} disabled={busy}>
              <IconDownload className="h-4 w-4 mr-1.5" />
              {t`Tải PDF`}
            </Button>
          </PanelActionBar>
        </div>
      </SidePanel>
    </div>
  );
}
