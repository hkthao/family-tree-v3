import { useQuery } from "@tanstack/react-query";

import { idsWithinDepth } from "@/lib/tree/depthFilter";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
} from "react";
import { readAvatarStyle } from "@/lib/familyChartAdapter";
import {
  nameFontFamily as fontFamilyOf,
  readNameFontId,
} from "@/lib/tree/nameFonts";
import { createPortal } from "react-dom";

import { TreeBackdrop } from "@/components/tree/TreeBackdrop";
import type { Backdrop } from "@/lib/tree/viewPrefs";
import { TreeControls } from "@/components/tree/TreeControls";
import { TreeMiniMap } from "@/components/tree/TreeMiniMap";
import type { MiniPoint, MiniScene } from "@/lib/tree/miniMap";
import type { ForceGraph3DInstance, NodeObject } from "3d-force-graph";
import {
  CanvasTexture,
  Fog,
  LinearFilter,
  MOUSE,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  TOUCH,
  Vector3,
  type PerspectiveCamera,
} from "three";

import { bloodlineIds } from "@/lib/bloodline";
import { displayGen } from "@/lib/displayGeneration";
import { getSignedPhotoUrlMap, PHOTO_URL_STALE_MS } from "@/lib/photoUpload";
import { CARD_BUDGET } from "@/lib/tree/expandView";
import { layoutFamilyTree } from "@/lib/tree/layout3d";
import { getTreeData, type TreeData } from "@/lib/queries/tree";
import { subscribeTheme } from "@/lib/theme";

import { t } from "@lingui/core/macro";
/** Việc trang cha nhờ cây 3D làm từ menu của một người. */
export type Tree3DApi = {
  /** Đưa người này vào giữa, làm nổi người thân trực tiếp. */
  focus: (id: string) => void;
  canExpand: (id: string) => boolean;
  isExpanded: (id: string) => boolean;
  toggle: (id: string) => void;
};

type GraphInstance = ForceGraph3DInstance;

type GLink = { source: string; target: string; kind: "parent" | "marriage" };
type GNode = NodeObject & {
  name: string;
  gender: "M" | "F";
  isRoot: boolean;
  inLaw: boolean; // dâu/rể (kết hôn vào, không mang dòng máu)
  years: string;
  gen: number | null;
  tier: number | null; // đời (số thô) để ghim toạ độ dọc; dâu/rể = đời vợ/chồng
  color: string;
  img: string;
  avatar: string;
  childCount: number; // số con trực tiếp (badge + biết có mở rộng được không)
  childLinks?: GLink[]; // cạnh cha→con (mở rộng dần đi theo cạnh này)
  spouseLinks?: GLink[]; // cạnh hôn nhân (kéo dâu/rể xuất hiện cùng vợ/chồng)
  collapsed?: boolean; // đang thu gọn nhánh con?
};

type Palette = ReturnType<typeof palette>;

/** Bảng màu bám theo theme sáng/tối của app (khớp token trong index.css). */
function palette(dark: boolean) {
  return dark
    ? {
        bg: "#1A1612", // --background
        card: "#2E211B", // sơn mài nâu
        cardName: "#EFE9DB", // --foreground (cream)
        cardYears: "#BAB1A3", // --muted-foreground
        photoBg: "#2B2520", // --muted
        link: "#8A6B2E",
        linkText: "#9C9082",
        marriage: "#D24545", // --primary (oxblood, dark) — cạnh hôn nhân
        root: "#E26B6B", // đỏ son sáng — thuỷ tổ
        male: "#D4A94A", // vàng kim
        female: "#D99A8C", // vàng hồng
        faint: "#3A3228", // đường nối ngoài người đang chọn
      }
    : {
        bg: "#E4E1DA", // --background
        card: "#F7F0E0", // trắng ngà
        cardName: "#2A2320", // --foreground (ink)
        cardYears: "#7A6F66", // --muted-foreground
        photoBg: "#ECE6DA",
        link: "#D9C08A",
        linkText: "#8A7F72",
        marriage: "#9B3535", // --primary (oxblood, light) — cạnh hôn nhân
        root: "#9B3535", // đỏ son — thuỷ tổ
        male: "#B8862A", // vàng kim
        female: "#C27B6A", // vàng hồng
        faint: "#CFC9BC", // đường nối ngoài người đang chọn
      };
}

function isDarkNow() {
  return (
    typeof document !== "undefined" &&
    document.documentElement.classList.contains("dark")
  );
}

const DEFAULT_AVATARS_ROYAL = {
  M: "/avatars/male-royal.svg",
  F: "/avatars/female-royal.svg",
};
const DEFAULT_AVATARS_CLASSIC = {
  M: "/avatars/male.png",
  F: "/avatars/female.png",
};

/** Khoảng cách máy quay đọc được tên trên thẻ. */
const READ_DIST = 135;
/** Góc nhìn chếch từ trên xuống (radian) để thấy được độ sâu của tháp. */
const TILT = 0.38;
/** Cây từ chừng này người trở xuống thì mở ra thấy trọn. */
const SMALL_TREE = 20;
/** Chừa lề (đơn vị thế giới) để thẻ ở mép không bị cắt khi xem toàn cảnh. */
const CARD_PAD = 60;

/** Độ đậm của thẻ không liên quan tới người đang chọn. */
const DIM = 0.18;

/** Kích thước canvas (px logic) của thẻ node. */
const CARD_W = 260;
const CARD_H = 340;

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Ngắt tên thành tối đa `maxLines` dòng vừa bề rộng, dòng cuối thêm "…". */
function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width <= maxWidth || !line) {
      line = next;
    } else {
      lines.push(line);
      line = w;
      if (lines.length === maxLines - 1) break;
    }
  }
  let rest = line;
  const used = lines.join(" ");
  rest = text.slice(used.length).trim();
  if (lines.length < maxLines) lines.push(rest);
  // Nếu còn dư chữ ở dòng cuối → cắt bớt + "…".
  const last = lines[lines.length - 1] ?? "";
  if (ctx.measureText(last).width > maxWidth) {
    let s = last;
    while (s.length > 1 && ctx.measureText(`${s}…`).width > maxWidth)
      s = s.slice(0, -1);
    lines[lines.length - 1] = `${s}…`;
  }
  return lines.filter(Boolean);
}

const loadImage = (src: string) =>
  new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });

/**
 * Node + link cho 3d-force-graph. GỒM CẢ dâu/rể (kết hôn vào) — nối bằng cạnh
 * hôn nhân. Vì có dâu/rể + hôn nhân nên KHÔNG dùng dagMode (sẽ tạo chu trình);
 * thay vào đó mỗi node được GHIM toạ độ dọc theo `tier` (đời) ở component.
 */
function buildGraph(
  data: TreeData,
  genOffset: number,
  photoUrls: Map<string, string> | undefined,
  pal: Palette,
  /** Chỉ giữ những người này; null = cả cây. Xem lib/tree/depthFilter. */
  keepIds: Set<string> | null,
  avatars: { M: string; F: string },
): { nodes: GNode[]; links: GLink[] } {
  const personById = new Map(data.persons.map((p) => [p.id, p]));
  const famById = new Map(data.families.map((f) => [f.id, f]));
  // Huyết thống = thuỷ tổ + toàn bộ hậu duệ (truy cạnh cha→con từ gốc). Đúng cả
  // khi dâu/rể có cha/mẹ được ghi — họ vẫn KHÔNG thuộc dòng máu. Dùng chung với
  // cây 2D để nhất quán.
  const blood = bloodlineIds(data.persons, data.families);
  const isLineage = (id: string | null | undefined) => !!id && blood.has(id);

  // Bản đồ vợ/chồng (từ các gia đình) để suy ra đời cho dâu/rể + kéo họ hiện ra.
  const spouseOf = new Map<string, string[]>();
  const addSpouse = (a: string, b: string) => {
    if (!spouseOf.has(a)) spouseOf.set(a, []);
    spouseOf.get(a)!.push(b);
  };
  for (const f of data.families) {
    if (f.husband_id && f.wife_id) {
      addSpouse(f.husband_id, f.wife_id);
      addSpouse(f.wife_id, f.husband_id);
    }
  }

  // Người được đưa vào: huyết thống, HOẶC dâu/rể có vợ/chồng là huyết
  // thống — rồi cắt tiếp theo số đời đang chọn (nếu có).
  const included = data.persons.filter(
    (p) =>
      (!keepIds || keepIds.has(p.id)) &&
      (isLineage(p.id) || (spouseOf.get(p.id) ?? []).some((s) => isLineage(s))),
  );
  const ids = new Set(included.map((p) => p.id));

  const tierOf = (p: (typeof data.persons)[number]) => {
    if (isLineage(p.id)) return p.generation ?? null;
    // Dâu/rể → lấy đời của vợ/chồng huyết thống.
    for (const s of spouseOf.get(p.id) ?? []) {
      const g = personById.get(s)?.generation;
      if (g != null) return g;
    }
    return p.generation ?? null;
  };

  const nodes: GNode[] = included.map((p) => {
    const avatar = avatars[p.gender];
    const photo = p.photo_path ? photoUrls?.get(p.photo_path) : undefined;
    const inLaw = !isLineage(p.id);
    const tier = tierOf(p);
    return {
      id: p.id,
      name: p.full_name,
      gender: p.gender,
      isRoot: p.is_root,
      inLaw,
      years: [p.birth_date?.slice(0, 4), p.death_date?.slice(0, 4)]
        .filter(Boolean)
        .join("–"),
      gen: displayGen(tier, genOffset),
      tier,
      color: p.is_root ? pal.root : p.gender === "F" ? pal.female : pal.male,
      img: photo ?? avatar,
      avatar,
      childCount: 0,
    };
  });
  const nodeById = new Map(nodes.map((n) => [n.id as string, n]));

  const links: GLink[] = [];
  // Cạnh cha/mẹ → con: nối vào MỘT cha/mẹ huyết thống (để cây/mở-rộng-dần gọn).
  for (const p of included) {
    if (!p.birth_family_id) continue;
    const f = famById.get(p.birth_family_id);
    if (!f) continue;
    const parent = isLineage(f.husband_id)
      ? f.husband_id
      : isLineage(f.wife_id)
        ? f.wife_id
        : (f.husband_id ?? f.wife_id);
    if (parent && ids.has(parent)) {
      links.push({ source: parent, target: p.id, kind: "parent" });
      const pn = nodeById.get(parent);
      if (pn) pn.childCount += 1;
    }
  }
  // Cạnh hôn nhân (dedup) — để dâu/rể đứng cạnh vợ/chồng.
  const seen = new Set<string>();
  for (const f of data.families) {
    if (!f.husband_id || !f.wife_id) continue;
    if (!ids.has(f.husband_id) || !ids.has(f.wife_id)) continue;
    const key = [f.husband_id, f.wife_id].sort().join("|");
    if (seen.has(key)) continue;
    seen.add(key);
    links.push({ source: f.husband_id, target: f.wife_id, kind: "marriage" });
  }
  return { nodes, links };
}

/**
 * Canvas 3D của cây gia phả (3d-force-graph) — mỗi người hiển thị ẢNH (chân
 * dung nếu có, không thì avatar theo giới) kèm TÊN nổi bên dưới; xếp theo
 * tầng đời (dagMode "td"), hạt chạy dọc đường cha→con như ví dụ "tree" của
 * thư viện. Thư viện (three.js) được dynamic-import → chỉ tải khi mở 3D.
 */
export function Tree3DView({
  backdrop = "none",
  clanId,
  genOffset,
  focal = null,
  depth = 0,
  className,
  onCount,
  onPersonClick,
  apiRef,
  data: injectedData,
  photoUrls: injectedPhotoUrls,
  avatars = readAvatarStyle() === "classic"
    ? DEFAULT_AVATARS_CLASSIC
    : DEFAULT_AVATARS_ROYAL,
}: {
  /** Nền chọn ở Tuỳ chọn cây, dùng chung với cây 2D. */
  backdrop?: Backdrop;
  clanId: string;
  genOffset: number;
  /** Người làm trung tâm (do trang cha điều khiển qua ô tìm chung với cây 2D). */
  focal?: string | null;
  /** Số đời quanh người làm tâm; 0 = tất cả. Cùng nghĩa với cây 2D. */
  depth?: number;
  className?: string;
  /** Trang cha tự viết dòng "Đang hiện X/Y người" phía trên khung cây. */
  onCount?: (count: { shown: number; total: number } | null) => void;
  /** Bấm một thẻ thì mở menu việc cần làm (giống cây 2D). Không truyền thì bấm
   *  thẻ là đưa người đó vào giữa khung. */
  onPersonClick?: (id: string) => void;
  apiRef?: MutableRefObject<Tree3DApi | null>;
  /** Nạp sẵn dữ liệu cây + map ảnh (dùng cho trang xem công khai/share — khách
   *  chưa đăng nhập không truy vấn DB được). Khi có, bỏ qua truy vấn nội bộ. */
  data?: TreeData;
  photoUrls?: Map<string, string>;
  /** Ảnh minh hoạ theo giới tính. Mặc định là đường dẫn của trang web; Zalo
   *  Mini App đóng gói ảnh riêng (không có "/avatars/…") nên truyền vào. */
  avatars?: { M: string; F: string };
}) {
  const elRef = useRef<HTMLDivElement>(null);

  // Toàn màn hình bằng overlay CSS (portal ra <body>) như cây 2D — vào/ra sẽ
  // tạo node mới nên effect dựng lại graph (fs nằm trong deps).
  const [fs, setFs] = useState(false);
  const [showGuide, setShowGuide] = useState(false); // ẩn/hiện bảng hướng dẫn
  // Nút +/− gọi vào đồ thị đang dựng (effect gán).
  const zoomRef = useRef<(factor: number) => void>(() => {});
  // Người đang được làm nổi (kèm người thân trực tiếp).
  const selectedRef = useRef<string | null>(null);
  // Giữ bản mới nhất để khỏi dựng lại đồ thị khi trang cha vẽ lại.
  const clickRef = useRef(onPersonClick);
  clickRef.current = onPersonClick;
  // Nút "Toàn cảnh" gọi vào đồ thị đang dựng.
  const fitRef = useRef<() => void>(() => {});
  // Bản đồ thu nhỏ đọc / điều khiển camera của đồ thị đang dựng.
  const miniRef = useRef<{
    scene: () => MiniScene;
    jump: (p: MiniPoint) => void;
  } | null>(null);
  const [count, setCount] = useState<{ shown: number; total: number } | null>(
    null,
  );
  useEffect(() => onCount?.(count), [count, onCount]);
  useEffect(() => {
    if (!fs) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFs(false);
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [fs]);

  // Bám theo theme sáng/tối của app (class .dark trên <html>) → dựng lại canvas.
  const [dark, setDark] = useState(isDarkNow);
  useEffect(() => {
    const update = () => setDark(isDarkNow());
    const unsub = subscribeTheme(update);
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", update);
    return () => {
      unsub();
      mq.removeEventListener("change", update);
    };
  }, []);
  const pal = useMemo(() => palette(dark), [dark]);

  const { data: fetchedData, isLoading: fetchLoading } = useQuery({
    queryKey: ["tree3d", clanId],
    queryFn: () => getTreeData(clanId),
    enabled: !injectedData,
    staleTime: 60_000,
  });
  const data = injectedData ?? fetchedData;
  const isLoading = injectedData ? false : fetchLoading;

  const photoPaths = useMemo(
    () =>
      injectedData
        ? []
        : (fetchedData?.persons ?? [])
            .map((p) => p.photo_path)
            .filter((p): p is string => !!p),
    [fetchedData, injectedData],
  );
  const { data: fetchedPhotoUrls } = useQuery({
    queryKey: ["tree3d-photos", clanId, photoPaths.join(",")],
    queryFn: () => getSignedPhotoUrlMap(photoPaths),
    enabled: !injectedData && photoPaths.length > 0,
    staleTime: PHOTO_URL_STALE_MS,
  });
  const photoUrls = injectedData ? injectedPhotoUrls : fetchedPhotoUrls;
  // Chờ ảnh xong (nếu có ảnh) mới dựng để khỏi dựng lại + reset camera.
  const photosReady = injectedData
    ? true
    : photoPaths.length === 0 || !!fetchedPhotoUrls;

  // Điện thoại (pointer thô / màn hẹp) → siết mạnh để không lag/crash với họ
  // lớn: ít node dựng cùng lúc + texture nhẹ + tắt hạt/nhãn cạnh + hạ pixel ratio.
  const isMobile = useMemo(
    () =>
      typeof window !== "undefined" &&
      !!window.matchMedia &&
      (window.matchMedia("(pointer: coarse)").matches ||
        window.matchMedia("(max-width: 768px)").matches),
    [],
  );
  // Số node dựng cùng lúc — mobile ít hơn nhiều (bộ nhớ texture là thủ phạm crash).
  const cap = isMobile ? CARD_BUDGET.phone : CARD_BUDGET.desktop;
  // Họ đông (> cap người) thì chỉ dựng một phần, mở thêm nhánh từ menu trên thẻ.
  const nodeCount = data?.persons?.length ?? 0;
  const expandable = nodeCount > cap;

  useEffect(() => {
    const el = elRef.current;
    if (!data || !photosReady || !el) return;
    let cancelled = false;
    let graph: GraphInstance | null = null;
    let frameTimer = 0;
    let onResize: (() => void) | null = null;
    let onKey: ((e: KeyboardEvent) => void) | null = null;

    const materials = new Map<string, SpriteMaterial>();
    /** Người thân trực tiếp của người đang chọn (và chính họ). */
    let lit: Set<string> | null = null;
    const isLit = (id: string) => !lit || lit.has(id);

    // Mỗi người = một THẺ bo tròn (ảnh tròn + tên + năm sinh–mất) vẽ trên canvas.
    const nameFam = fontFamilyOf(readNameFontId());
    const makeNode = (n: NodeObject) => {
      const g = n as GNode;
      // Mobile: dpr 1 (giảm 4× bộ nhớ texture) để không crash; desktop 2 cho sắc.
      const dpr = isMobile ? 1 : 2;
      const canvas = document.createElement("canvas");
      canvas.width = CARD_W * dpr;
      canvas.height = CARD_H * dpr;
      const ctx = canvas.getContext("2d")!;
      const texture = new CanvasTexture(canvas);
      texture.colorSpace = SRGBColorSpace;
      texture.minFilter = LinearFilter;
      const material = new SpriteMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        // Thẻ vẽ sau và đè lên đường nối; giữa các thẻ thì xa vẽ trước, gần vẽ sau.
        depthTest: false,
      });
      const sprite = new Sprite(material);
      materials.set(g.id as string, material);
      material.opacity = isLit(g.id as string) ? 1 : DIM;
      const worldH = g.isRoot ? 24 : 18;
      sprite.scale.set((CARD_W / CARD_H) * worldH, worldH, 1);

      const accent = g.color;
      const cx = CARD_W / 2;
      const cy = 112;
      const r = 76;

      const draw = (photo?: HTMLImageElement | null) => {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, CARD_W, CARD_H);
        // Thân thẻ + viền theo màu giới tính / thuỷ tổ. Dâu/rể → viền đứt nét.
        roundRectPath(ctx, 6, 6, CARD_W - 12, CARD_H - 12, 26);
        ctx.fillStyle = pal.card;
        ctx.fill();
        if (g.inLaw) ctx.setLineDash([11, 8]);
        ctx.lineWidth = g.isRoot ? 6 : 4;
        ctx.strokeStyle = accent;
        ctx.stroke();
        ctx.setLineDash([]);
        // Ảnh tròn (cover) + vòng viền.
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.fillStyle = pal.photoBg;
        ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
        if (photo && photo.width && photo.height) {
          const s = Math.max((r * 2) / photo.width, (r * 2) / photo.height);
          const dw = photo.width * s;
          const dh = photo.height * s;
          ctx.drawImage(photo, cx - dw / 2, cy - dh / 2, dw, dh);
        }
        ctx.restore();
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        if (g.inLaw) ctx.setLineDash([11, 8]);
        ctx.lineWidth = 6;
        ctx.strokeStyle = accent;
        ctx.stroke();
        ctx.setLineDash([]);
        // Tên + năm/đời: căn giữa theo chiều dọc vùng DƯỚI ảnh cho cân đối,
        // line-height rộng (40 / 36) để thoáng.
        ctx.textAlign = "center";
        ctx.textBaseline = "alphabetic";
        ctx.font = `700 30px ${nameFam}, "Noto Serif", Georgia, serif`;
        const lines = wrapText(ctx, g.name, CARD_W - 40, 2);
        const sub = g.years || (g.gen != null ? t`Đời ${g.gen}` : "");
        const nameGap = 40;
        const subGap = 36;
        const regionMid = (cy + r + 8 + (CARD_H - 24)) / 2; // giữa vùng dưới ảnh
        const span = (lines.length - 1) * nameGap + (sub ? subGap : 0);
        const firstY = regionMid - span / 2;
        ctx.fillStyle = pal.cardName;
        lines.forEach((ln, i) => ctx.fillText(ln, cx, firstY + i * nameGap));
        if (sub) {
          ctx.fillStyle = pal.cardYears;
          ctx.font = `500 22px ${nameFam}, "Noto Serif", Georgia, serif`;
          ctx.fillText(sub, cx, firstY + (lines.length - 1) * nameGap + subGap);
        }
        // Badge số con (chế độ mở rộng dần) — nhắc bấm để bung/thu nhánh.
        if (expandable && g.childCount > 0) {
          const bx = CARD_W - 42;
          const by = 50;
          const br = 26;
          ctx.beginPath();
          ctx.arc(bx, by, br, 0, Math.PI * 2);
          ctx.fillStyle = accent;
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = pal.card;
          ctx.stroke();
          ctx.fillStyle = "#FFFFFF";
          ctx.font = "700 26px system-ui, -apple-system, sans-serif";
          ctx.textBaseline = "middle";
          ctx.fillText(String(g.childCount), bx, by + 1);
          ctx.textBaseline = "alphabetic";
        }
        texture.needsUpdate = true;
      };

      draw(); // khung trống trước, ảnh nạp xong vẽ lại
      void (async () => {
        const primary = await loadImage(g.img);
        if (primary) return draw(primary);
        if (g.img !== g.avatar) {
          const av = await loadImage(g.avatar);
          if (av) draw(av);
        }
      })();

      // Thư viện vẽ đường nối ở thứ tự 10, thẻ phải vẽ sau đó.
      sprite.renderOrder = 11;
      return sprite;
    };

    void (async () => {
      const ForceGraph3D = (await import("3d-force-graph")).default;
      if (cancelled || !elRef.current) return;
      // Canvas không tự tải font: nạp trước để tên trên thẻ đúng font đã chọn.
      try {
        await Promise.all([
          document.fonts?.load(`700 30px ${nameFam}`, "Đỗ Việt Nguyễn"),
          document.fonts?.load(`500 22px ${nameFam}`, "1218 - 1277"),
        ]);
      } catch {
        /* bỏ qua */
      }
      if (cancelled || !elRef.current) return;
      const keepIds = idsWithinDepth(data.persons, data.families, focal, depth);
      const { nodes, links } = buildGraph(
        data,
        genOffset,
        photoUrls,
        pal,
        keepIds,
        avatars,
      );

      const nodeById = new Map(nodes.map((n) => [n.id as string, n]));
      const endId = (v: unknown) =>
        typeof v === "object" ? ((v as GNode).id as string) : (v as string);
      const srcId = (l: GLink) => endId(l.source);
      const targetId = (l: GLink) => endId(l.target);

      // Cạnh cha→con (childLinks) để mở-rộng-dần; cạnh hôn nhân (spouseLinks) để
      // kéo dâu/rể hiện ra cạnh vợ/chồng.
      nodes.forEach((n) => {
        n.childLinks = [];
        n.spouseLinks = [];
      });
      for (const l of links) {
        if (l.kind === "parent") nodeById.get(srcId(l))?.childLinks?.push(l);
        else {
          nodeById.get(srcId(l))?.spouseLinks?.push(l);
          nodeById.get(targetId(l))?.spouseLinks?.push(l);
        }
      }
      const roots = nodes.filter((n) => n.isRoot);
      const parentOf = new Map<string, string>();
      const childTargets = new Set<string>();
      for (const l of links) {
        if (l.kind !== "parent") continue;
        parentOf.set(targetId(l), srcId(l));
        childTargets.add(targetId(l));
      }
      const rootSet = roots.length
        ? roots
        : nodes.filter((n) => !n.inLaw && !childTargets.has(n.id as string));
      const childIdsOf = (n: GNode) =>
        (n.childLinks ?? []).map((l) => targetId(l));

      // Ghim mọi toạ độ theo bố cục đời; người không rõ đời thì theo độ sâu nhánh.
      const LEVEL = 50;
      const born = new Map(
        data.persons.map((p) => [p.id, p.birth_date ?? "9"]),
      );
      const arrange = (g: { nodes: GNode[]; links: GLink[] }) => {
        const sorted = [...g.nodes].sort((a, b) =>
          (born.get(a.id as string) ?? "9").localeCompare(
            born.get(b.id as string) ?? "9",
          ),
        );
        const at = layoutFamilyTree(
          sorted.map((n) => ({ id: n.id as string, inLaw: n.inLaw })),
          g.links.map((l) => ({
            source: srcId(l),
            target: targetId(l),
            kind: l.kind,
          })),
        );
        const top = Math.min(
          ...g.nodes.map((n) => n.tier ?? Infinity),
          Number.MAX_SAFE_INTEGER,
        );
        for (const n of g.nodes) {
          const p = at.get(n.id as string)!;
          const tier =
            n.tier ?? (top === Number.MAX_SAFE_INTEGER ? 0 : top) + p.depth;
          n.fx = n.x = p.x;
          n.fy = n.y = -tier * LEVEL;
          n.fz = n.z = p.z;
        }
        return g;
      };

      // Khởi tạo thu gọn: BUNG quanh NGƯỜI TRUNG TÂM, tối đa `cap` thẻ (cùng trần với cây 2D) —
      // ưu tiên đường từ gốc xuống người đó rồi lan ra con cháu; phần còn lại
      // để thu gọn (bấm để bung). Giữ mượt cho họ vài nghìn người trên điện thoại.
      const initCollapse = (focalId: string | null) => {
        nodes.forEach((n) => (n.collapsed = true));
        const shown = new Set<string>();
        // Trần tính theo số thẻ, nên vợ / chồng cũng được đếm (như cây 2D).
        const withSpouses = (id: string) => [
          id,
          ...(nodeById.get(id)?.spouseLinks ?? []).map((l) =>
            srcId(l) === id ? targetId(l) : srcId(l),
          ),
        ];
        const show = (id: string) =>
          withSpouses(id).forEach((x) => shown.add(x));
        rootSet.forEach((r) => show(r.id as string));
        const order: string[] = [];
        if (focalId && nodeById.has(focalId)) {
          const chain: string[] = [];
          const guard = new Set<string>();
          let cur: string | undefined = focalId;
          while (cur && !guard.has(cur)) {
            guard.add(cur);
            chain.push(cur);
            cur = parentOf.get(cur);
          }
          chain.reverse().forEach((id) => {
            order.push(id);
            show(id);
          });
        }
        const start =
          focalId && nodeById.has(focalId)
            ? [focalId]
            : rootSet.map((n) => n.id as string);
        // Còn chỗ thì bung tiếp các nhánh gốc khác (người làm tâm có thể chưa nối).
        const queue = [
          ...order,
          ...start,
          ...rootSet.map((n) => n.id as string),
        ];
        const queued = new Set(queue);
        for (let i = 0; i < queue.length && shown.size < cap; i++) {
          const n = nodeById.get(queue[i]);
          if (!n) continue;
          const kids = childIdsOf(n);
          const added = new Set(
            kids.flatMap(withSpouses).filter((x) => !shown.has(x)),
          );
          if (shown.size + added.size > cap) continue; // bung sẽ vượt → giữ gọn
          n.collapsed = false;
          for (const c of kids) {
            show(c);
            if (!queued.has(c)) {
              queued.add(c);
              queue.push(c);
            }
          }
        }
      };
      if (expandable) initCollapse(focal);

      const report = (g: { nodes: GNode[]; links: GLink[] }) => {
        arrange(g);
        setCount({ shown: g.nodes.length, total: data.persons.length });
        return g;
      };

      // Phần đang hiển thị: full khi tắt mở-rộng-dần; khi bật thì duyệt cây huyết
      // thống rồi bổ sung dâu/rể của những người đang hiện.
      const getVisible = () => {
        if (!expandable) return { nodes, links };
        const vN: GNode[] = [];
        const vL = new Set<GLink>();
        const seen = new Set<string>();
        const walk = (n: GNode) => {
          const id = n.id as string;
          if (seen.has(id)) return;
          seen.add(id);
          vN.push(n);
          if (n.collapsed) return;
          for (const l of n.childLinks ?? []) {
            vL.add(l);
            const t = nodeById.get(targetId(l));
            if (t) walk(t);
          }
        };
        rootSet.forEach(walk);
        for (const n of [...vN]) {
          for (const l of n.spouseLinks ?? []) {
            const other =
              srcId(l) === (n.id as string) ? targetId(l) : srcId(l);
            const sp = nodeById.get(other);
            if (sp && !seen.has(other)) {
              seen.add(other);
              vN.push(sp);
            }
            vL.add(l);
          }
        }
        return { nodes: vN, links: [...vL] };
      };

      type At = GNode & { x?: number; y?: number; z?: number };
      /** Nhìn vào `at` từ phía ngoài tháp, hơi từ trên xuống, cách `dist`. */
      const lookAt = (
        at: { x: number; y: number; z: number },
        dist: number,
        ms: number,
      ) => {
        const angle = Math.atan2(at.x, at.z);
        const flat = Math.cos(TILT) * dist;
        graph?.cameraPosition(
          {
            x: at.x + Math.sin(angle) * flat,
            y: at.y + Math.sin(TILT) * dist,
            z: at.z + Math.cos(angle) * flat,
          },
          at,
          ms,
        );
      };
      /** Toàn cảnh: lùi vừa đủ để thấy hết cả tháp. */
      const fitAll = (ms: number) => {
        if (!graph) return;
        const box = graph.getGraphBbox();
        if (!box) return;
        const cam = graph.camera() as PerspectiveCamera;
        const tan = Math.tan((cam.fov * Math.PI) / 360);
        const [y0, y1] = box.y;
        const radius = Math.max(...box.x.map(Math.abs), ...box.z.map(Math.abs));
        const tall = (y1 - y0) * Math.cos(TILT) + 2 * radius * Math.sin(TILT);
        const dist =
          Math.max(
            (tall + CARD_PAD) / 2 / tan,
            (2 * radius + CARD_PAD) / 2 / (tan * cam.aspect),
          ) +
          radius * 0.2;
        // Họ vài người thì đừng bay sát quá, thẻ to tràn khung.
        lookAt(
          { x: 0, y: (y0 + y1) / 2, z: 0 },
          Math.max(dist, READ_DIST * 1.05),
          ms,
        );
      };
      /** Đưa người này vào giữa khung, đủ gần để đọc được tên. */
      const pointOf = (node: At, down = 0) => ({
        x: node.x ?? 0,
        y: (node.y ?? 0) - down,
        z: node.z ?? 0,
      });
      const flyTo = (node: At) => lookAt(pointOf(node), READ_DIST, 700);
      /** Cha mẹ, vợ chồng, con của một người (theo những đường đang vẽ). */
      const around = (id: string) => {
        const ids = new Set([id]);
        for (const l of (graph?.graphData().links ??
          []) as unknown as GLink[]) {
          if (srcId(l) === id) ids.add(targetId(l));
          if (targetId(l) === id) ids.add(srcId(l));
        }
        return ids;
      };
      const linkColorOf = (l: unknown) => {
        const link = l as GLink;
        const sel = selectedRef.current;
        if (sel && srcId(link) !== sel && targetId(link) !== sel)
          return pal.faint;
        if (link.kind === "marriage") return pal.marriage;
        const t = link.target as unknown;
        return t && typeof t === "object" && (t as GNode).gender === "F"
          ? pal.female
          : pal.male;
      };
      const highlight = (id: string | null) => {
        selectedRef.current = id;
        lit = id ? around(id) : null;
        for (const [key, m] of materials) m.opacity = isLit(key) ? 1 : DIM;
        // Gán lại để thư viện tô màu đường nối theo lựa chọn mới.
        graph?.linkColor((l) => linkColorOf(l));
      };
      const setOpen = (node: GNode, open: boolean) => {
        node.collapsed = !open;
        graph?.graphData(report(getVisible()));
      };
      if (apiRef)
        apiRef.current = {
          focus: (id) => {
            const node = nodeById.get(id) as At | undefined;
            if (!node) return;
            highlight(id);
            flyTo(node);
          },
          canExpand: (id) =>
            expandable && (nodeById.get(id)?.childCount ?? 0) > 0,
          isExpanded: (id) => !nodeById.get(id)?.collapsed,
          toggle: (id) => {
            const node = nodeById.get(id) as At | undefined;
            if (!node) return;
            setOpen(node, !!node.collapsed);
            highlight(id);
            flyTo(node);
          },
        };
      /** Lúc mở: cây nhỏ thì thấy trọn; cây lớn thì đứng ở người làm tâm cho đọc
       *  được chữ (người ở đời đầu nằm phía trên, con cháu trải xuống dưới). */
      const frameStart = () => {
        if (!graph) return;
        const shown = graph.graphData().nodes as At[];
        let at = (focal ? nodeById.get(focal) : rootSet[0]) as At | undefined;
        // Người làm tâm chưa nối với ai thì đứng ở đỉnh nhánh lớn nhất.
        if (!at || around(at.id as string).size === 1) {
          at = shown
            .filter((n) => around(n.id as string).size > 1)
            .sort(
              (a, b) => (b.y ?? 0) - (a.y ?? 0) || (a.x ?? 0) - (b.x ?? 0),
            )[0];
        }
        if (shown.length <= SMALL_TREE || !at || at.x == null) return fitAll(0);
        // Đứng xa hơn lúc bấm vào người, để thấy được đời kế bên dưới.
        const down = at.isRoot ? READ_DIST * 0.3 : 0;
        lookAt(pointOf(at, down), READ_DIST * 1.6, 0);
      };

      // "orbit": cây luôn đứng thẳng. Phải tắt kéo thẻ (bản này của lib crash ở
      // onPointerUp khi bật cả hai, và kéo trúng thẻ làm người bị lôi đi).
      graph = new ForceGraph3D(elRef.current, { controlType: "orbit" })
        .enableNodeDrag(false)
        // Tính bố cục trước khi vẽ để khung hình không trôi lúc mới mở.
        // Toạ độ đã ghim sẵn nên không cần mô phỏng.
        .cooldownTicks(1)
        // Trong suốt để thấy lớp nền (phượng / rồng) phía sau, như cây 2D.
        .backgroundColor("rgba(0,0,0,0)")
        .showNavInfo(false)
        .graphData(report(getVisible()))
        .nodeThreeObject(makeNode)
        .nodeThreeObjectExtend(false)
        .nodeLabel((n) => {
          const g = n as GNode;
          const meta: string[] = [];
          if (g.years) meta.push(g.years);
          if (g.gen != null) meta.push(t`Đời ${g.gen}`);
          const sub = meta.length
            ? `<div style="font-size:11px;opacity:.8">${meta.join(" · ")}</div>`
            : "";
          return `<div style="text-align:center"><b>${g.name}</b>${sub}</div>`;
        })
        // Màu cạnh cho biết quan hệ: hôn nhân = đỏ rượu; cha→con = màu theo giới
        // của người con (khớp chú thích ở bảng Cách xem).
        .linkColor((l) => linkColorOf(l))
        .linkWidth((l) => ((l as GLink).kind === "marriage" ? 1.2 : 0.6))
        .linkOpacity(0.6)
        // Bấm 1 thẻ: mở menu như cây 2D.
        .onNodeClick((n) => {
          const node = n as At;
          const id = node.id as string;
          if (clickRef.current) return clickRef.current(id);
          if (expandable && node.collapsed && node.childCount > 0)
            setOpen(node, true);
          highlight(id);
          flyTo(node);
        })
        .onBackgroundClick(() => highlight(null));

      // Kéo = xoay tháp (chuột trái, một ngón); chuột phải / hai ngón = di chuyển.
      const controls = graph.controls() as {
        mouseButtons: { LEFT: number; MIDDLE: number; RIGHT: number };
        touches: { ONE: number; TWO: number };
        minPolarAngle: number;
        maxPolarAngle: number;
        target: Vector3;
        addEventListener: (type: "change", fn: () => void) => void;
      };
      controls.mouseButtons = {
        LEFT: MOUSE.ROTATE,
        MIDDLE: MOUSE.DOLLY,
        RIGHT: MOUSE.PAN,
      };
      controls.touches = { ONE: TOUCH.ROTATE, TWO: TOUCH.DOLLY_PAN };
      controls.minPolarAngle = Math.PI * 0.15;
      controls.maxPolarAngle = Math.PI * 0.6;

      // Sương theo khoảng cách: người ở mặt sau tháp mờ đi, khỏi rối với mặt trước.
      const fog = new Fog(pal.bg, 1000, 5000);
      graph.scene().fog = fog;
      const updateFog = () => {
        if (!graph) return;
        const dist = graph.camera().position.distanceTo(controls.target);
        fog.near = dist;
        fog.far = dist * 2 + 150;
      };
      controls.addEventListener("change", updateFog);

      // Hiệu suất mobile: hạ pixel ratio (retina 3x → nặng ~9×).
      graph
        .renderer()
        .setPixelRatio(
          Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2),
        );
      onResize = () => {
        if (!elRef.current || !graph) return;
        graph
          .width(elRef.current.clientWidth)
          .height(elRef.current.clientHeight);
      };
      onResize();
      window.addEventListener("resize", onResize);
      // Đợi một nhịp để thư viện gán toạ độ sau phần tính trước.
      frameTimer = window.setTimeout(() => {
        frameStart();
        updateFog();
      }, 250);
      fitRef.current = () => {
        highlight(null);
        fitAll(600);
      };
      // Dựng lại (đổi theme, toàn màn hình…) thì giữ nguyên người đang chọn.
      if (selectedRef.current) highlight(selectedRef.current);

      // factor < 1 là lại gần (phóng to).
      zoomRef.current = (f) => {
        if (!graph) return;
        const cam = graph.camera();
        // Phóng quanh điểm đang nhìn (không phải gốc toạ độ) để cây không trôi khỏi khung.
        const c = (
          graph.controls() as { target?: { x: number; y: number; z: number } }
        ).target ?? { x: 0, y: 0, z: 0 };
        graph.cameraPosition(
          {
            x: c.x + (cam.position.x - c.x) * f,
            y: c.y + (cam.position.y - c.y) * f,
            z: c.z + (cam.position.z - c.z) * f,
          },
          { x: c.x, y: c.y, z: c.z },
          200,
        );
      };

      // Bản đồ thu nhỏ chiếu cây lên mặt phẳng đang nhìn: xoay cây thì bản đồ xoay theo.
      const look = () => {
        const cam = graph!.camera() as PerspectiveCamera;
        const target =
          (graph!.controls() as { target?: Vector3 }).target ?? new Vector3();
        const right = new Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
        const up = new Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
        const flat = (p: { x?: number; y?: number; z?: number }) => {
          const v = new Vector3(p.x ?? 0, p.y ?? 0, p.z ?? 0);
          return { x: v.dot(right), y: -v.dot(up) };
        };
        return { cam, target, right, up, flat };
      };
      miniRef.current = {
        scene: () => {
          const { cam, target, flat } = look();
          const shown = graph!.graphData();
          const h =
            2 *
            cam.position.distanceTo(target) *
            Math.tan((cam.fov * Math.PI) / 360);
          const w = h * cam.aspect;
          const c = flat(target);
          return {
            nodes: shown.nodes.map(flat),
            links: shown.links.flatMap((l) => {
              const { source, target: to } = l as {
                source: unknown;
                target: unknown;
              };
              return typeof source === "object" && typeof to === "object"
                ? [[flat(source as GNode), flat(to as GNode)]]
                : [];
            }),
            view: { x: c.x - w / 2, y: c.y - h / 2, w, h },
          };
        },
        jump: (p) => {
          const { cam, target, right, up, flat } = look();
          const c = flat(target);
          const move = right
            .multiplyScalar(p.x - c.x)
            .add(up.multiplyScalar(c.y - p.y));
          graph!.cameraPosition(
            cam.position.clone().add(move),
            target.clone().add(move),
            0,
          );
        },
      };

      // Phím tắt: +/- phóng to-nhỏ, R về toàn cảnh.
      onKey = (e: KeyboardEvent) => {
        if (!graph) return;
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA") return;
        if (e.key === "r" || e.key === "R") {
          fitAll(600);
        } else if (e.key === "+" || e.key === "=" || e.key === "-") {
          zoomRef.current(e.key === "-" ? 1.25 : 0.8);
        }
      };
      window.addEventListener("keydown", onKey);
    })();

    return () => {
      cancelled = true;
      window.clearTimeout(frameTimer);
      miniRef.current = null;
      if (apiRef) apiRef.current = null;
      if (onResize) window.removeEventListener("resize", onResize);
      if (onKey) window.removeEventListener("keydown", onKey);
      graph?._destructor?.();
    };
  }, [
    data,
    genOffset,
    photoUrls,
    photosReady,
    pal,
    fs,
    expandable,
    focal,
    // Đổi số đời phải dựng lại đồ thị — thiếu nó thì bấm nút mà cây
    // đứng yên, y như lỗi 2D↔3D vừa sửa.
    depth,
    cap,
    isMobile,
    avatars,
  ]);

  const kbd =
    "rounded border border-border bg-muted px-1 font-mono text-[10px]";

  const node = (
    <div
      className={
        fs
          ? "fixed inset-0 z-[60] bg-background"
          : `relative overflow-hidden ${className ?? ""}`
      }
    >
      <TreeBackdrop backdrop={backdrop} />
      <TreeMiniMap
        className="right-2 top-2"
        getScene={() => miniRef.current?.scene() ?? null}
        onJump={(p) => miniRef.current?.jump(p)}
      />
      {/* Chỉ canvas 3D mount vào đây; overlay là SIBLING phía sau nên nổi trên. */}
      <div ref={elRef} className="absolute inset-0" />
      {(isLoading || !photosReady) && (
        <p className="absolute inset-0 grid place-items-center text-muted-foreground">
          {t`Đang tải…`}
        </p>
      )}

      <TreeControls
        fullscreen={fs}
        onToggleFullscreen={() => setFs((v) => !v)}
        onZoomIn={() => zoomRef.current(0.8)}
        onZoomOut={() => zoomRef.current(1.25)}
        onOverview={() => fitRef.current()}
        miniMap
      />

      {/* Hướng dẫn + chú thích màu — góc dưới trái, tắt được cho đỡ chiếm chỗ. */}
      {showGuide ? (
        <div className="pointer-events-none absolute bottom-3 left-3 z-10 max-w-[16rem] space-y-1 rounded-lg border border-border bg-background/85 px-3 py-2 text-xs text-muted-foreground shadow-sm backdrop-blur">
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="font-medium text-foreground">{t`Cách xem`}</span>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="pointer-events-auto -mr-1 -mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label={t`Ẩn hướng dẫn`}
              title={t`Ẩn hướng dẫn`}
            >
              ✕
            </button>
          </div>
          {/* Máy tính */}
          <div className="hidden space-y-1 sm:block">
            <div>
              <b className="text-foreground">{t`Chuột trái`}</b> {t`kéo — xoay`}
            </div>
            <div>
              <b className="text-foreground">{t`Chuột phải`}</b>{" "}
              {t`kéo — di chuyển`}
            </div>
            <div>
              <b className="text-foreground">{t`Lăn chuột`}</b>{" "}
              {t`— phóng to / thu nhỏ`}
            </div>
            <div>
              <b className="text-foreground">{t`Bấm một thẻ`}</b> —{" "}
              {t`chọn việc muốn làm`}
            </div>
            {expandable && (
              <div>{t`Số trong vòng tròn = số con có thể bung.`}</div>
            )}
            <div className="flex flex-wrap items-center gap-1 pt-0.5">
              {t`Phím tắt:`}
              <kbd className={kbd}>+</kbd>/<kbd className={kbd}>−</kbd>{" "}
              {t`phóng to·nhỏ`} ·<kbd className={kbd}>R</kbd> {t`toàn cảnh`}
            </div>
          </div>
          {/* Điện thoại */}
          <div className="space-y-1 sm:hidden">
            <div>{t`Vuốt 1 ngón để xoay`}</div>
            <div>{t`2 ngón để phóng to / thu nhỏ và di chuyển`}</div>
            <div>{t`Chạm thẻ để chọn việc muốn làm`}</div>
          </div>
          {/* Chú thích màu: thẻ theo giới, đường theo quan hệ. */}
          <div className="mt-1.5 space-y-1 border-t border-border pt-1.5 text-foreground">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="inline-flex items-center gap-1">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ background: pal.male }}
                />{" "}
                {t`Nam`}
              </span>
              <span className="inline-flex items-center gap-1">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ background: pal.female }}
                />{" "}
                {t`Nữ`}
              </span>
              <span className="inline-flex items-center gap-1">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ background: pal.root }}
                />{" "}
                {t`Thuỷ tổ`}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full border border-dashed border-muted-foreground" />{" "}
                {t`Dâu/rể`}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="inline-flex items-center gap-1">
                <span
                  className="h-0.5 w-4 rounded"
                  style={{ background: pal.male }}
                />{" "}
                {t`Con trai`}
              </span>
              <span className="inline-flex items-center gap-1">
                <span
                  className="h-0.5 w-4 rounded"
                  style={{ background: pal.female }}
                />{" "}
                {t`Con gái`}
              </span>
              <span className="inline-flex items-center gap-1">
                <span
                  className="h-0.5 w-4 rounded"
                  style={{ background: pal.marriage }}
                />{" "}
                {t`Vợ chồng`}
              </span>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="pointer-events-auto absolute bottom-3 left-3 z-10 inline-flex items-center gap-1 rounded-lg border border-border bg-background/85 px-2.5 py-1.5 text-xs text-muted-foreground shadow-sm backdrop-blur hover:text-foreground"
          aria-label={t`Hiện hướng dẫn`}
          title={t`Hiện hướng dẫn`}
        >
          <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-current text-[10px] font-bold">
            ?
          </span>
          <span className="hidden sm:inline">{t`Cách xem`}</span>
        </button>
      )}
    </div>
  );

  return fs ? createPortal(node, document.body) : node;
}
