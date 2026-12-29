import { computeStats, genealogyStatRows, pickYear } from "@/lib/genealogy/analysis";
import {
  Circle,
  Document,
  G,
  Image,
  Page,
  Path,
  Rect,
  StyleSheet,
  Svg,
  Text,
  View,
} from "@react-pdf/renderer";

import { createContext, useContext } from "react";

import { bioToPlainText, softWrapLongTokens } from "@/lib/bio";
import { compareChildren, familyRankMap } from "@/lib/pdf/childOrder";
import { VN_MAP_PROVINCES, VN_MAP_VIEWBOX } from "@/lib/vnMapPaths";
import { stripMarkdown } from "@/lib/postMarkdown";
import type { ClanDetail } from "@/lib/queries/clan-detail";
import type { ClanBookData, ClanBookTimelineItem } from "@/lib/queries/clan-book";
import type { HonorCategory } from "@/lib/queries/honor";
import type { PersonDetail } from "@/lib/queries/persons";
import { displayGenLabel } from "@/lib/displayGeneration";
import { formatPartialDate } from "@/lib/partialDate";
import { computeLifespanYears, lifespanLabel, lifespanPhrase } from "@/lib/lifespan";
import { roleLabel } from "@/lib/personRoles";
import { wrapTallExtra } from "@/lib/tree/tallCard";
import {
  formatLunarAnniversary,
  formatLunarDate,
} from "@/lib/lunarDate";

import { BOOK_WATERMARKS, type BookWatermarkId } from "./bookWatermarks";
import { BOOK_BANNERS, bannerSrc, layoutTitle, type BookBannerId } from "./bookBanners";
import {
  ClanIntroPage,
  DeathAnniversaryPages,
  hasAnniversaries,
  hasClanIntro,
  hasMarriages,
  MarriageTablePages,
  NgoaiPhaTextPage,
  PhaHePages,
  PhaKyPages,
  PhuKhaoPage,
  PrefacePage,
  TocPage,
  type TocEntry,
  KinTablePages,
  NotesPages,
} from "./bookSections";
import { cleanBookStrings, joinPlaces, splitLineage } from "./bookData";
import { PageNumber, SectionTitle } from "./bookPages";
import { renderFolderTreePages } from "./FolderTreePdf";
import { pdfAssets } from "./pdfAssets";
import { buildFolderPdfRows, type FolderPdfPerson } from "./folderTreeRows";
import {
  ensurePdfFontRegistered,
  PDF_FONT_FAMILY,
  serifStyle,
  pdfSerifFamily,
} from "./registerFont";

// ─── Page geometry (A4 in points) ──────────────────────────────────

const PAGE_W = 595;
const PAGE_H = 842;
const SIDE_PAD = 56;
const TOP_PAD = 60;
const BOTTOM_PAD = 68;

export const COLORS = {
  ink: "#1F1A17",
  muted: "#6F665F",
  divider: "#D8CFC2",
  primary: "#7A2230",
  accent: "#B8862A", // vàng kim
  paper: "#F8F5F1",
};

export const styles = StyleSheet.create({
  page: {
    fontFamily: PDF_FONT_FAMILY,
    fontSize: 11,
    lineHeight: 1.45,
    color: COLORS.ink,
    paddingTop: TOP_PAD,
    paddingBottom: BOTTOM_PAD,
    paddingHorizontal: SIDE_PAD,
    backgroundColor: COLORS.paper,
  },

  // Cover
  coverWrap: { marginTop: 48, alignItems: "center", flexGrow: 1 },
  // Số liệu, ngày biên soạn và mã QR luôn nằm sát đáy bìa.
  coverFooter: { marginTop: "auto", alignItems: "center" },
  coverLogo: { width: 80, height: 80, marginBottom: 18 },
  coverEyebrow: {
    fontSize: 10,
    color: COLORS.muted,
    marginBottom: 18,
  },
  coverTitle: {
    fontSize: 40,
    fontWeight: 600,
    lineHeight: 1.3,
    color: COLORS.primary,
    textAlign: "center",
    paddingBottom: 8,
    marginBottom: 18,
  },
  coverDivider: {
    width: 90,
    height: 1.5,
    backgroundColor: COLORS.accent,
    marginBottom: 16,
  },
  coverTagline: {
    fontSize: 13,
    color: COLORS.accent,
    fontWeight: 600,
    marginBottom: 6,
  },
  coverSubtitle: {
    fontSize: 11,
    color: COLORS.muted,
    marginBottom: 18,
    textAlign: "center",
  },
  coverStat: { fontSize: 12, color: COLORS.ink, marginBottom: 4, textAlign: "center" },
  coverDateline: { fontSize: 11, color: COLORS.muted, marginTop: 18 },

  // Section heading. h1 has its own lineHeight (1.2) so descenders
  // ("ạ", "ậ") stay inside the Text box; the underline sits just
  // below the box with minimal extra gap.
  h1: {
    fontSize: 24,
    fontWeight: 700,
    lineHeight: 1.2,
    color: COLORS.primary,
    marginBottom: 2,
  },
  h1Underline: {
    // Không đặt width: nằm trong khối co theo chữ tiêu đề (H1Rule) nên tự giãn đúng bằng chiều rộng chữ.
    height: 1,
    backgroundColor: COLORS.primary,
    marginBottom: 14,
  },
  intro: { color: COLORS.muted, marginBottom: 14, fontSize: 11 },

  // Preface / phàm lệ
  prefaceItem: { fontSize: 11.5, marginBottom: 5, textAlign: "justify" },

  // Indented tree
  treeRow: { marginBottom: 2 },
  treeLine: { fontSize: 10.5 },
  treeSpouse: { fontSize: 9.5, color: COLORS.muted },

  // Detail entries — 3-card grid (each row = one Page-flow View with
  // flexDirection: row, three fixed-width cards inside).
  cardRow: {
    flexDirection: "row",
    marginBottom: 6,
  },
  // Khung gỗ sẫm giống thẻ trên cây gia phả: viền gỗ dày + đường chỉ vàng
  // bên trong + bốn góc vàng (xem CardFrame).
  card: {
    width: 152, // (content_width 483 - 2*6gap) / 3 ≈ 157, leave breathing room
    marginRight: 6,
    padding: 8,
    borderWidth: 3.5,
    borderColor: "#3A2A22",
    borderRadius: 4,
    backgroundColor: "#FFFBF0",
    alignItems: "center",
  },
  cardLast: { marginRight: 0 },
  // Thẻ Mộ phần / Di sản — như card người nhưng chữ canh trái + ảnh chữ nhật.
  mediaCard: {
    width: 152,
    marginRight: 6,
    padding: 8,
    borderWidth: 0.9,
    borderColor: COLORS.accent,
    borderRadius: 3,
    backgroundColor: "#FFFBF0",
  },
  mediaImg: { width: "100%", height: 82, borderRadius: 3, marginBottom: 5, objectFit: "cover" },
  mediaTitle: { fontSize: 10, fontWeight: 700, color: COLORS.primary, marginBottom: 1 },
  mediaMeta: { fontSize: 8, color: COLORS.muted, marginBottom: 3, textAlign: "justify" },
  mediaSummary: { fontSize: 8.5, fontWeight: 700, marginBottom: 2, textAlign: "justify" },
  mediaText: { fontSize: 8.5, marginBottom: 2, textAlign: "justify" },
  mediaSubhead: {
    fontSize: 12,
    fontWeight: 700,
    color: COLORS.primary,
    marginTop: 8,
    marginBottom: 5,
  },
  // View-based avatar (no Image — Image trips a Buffer polyfill issue
  // in this Vite bundle). A coloured circle with the first letter of
  // the given name, gendered by background colour.
  // Round avatar image (the actual male.png / female.png illustration
  // from /public/avatars). Sits at the top of each card.
  avatarImg: {
    width: 44,
    height: 44,
    borderRadius: 22,
    marginBottom: 6,
    // Ảnh đứng / ngang (vd tượng thờ 3:4 từ link ngoài) cắt vừa khung tròn,
    // lấy phần trên (khuôn mặt) thay vì bị kéo méo.
    objectFit: "cover",
    objectPositionY: "0%",
  },
  personName: {
    fontSize: 10.5,
    fontWeight: 600,
    color: COLORS.primary,
    marginBottom: 1,
    textAlign: "center",
  },
  personMeta: {
    fontSize: 8.5,
    color: COLORS.muted,
    marginBottom: 5,
    textAlign: "center",
  },
  cardBody: { alignSelf: "stretch" },
  field: { fontSize: 8.5, marginBottom: 1, textAlign: "justify" },
  // Solo entry (in-laws + fallback) keeps the simple full-width row.
  personEntry: {
    marginTop: 12,
    paddingTop: 8,
    borderTopWidth: 0.5,
    borderTopColor: COLORS.divider,
  },

  // Bảng vàng công đức — tiêu đề nhóm dạng DẢI NỀN để tách rõ khỏi item.
  honorSubhead: {
    fontSize: 12,
    fontWeight: 700,
    color: COLORS.primary,
    backgroundColor: "#F1E7D4",
    borderLeftWidth: 3,
    borderLeftColor: COLORS.accent,
    paddingVertical: 4,
    paddingHorizontal: 8,
    marginTop: 16,
    marginBottom: 8,
  },
  // Bảng vàng công đức — dạng hàng (tên trái, số tiền/ngày phải).
  honorRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingVertical: 3.5,
    borderBottomWidth: 0.5,
    borderBottomColor: COLORS.divider,
  },
  honorLeft: { flex: 1, paddingRight: 10 },
  honorName: { fontSize: 10.5, fontWeight: 700, color: COLORS.ink },
  honorNote: { fontSize: 9, color: COLORS.muted },
  honorRight: { alignItems: "flex-end", minWidth: 96 },
  honorAmount: { fontSize: 10.5, fontWeight: 700, color: COLORS.primary },
  honorDate: { fontSize: 8, color: COLORS.muted },

  // Footer
  footer: {
    position: "absolute",
    bottom: 32,
    left: SIDE_PAD,
    right: SIDE_PAD,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 8.5,
    color: COLORS.muted,
    paddingTop: 6,
    borderTopWidth: 0.5,
    borderTopColor: COLORS.divider,
  },
});

// ─── Vine border (SVG vector, fixed per page) ──────────────────────

const FRAME_OUT_M = 24; // outer rectangle margin from page edge
const FRAME_IN_M = 32; // inner rectangle margin
const VINE_REACH = 64; // how far the corner vine curls along each edge

/**
 * Renders a single corner vine. `(cx, cy)` is the corner pivot;
 * `sx, sy` are ±1 reflection signs so the same geometry produces
 * all four corners, each curling INWARD toward the page centre.
 *   TL: ( +1, +1 )   TR: ( -1, +1 )
 *   BL: ( +1, -1 )   BR: ( -1, -1 )
 * We use sign-based reflection instead of rotation because rotating
 * an asymmetric path 90°/270° around the corner doesn't mirror it
 * along the perpendicular edge — the vines ended up pointing
 * outward in two of the corners.
 */
function vineCorner(
  cx: number,
  cy: number,
  sx: number,
  sy: number,
): React.ReactNode {
  const x = (off: number) => cx + sx * off;
  const y = (off: number) => cy + sy * off;
  return (
    <G>
      <Path
        d={`M ${x(VINE_REACH)} ${y(8)} Q ${x(10)} ${y(10)} ${x(8)} ${y(VINE_REACH)}`}
        stroke={COLORS.primary}
        strokeWidth={1}
        fill="none"
      />
      <Path
        d={`M ${x(VINE_REACH - 8)} ${y(16)} Q ${x(18)} ${y(18)} ${x(16)} ${y(VINE_REACH - 8)}`}
        stroke={COLORS.accent}
        strokeWidth={0.6}
        fill="none"
      />
      <Circle cx={x(VINE_REACH - 2)} cy={y(10)} r={2.4} fill={COLORS.accent} />
      <Circle cx={x(24)} cy={y(24)} r={3.2} fill={COLORS.primary} />
      <Circle cx={x(10)} cy={y(VINE_REACH - 2)} r={2.4} fill={COLORS.accent} />
      <Circle cx={x(40)} cy={y(14)} r={1.2} fill={COLORS.primary} />
      <Circle cx={x(14)} cy={y(40)} r={1.2} fill={COLORS.primary} />
    </G>
  );
}

/** Three-dot cluster at the midpoint of an edge. */
function midOrnament(
  cx: number,
  cy: number,
  vertical: boolean,
): React.ReactNode {
  const dx = vertical ? 0 : 9;
  const dy = vertical ? 9 : 0;
  return (
    <G>
      <Circle cx={cx} cy={cy} r={2.6} fill={COLORS.primary} />
      <Circle cx={cx - dx} cy={cy - dy} r={1.4} fill={COLORS.accent} />
      <Circle cx={cx + dx} cy={cy + dy} r={1.4} fill={COLORS.accent} />
    </G>
  );
}

// ─── Hình nền mờ (tuỳ chọn) ────────────────────────────────────────

/**
 * Hình nền của sổ đang dựng. Để trong context vì mọi trang đều vẽ
 * VineBorder, mà truyền tay một prop qua hơn chục chỗ gọi (và cả các
 * file trang khác) thì thế nào cũng sót một trang.
 */
export const WatermarkContext = createContext<{
  src: string;
  ratio: number;
  opacity: number;
} | null>(null);

/**
 * Hình nền luôn là MỘT hình ở chính giữa trang, kể cả trang khổ tự tính
 * rất rộng hay rất dài: lặp lại nhiều lần thì thành giấy dán tường, rối
 * mắt và tranh chỗ với sơ đồ. Co theo cạnh ngắn hơn của trang.
 */
function watermarkBox(
  width: number,
  height: number,
  ratio: number,
): { left: number; top: number; w: number; h: number } {
  const w = Math.min(width * 0.72, height * 0.72 * ratio);
  const h = w / ratio;
  return { left: (width - w) / 2, top: (height - h) / 2, w, h };
}

/** Bề ngang tấm hoành phi trên bìa A4 (pt). */
const BANNER_W = 480;

/** Tấm hoành phi với tên dòng họ in đè; cỡ chữ tự co theo độ dài tên. */
function CoverBanner({ id, title }: { id: BookBannerId; title: string }) {
  const banner = BOOK_BANNERS[id];
  const height = BANNER_W / banner.ratio;
  const [x0, y0, x1, y1] = banner.box;
  const lines = layoutTitle(
    title.toLocaleUpperCase("vi"),
    banner.arc * BANNER_W,
    (x1 - x0) * BANNER_W,
    (y1 - y0) * height,
  );
  const cx = ((x0 + x1) / 2) * BANNER_W;
  // Hai đầu cung võng xuống: nhấc đỉnh lên nửa độ võng để cả khối chữ nằm giữa vùng trống.
  const sag = Math.max(0, ...lines.flatMap((line) => line.letters.map((l) => l.y)));
  const cy = ((y0 + y1) / 2) * height - sag / 2;
  return (
    <View style={{ width: BANNER_W, height, marginVertical: 14, flexShrink: 0 }} wrap={false}>
      <Image src={pdfAssets.banners[id] ?? bannerSrc(id)} style={{ width: BANNER_W, height }} />
      {lines.flatMap(({ fontSize, letters, dy }, n) =>
        letters.map((l, i) => {
          const cell = fontSize * 1.6;
          return (
            <View
              key={`${n}-${i}`}
              style={{
                position: "absolute",
                left: cx + l.x - cell / 2,
                top: cy + dy + l.y - cell / 2,
                width: cell,
                height: cell,
                justifyContent: "center",
                alignItems: "center",
                transform: `rotate(${l.deg}deg)`,
              }}
            >
              <Text style={[serifStyle(), { fontSize, lineHeight: 1.2, color: banner.color }]}>{l.ch}</Text>
            </View>
          );
        }),
      )}
    </View>
  );
}

export type BookBorderId = "vine" | "fret";
export const BorderContext = createContext<BookBorderId>("vine");

const FRET_UNIT = 12;
const FRET_H = 9;
/** Một mắt hồi văn trong toạ độ (dọc cạnh, ngang cạnh), kèm đoạn chân nối sang mắt kế. */
const FRET_STEPS: [number, number][] = [[0, FRET_H], [0, 0], [9, 0], [9, 6], [4, 6], [4, 3], [6.5, 3]];

/** Đường hồi văn chạy dọc bốn cạnh của khung cách mép `m`, chừa bốn góc cho ô vuông. */
export function fretPath(width: number, height: number, m: number): string {
  const corner = FRET_H + 3;
  const sides: { len: number; at: (a: number, b: number) => [number, number] }[] = [
    { len: width - 2 * (m + corner), at: (a, b) => [m + corner + a, m + b] },
    { len: width - 2 * (m + corner), at: (a, b) => [m + corner + a, height - m - b] },
    { len: height - 2 * (m + corner), at: (a, b) => [m + b, m + corner + a] },
    { len: height - 2 * (m + corner), at: (a, b) => [width - m - b, m + corner + a] },
  ];
  const d: string[] = [];
  const line = (pts: [number, number][]) =>
    d.push(pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`).join(" "));
  for (const side of sides) {
    const n = Math.max(1, Math.floor(side.len / FRET_UNIT));
    const step = side.len / n; // giãn đều để mắt cuối khít vào góc
    const k = step / FRET_UNIT;
    for (let i = 0; i < n; i++) line(FRET_STEPS.map(([a, b]) => side.at(i * step + a * k, b)));
    line([side.at(0, FRET_H), side.at(side.len, FRET_H)]);
  }
  for (const [x, y] of [[m, m], [width - m - FRET_H, m], [m, height - m - FRET_H], [width - m - FRET_H, height - m - FRET_H]]) {
    for (const inset of [0, 3]) {
      const a = x + inset, b = y + inset, s = FRET_H - 2 * inset;
      line([[a, b], [a + s, b], [a + s, b + s], [a, b + s], [a, b]]);
    }
  }
  return d.join(" ");
}

function FretFrame({ width, height }: { width: number; height: number }) {
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <Rect x={14} y={14} width={width - 28} height={height - 28} stroke={COLORS.accent} strokeWidth={1.4} fill="none" />
      <Path d={fretPath(width, height, 18)} stroke={COLORS.primary} strokeWidth={1.1} fill="none" />
      <Rect x={30} y={30} width={width - 60} height={height - 60} stroke={COLORS.accent} strokeWidth={0.6} fill="none" />
    </Svg>
  );
}

export function VineBorder({
  width = PAGE_W,
  height = PAGE_H,
}: {
  width?: number;
  height?: number;
} = {}) {
  const watermark = useContext(WatermarkContext);
  const border = useContext(BorderContext);
  return (
    <View
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width,
        height,
      }}
      fixed
    >
      {watermark &&
        (() => {
          const t = watermarkBox(width, height, watermark.ratio);
          return (
            <Image
              src={watermark.src}
              style={{
                position: "absolute",
                left: t.left,
                top: t.top,
                width: t.w,
                height: t.h,
                opacity: watermark.opacity,
              }}
            />
          );
        })()}
      {border === "fret" ? (
        <FretFrame width={width} height={height} />
      ) : (
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        {/* Outer red rectangle */}
      <Rect
          x={FRAME_OUT_M}
          y={FRAME_OUT_M}
          width={width - FRAME_OUT_M * 2}
          height={height - FRAME_OUT_M * 2}
          stroke={COLORS.primary}
          strokeWidth={0.9}
          rx={6}
          opacity={0.65}
          fill="none"
        />
        {/* Inner amber rectangle */}
        <Rect
          x={FRAME_IN_M}
          y={FRAME_IN_M}
          width={width - FRAME_IN_M * 2}
          height={height - FRAME_IN_M * 2}
          stroke={COLORS.accent}
          strokeWidth={0.5}
          rx={3}
          opacity={0.6}
          fill="none"
        />
        {/* Four corner vines (sign-based reflection: each curls inward) */}
        {vineCorner(FRAME_OUT_M, FRAME_OUT_M, +1, +1)}
        {vineCorner(width - FRAME_OUT_M, FRAME_OUT_M, -1, +1)}
        {vineCorner(width - FRAME_OUT_M, height - FRAME_OUT_M, -1, -1)}
        {vineCorner(FRAME_OUT_M, height - FRAME_OUT_M, +1, -1)}
        {/* Mid-edge ornaments */}
        {midOrnament(width / 2, FRAME_OUT_M, false)}
        {midOrnament(width / 2, height - FRAME_OUT_M, false)}
        {midOrnament(FRAME_OUT_M, height / 2, true)}
        {midOrnament(width - FRAME_OUT_M, height / 2, true)}
      </Svg>
      )}
    </View>
  );
}

/** Định dạng tiền VND: 50000000 → "50.000.000 đ". */
function formatVnd(n: number): string {
  return `${n.toLocaleString("vi-VN")} đ`;
}

/** yyyy-mm-dd → dd/mm/yyyy (giữ nguyên nếu không parse được). */
function formatDmy(iso: string): string {
  const [y, m, d] = iso.split("-");
  return d && m && y ? `${d}/${m}/${y}` : iso;
}

// ─── Document ───────────────────────────────────────────────────────

/**
 * Nhãn nhóm Bảng vàng mặc định (tiếng Việt). KHÔNG import từ queries/honor: file đó kéo theo
 * Supabase client + i18n, mà sổ này còn chạy trong Web Worker (không có `window`). Nơi gọi muốn
 * theo ngôn ngữ đang chọn thì truyền `honorLabels`.
 */
const HONOR_LABELS_VI: Record<HonorCategory, string> = {
  donation_money: "Công đức (tiền)",
  donation_labor: "Đóng góp công sức",
  academic: "Thành tích học tập",
  other: "Khác",
};

interface Props {
  clan: ClanDetail;
  data: ClanBookData;
  include?: {
    tree?: boolean;
    /** Trang "Cây thư mục" khổ tự tính — cả cây liền một mạch. */
    folderTree?: boolean;
    detail?: boolean;
    restingPlaces?: boolean;
    heritage?: boolean;
    honor?: boolean;
    /** Số "lá" tối đa mỗi trang sơ đồ (mật độ do user chọn). */
    treePerPage?: number;
    /** Vẽ CẢ sơ đồ trên một trang khổ tự tính thay vì tách nhiều trang A4. */
    treeSinglePage?: boolean;
    /**
     * Thứ tự liệt kê danh bạ (giáo trình gia phả học, tr.47–49):
     *  - "generation" (hợp dựng, mặc định): hết đời 1 sang đời 2, đời 3…; dễ nhận vai vế;
     *  - "branch" (đơn dựng): đi hết một chi rồi mới sang chi khác; dễ nắm từng nhánh;
     *  - "combined": cắt dọc theo từng chi, trong mỗi chi xếp theo đời (hợp cho dòng họ lớn).
     */
    directoryOrder?: "generation" | "branch" | "combined";
    /** Kèm cả thành viên huyết thống CHƯA GẮN vào cây (không nối được tới Thuỷ tổ) như gốc phụ ở cuối sơ đồ. Mặc định tắt cho sơ đồ gọn. */
    treeUnlinked?: boolean;
    /** Hình nền mờ in chìm dưới mọi trang; bỏ trống = không có. */
    watermark?: BookWatermarkId;
    /** Kiểu khung viền trang: hoa dây (mặc định) hoặc hồi văn. */
    border?: BookBorderId;
    /** Hoành phi trang bìa; bỏ trống = bìa chữ như thường. */
    banner?: BookBannerId;
    /** Chữ in trên hoành phi; bỏ trống = tên dòng họ. */
    bannerText?: string;
    /** In mục "Dâu / rể kết hôn vào họ" (mặc định có). Dâu rể đã ghi kèm tên vợ/chồng ở phần Phả hệ nên có thể tắt cho gọn. */
    inLaws?: boolean;
    /** In trang "Số liệu dòng họ" (số thành viên, số đời, tỉ lệ nam/nữ, còn sống/đã mất, số người theo từng đời). Mặc định tắt. */
    stats?: boolean;
    /** In trang "Bản đồ dòng họ" (bản đồ Việt Nam tô theo số con cháu từng tỉnh). Mặc định tắt; cần đã nhập "Nơi ở hiện tại". */
    map?: boolean;
    /** In trang "Dòng thời gian" (trục dọc các mốc của dòng họ). Mặc định tắt. */
    timeline?: boolean;
    /** Mục lục, lời nói đầu, phả ký, phả hệ theo đời, ngoại phả, phụ khảo (mặc định có). */
    genealogy?: boolean;
  };
  /**
   * Optional personId → JPEG data URI map for embedding real avatar
   * photos. Persons not in the map fall back to the gendered
   * illustration. The caller pre-fetches these in exportClanBook so
   * the PDF render stays synchronous.
   */
  photoByPersonId?: Map<string, string>;
  /** id mục Mộ phần / Di sản → ảnh bìa data URI (cho thẻ). */
  coverByItemId?: Map<string, string>;
  /** QR (data URI) trỏ tới trang gia phả công khai — in ở trang bìa. */
  coverQrDataUri?: string;
  /** id mục → số trang, in vào mục lục (xem bookPages). */
  tocPages?: Record<string, number>;
  /**
   * Chỉ dựng một trang đệm (thay bìa) + trang mục lục. Dùng để dàn lại RIÊNG trang mục lục với số trang thật
   * mà không phải dàn trang lại cả cuốn sổ (xem mcp-server/src/book.tsx). Trang mục lục vẫn ở vị trí thứ 2 nên
   * số trang chân trang của nó đúng.
   */
  tocOnly?: boolean;
  /** Nhãn nhóm Bảng vàng theo ngôn ngữ đang chọn; thiếu thì dùng tiếng Việt. */
  honorLabels?: Record<HonorCategory, string>;
}

export function ClanBookPdf({ clan, data: rawData, include, photoByPersonId, coverByItemId, coverQrDataUri, tocPages, tocOnly, honorLabels }: Props) {
  ensurePdfFontRegistered();
  const data = cleanBookStrings(rawData);
  // Toàn bộ sổ dùng MỘT font — font đã chọn ở cây (không còn trộn với Be Vietnam Pro).
  styles.page.fontFamily = pdfSerifFamily();

  const showTree = include?.tree ?? true;
  const showFolderTree = include?.folderTree ?? true;
  const showDetail = include?.detail ?? true;
  const showRestingPlaces = include?.restingPlaces ?? true;
  const showHeritage = include?.heritage ?? true;
  const showHonor = include?.honor ?? true;
  const showGenealogy = include?.genealogy ?? true;
  const showInLaws = include?.inLaws ?? true;
  const showTimeline = include?.timeline ?? false;
  const showStats = include?.stats ?? false;
  const mapPeople = data.mapPeople ?? {};
  const showMap = (include?.map ?? false) && Object.keys(mapPeople).length > 0;
  const texts = data.texts ?? null;

  const HERITAGE_CAT_LABEL: Record<string, string> = {
    place: "Từ đường / đền / chùa",
    custom: "Tục lệ / gia phong",
    story: "Giai thoại / công trạng",
    artifact: "Tư liệu / kỷ vật",
  };

  const RP_KIND_LABEL: Record<string, string> = {
    grave: "Mộ / chôn cất",
    ashes_temple: "Gửi tro cốt ở chùa",
    columbarium: "Nhà lưu tro / tháp cốt",
    scattered: "Rải tro",
    other: "Khác",
  };
  const RP_STATUS_LABEL: Record<string, string> = {
    existing: "Hiện hữu",
    relocated: "Đã cải táng",
    lost: "Thất lạc",
  };

  const { persons, families } = data;
  const branchById = new Map(data.branches.map((b) => [b.id, b.name]));
  const personById = new Map(persons.map((p) => [p.id, p]));

  // Huyết thống vs dâu/rể phải phân theo DÒNG MÁU, KHÔNG theo generation:
  // recompute_generation cố ý "lan đời sang vợ/chồng" nên dâu/rể cũng có
  // generation (= đời của người bạn đời). Vì vậy generation != null KHÔNG
  // đồng nghĩa huyết thống. Dòng máu = Thuỷ tổ, hoặc sinh ra trong họ (có
  // mặt trong childToFamily).
  const split = splitLineage(persons, families, data.childToFamily);
  const isLineage = (pid: string): boolean => split.lineage.has(pid);
  const bloodline = persons.filter((p) => split.lineage.has(p.id));
  const inLaws = persons.filter((p) => split.inLaws.has(p.id));
  const kin = persons.filter((p) => split.kin.has(p.id));

  const spousesByPerson = new Map<string, string[]>();
  const childrenByParent = new Map<string, string[]>();
  const fatherOf = new Map<string, string>();
  const motherOf = new Map<string, string>();
  const familyById = new Map(families.map((f) => [f.id, f]));
  // Thứ tự các gia đình (vợ cả → vợ hai → …): spouse_order rồi created_at — CÙNG cách cây trong app (familyChartAdapter) sắp.
  // Dùng để (1) liệt kê vợ/chồng đúng thứ tự, (2) xếp con theo TỪNG BÀ VỢ rồi mới tới con thứ mấy; nếu chỉ xếp theo con thứ mấy thì
  // con của vợ cả và vợ hai xen kẽ nhau và lệch với cây trong app.
  const familyRank = familyRankMap(families);

  for (const fam of [...families].sort((a, b) => (familyRank.get(a.id) ?? 0) - (familyRank.get(b.id) ?? 0))) {
    if (fam.husband_id && fam.wife_id) {
      pushTo(spousesByPerson, fam.husband_id, fam.wife_id);
      pushTo(spousesByPerson, fam.wife_id, fam.husband_id);
    }
  }

  for (const [childId, famId] of Object.entries(data.childToFamily)) {
    const fam = familyById.get(famId);
    if (!fam) continue;
    // Cha/mẹ sinh học — ghi cả hai để hiển thị "Cha" / "Mẹ".
    if (fam.husband_id) fatherOf.set(childId, fam.husband_id);
    if (fam.wife_id) motherOf.set(childId, fam.wife_id);
    // Sơ đồ + đánh số d'Aboville + danh sách "Con": chỉ gắn con vào
    // MỘT cha/mẹ thuộc dòng máu (ưu tiên cha) để tránh nhân đôi cả
    // nhánh khi người hôn phối lỡ bị gán đời. Người cưới vào không
    // hiện như một gốc song song nữa.
    const h = fam.husband_id;
    const w = fam.wife_id;
    const parent =
      h && isLineage(h) ? h : w && isLineage(w) ? w : (h ?? w ?? null);
    if (parent) pushTo(childrenByParent, parent, childId);
  }

  // Sắp con theo thứ tự anh chị em (con thứ mấy → ngày sinh → tên) MỘT
  // lần, để mọi nơi đọc childrenByParent (sơ đồ cây, phân trang nhánh,
  // đánh số, danh sách Con) đều cùng thứ tự — con cả luôn đứng đầu.
  for (const arr of childrenByParent.values()) {
    arr.sort((a, b) => {
      const pa = personById.get(a);
      const pb = personById.get(b);
      if (!pa || !pb) return 0;
      return compareChildren(pa, pb, familyRank, data.childToFamily, birthOrder);
    });
  }

  // d'Aboville numbering — DFS from roots.
  const sttById = new Map<string, string>();
  const orderInSiblings = new Map<string, number>();
  const minGen = bloodline.reduce(
    (m, p) => Math.min(m, p.generation ?? Infinity),
    Infinity,
  );
  // Gốc cây = Thuỷ tổ (is_root). Chỉ khi không ai được đánh dấu mới
  // tạm lấy theo đời nhỏ nhất — tránh kéo cả vợ/chồng đời 1 thành gốc.
  const explicitRoots = bloodline.filter((p) => p.is_root);
  const roots = (
    explicitRoots.length > 0
      ? explicitRoots
      : bloodline.filter((p) => p.generation === minGen)
  ).sort(birthOrder);

  function assignStt(personId: string, prefix: string) {
    sttById.set(personId, prefix);
    const kids = (childrenByParent.get(personId) ?? [])
      .map((id) => personById.get(id))
      .filter((p): p is PersonDetail => !!p && p.generation !== null);
    kids.forEach((k, i) => {
      orderInSiblings.set(k.id, i);
      assignStt(k.id, `${prefix}.${i + 1}`);
    });
  }
  roots.forEach((r, i) => {
    orderInSiblings.set(r.id, i);
    assignStt(r.id, `${i + 1}`);
  });

  // Don't drop bloodline members whose parent link is missing/broken
  // (orphaned data) — they'd silently vanish from the book. Treat each
  // such person as an extra root and number them after the real roots,
  // pulling in their descendants too. Guarantees every bloodline member
  // appears, in a deterministic order.
  let nextRoot = roots.length;
  const orphans = bloodline
    .filter((p) => !sttById.has(p.id))
    .sort(
      (a, b) =>
        (a.generation ?? 0) - (b.generation ?? 0) || birthOrder(a, b),
    );
  for (const p of orphans) {
    if (sttById.has(p.id)) continue; // picked up as a descendant meanwhile
    orderInSiblings.set(p.id, nextRoot);
    assignStt(p.id, `${nextRoot + 1}`);
    nextRoot++;
  }

  // Thứ tự danh bạ: thuỷ tổ (đời 1) trước → theo đời → trong mỗi đời
  // theo thứ tự anh chị em (số d'Aboville giữ đúng nhánh + thứ tự con).
  // Sắp theo generation trước, rồi compareStt, nên đọc lần lượt Đời 1,
  // Đời 2, Đời 3… thay vì đi sâu hết một nhánh mới sang nhánh khác.
  const directoryOrder = include?.directoryOrder ?? "generation";
  const sttOf = (id: string) => sttById.get(id) ?? "999999";
  const bloodlineSorted = [...bloodline].sort((a, b) => {
    if (directoryOrder === "branch") return compareStt(sttOf(a.id), sttOf(b.id));
    if (directoryOrder === "combined") {
      return (
        compareStt(branchKeyOfStt(sttOf(a.id)), branchKeyOfStt(sttOf(b.id))) ||
        (a.generation ?? 0) - (b.generation ?? 0) ||
        compareStt(sttOf(a.id), sttOf(b.id))
      );
    }
    return (a.generation ?? 0) - (b.generation ?? 0) || compareStt(sttOf(a.id), sttOf(b.id));
  });

  // Gốc cho SƠ ĐỒ CÂY = Thuỷ tổ + mọi người huyết thống không tới được từ
  // Thuỷ tổ (mồ côi liên kết) làm gốc phụ → không sót ai trên sơ đồ (khớp
  // với danh bạ). Đây là lỗi "xuất thiếu thành viên" trước đây.
  const treeCovered = new Set<string>();
  const treeRoots: PersonDetail[] = [];
  const addSubtree = (id: string) => {
    const q = [id];
    while (q.length > 0) {
      const cur = q.shift()!;
      if (treeCovered.has(cur)) continue;
      treeCovered.add(cur);
      for (const cid of childrenByParent.get(cur) ?? []) {
        const c = personById.get(cid);
        if (c && c.generation !== null && !treeCovered.has(cid)) q.push(cid);
      }
    }
  };
  for (const r of roots) {
    if (treeCovered.has(r.id)) continue;
    treeRoots.push(r);
    addSubtree(r.id);
  }
  // Người huyết thống không nối được tới Thuỷ tổ: chỉ vẽ khi bật `treeUnlinked` (mặc định tắt — họ rơi rớt ở cuối sơ đồ làm cây kém đẹp).
  // Danh bạ vẫn liệt kê đủ mọi người.
  if (include?.treeUnlinked ?? false) {
    for (const p of bloodlineSorted) {
      if (treeCovered.has(p.id)) continue;
      treeRoots.push(p);
      addSubtree(p.id);
    }
  }

  // Cây thư mục: cùng bộ gốc với sơ đồ, nên hai trang không bao giờ lệch
  // nhau về chuyện ai có mặt.
  const genOffset = clan.generation_offset ?? 0;
  const folderPersonCache = new Map<string, FolderPdfPerson>();
  const folderPerson = (id: string): FolderPdfPerson | undefined => {
    const hit = folderPersonCache.get(id);
    if (hit) return hit;
    const p = personById.get(id);
    if (!p) return undefined;
    // Nhiều cụ đời trước chỉ ghi được năm ÂM LỊCH (không có ngày dương).
    // Bỏ qua thì cả một đời in ra trống trơn dù gia phả có ghi năm.
    const b = p.birth_date?.slice(0, 4) ?? p.birth_lunar_year ?? null;
    const d = p.death_date?.slice(0, 4) ?? p.death_lunar_year ?? null;
    const out: FolderPdfPerson = {
      id: p.id,
      name: p.full_name,
      gender: p.gender,
      generation: p.generation === null ? null : p.generation - genOffset,
      // Dòng phụ dưới tên: năm, rồi "Thuỷ tổ"/vai trò, tuổi thọ, ngày giỗ (như thẻ cây trong app).
      years: [
        b || d ? `${b ?? "?"}–${d ?? (p.is_living ? "nay" : "?")}` : "",
        p.is_root ? "Thuỷ tổ" : "",
        roleLabel(p.role) ?? "",
        ...(clan.display_death_details && !p.is_living
          ? [
              lifespanPhrase(p.lifespan_years, p.birth_date, p.death_date),
              p.death_anniv_lunar_month && p.death_anniv_lunar_day
                ? `Giỗ ${p.death_anniv_lunar_day}/${p.death_anniv_lunar_month} ÂL`
                : "",
            ]
          : []),
      ]
        .filter(Boolean)
        .join(" · "),
      photo: photoByPersonId?.get(p.id) ?? avatarSrc(p.gender),
    };
    folderPersonCache.set(id, out);
    return out;
  };
  const folderRows = showFolderTree
    ? buildFolderPdfRows({
        roots: treeRoots.map((r) => r.id),
        person: folderPerson,
        childrenOf: (id) => childrenByParent.get(id) ?? [],
        spousesOf: (id) => spousesByPerson.get(id) ?? [],
        otherParentOf: (childId, parentId) => {
          const fam = familyById.get(data.childToFamily[childId]);
          if (!fam) return null;
          return fam.husband_id === parentId ? fam.wife_id : fam.husband_id;
        },
      })
    : [];

  const stats = {
    bloodlineCount: bloodline.length,
    inLawCount: inLaws.length,
    maxGen:
      bloodline.length > 0
        ? bloodline.reduce((m, p) => Math.max(m, p.generation ?? 0), 0)
        : 0,
    branches: data.branches.length,
  };

  const today = new Date();
  const todayLabel = `${pad(today.getDate())}/${pad(today.getMonth() + 1)}/${today.getFullYear()}`;
  const cleanName = stripParenthetical(clan.name);

  // Thẻ danh bạ: dựng dữ liệu trước để biết thẻ cao nhất rồi đặt MỌI thẻ cùng chiều cao.
  const detailModels = new Map<string, CardModel>();
  if (showDetail) {
    for (const p of bloodlineSorted) {
      detailModels.set(
        p.id,
        fitCardModel(personCardModel(
          p,
          orderInSiblings,
          childrenByParent,
          spousesByPerson,
          fatherOf,
          motherOf,
          personById,
          branchById,
          clan.generation_offset,
          photoByPersonId,
          clan.display_death_details,
          clan.display_living_full_dob,
        )),
      );
    }
  }
  const detailCardH = Math.max(
    0,
    ...[...detailModels.values()].map(estimateCardHeight),
  );
  // Dâu/rể xếp theo ĐỜI của vợ/chồng trong họ (đời 1, 2, 3…), cùng đời thì theo số thứ tự của vợ/chồng (đúng thứ tự anh chị em);
  // người không nối được tới ai trong họ xếp cuối, theo bảng chữ cái.
  const inLawSpouseKey = (p: PersonDetail) => {
    for (const sid of spousesByPerson.get(p.id) ?? []) {
      const sp = personById.get(sid);
      if (sp && isLineage(sp.id)) {
        return { gen: sp.generation ?? Number.MAX_SAFE_INTEGER - 1, stt: sttById.get(sp.id) ?? "999999" };
      }
    }
    return { gen: Number.MAX_SAFE_INTEGER, stt: "999999" };
  };
  const inLawsSorted = [...inLaws].sort((a, b) => {
    const ka = inLawSpouseKey(a);
    const kb = inLawSpouseKey(b);
    return ka.gen - kb.gen || compareStt(ka.stt, kb.stt) || a.full_name.localeCompare(b.full_name, "vi");
  });
  const inLawModels = new Map(
    inLawsSorted.map((p) => [p.id, fitCardModel(inLawCardModel(
      p,
      spousesByPerson,
      personById,
      photoByPersonId,
      [fatherOf.get(p.id), motherOf.get(p.id)].flatMap((id) => (id ? (personById.get(id)?.full_name ?? []) : [])),
      showGenealogy && inLawSpouseKey(p).gen !== Number.MAX_SAFE_INTEGER,
    ))] as const),
  );
  const inLawCardH = Math.max(0, ...[...inLawModels.values()].map(estimateCardHeight));

  const nameOf = (id: string | undefined) => (id ? (personById.get(id)?.full_name ?? "") : "");
  const kinRows = [...kin]
    .sort((a, b) => a.full_name.localeCompare(b.full_name, "vi"))
    .map((p) => [
      p.full_name,
      [nameOf(fatherOf.get(p.id)), nameOf(motherOf.get(p.id))].filter(Boolean).join(", "),
      (spousesByPerson.get(p.id) ?? []).map(nameOf).filter(Boolean).join(", "),
    ]);

  // Thẻ Mộ phần / Di sản: chữ cắt ngắn để vừa thẻ, rồi mọi thẻ cùng chiều cao (thẻ cao nhất).
  type RP = (typeof data.restingPlaces)[number];
  type HR = (typeof data.heritage)[number];
  const restingText = (rp: RP) => ({
    title: clip(rp.name || rp.location_name || RP_KIND_LABEL[rp.kind], 44),
    meta: `${RP_KIND_LABEL[rp.kind]}${rp.status !== "existing" ? ` · ${RP_STATUS_LABEL[rp.status]}` : ""}`,
    loc: clip(joinPlaces([rp.location_name, rp.location_detail]), 120),
    address: rp.address ? clip(rp.address, 120) : "",
    who: rp.occupant_names.length > 0 ? clip(`An nghỉ: ${rp.occupant_names.join(", ")}`, 80) : "",
  });
  const heritageText = (h: HR) => ({
    title: clip(h.title, 44),
    meta: clip(
      [h.location_name || null, h.built_year ? `năm ${h.built_year}` : null].filter(Boolean).join(" · "),
      50,
    ),
    // Mô tả / nội dung di sản là Markdown: gỡ ký hiệu (##, **, danh sách…) rồi mới cắt gọn, kẻo thẻ in ra "## Bối cảnh lịch sử".
    summary: h.summary ? clip(stripMarkdown(h.summary), 90) : "",
    body: h.body ? clip(stripMarkdown(h.body), 110) : "",
    who: h.people_names.length > 0 ? clip(`Liên quan: ${h.people_names.join(", ")}`, 80) : "",
  });
  // Dòng cao = cỡ chữ × 1,45 (lineHeight của trang); số ký tự mỗi dòng tính dư để không bao giờ thiếu chỗ.
  const T = { perLine: 17, lineH: 14.6 }; // tiêu đề 10pt đậm
  const M = { perLine: 26, lineH: 11.8 }; // 8pt
  const B = { perLine: 23, lineH: 12.4 }; // 8,5pt
  const restingCardH = Math.max(
    0,
    ...data.restingPlaces.map((rp) => {
      const t = restingText(rp);
      return estimateMediaHeight([
        { text: t.title, ...T, gap: 1 },
        { text: t.meta, ...M, gap: 3 },
        ...(t.loc ? [{ text: t.loc, ...B, gap: 2 }] : []),
        ...(t.address ? [{ text: t.address, ...B, gap: 2 }] : []),
        ...(t.who ? [{ text: t.who, ...M, gap: 3 }] : []),
      ]);
    }),
  );
  const heritageCardH = Math.max(
    0,
    ...data.heritage.map((h) => {
      const t = heritageText(h);
      return estimateMediaHeight([
        { text: t.title, ...T, gap: 1 },
        ...(t.meta ? [{ text: t.meta, ...M, gap: 3 }] : []),
        ...(t.summary ? [{ text: t.summary, ...B, gap: 2 }] : []),
        ...(t.body ? [{ text: t.body, ...B, gap: 2 }] : []),
        ...(t.who ? [{ text: t.who, ...M, gap: 3 }] : []),
      ]);
    }),
  );

  // Mục lục liệt kê ĐÚNG những trang sẽ có trong sổ, theo thứ tự trang, với
  // tiêu đề y như tiêu đề trang. Điều kiện ở đây phải khớp điều kiện dựng
  // từng trang bên dưới.
  const tocItems: TocEntry[] = [
    ...(texts?.preface ? [{ title: "Lời nói đầu", id: "sec-preface" }] : []),
    { title: "Phàm lệ", id: "sec-phamle" },
    ...(hasClanIntro(texts) ? [{ title: "Giới thiệu dòng họ", id: "sec-intro" }] : []),
    { title: "Phả ký", id: "sec-phaky" },
    ...(showStats && persons.length > 0 ? [{ title: "Số liệu dòng họ", id: "sec-solieu" }] : []),
    ...(showMap ? [{ title: "Bản đồ dòng họ", id: "sec-bando" }] : []),
    ...((showTree && bloodline.length > 0) || folderRows.length > 0
      ? [{ title: "Sơ đồ cây gia phả", id: showTree && bloodline.length > 0 ? "sec-tree" : "sec-tree-folder" }]
      : []),
    ...(bloodline.length > 0 ? [{ title: "Phả hệ", id: "sec-phahe" }] : []),
    ...(showDetail && bloodlineSorted.length > 0
      ? [{ title: "Danh bạ chi tiết", id: "sec-danhba" }]
      : []),
    ...(showInLaws && inLaws.length > 0 ? [{ title: "Dâu / rể kết hôn vào họ", id: "sec-dauree" }] : []),
    ...(hasMarriages(bloodlineSorted, spousesByPerson, personById)
      ? [{ title: "Quan hệ cưới gả", id: "sec-cuoiga" }]
      : []),
    ...(showInLaws && kin.length > 0 ? [{ title: "Thân quyến bên dâu / rể", id: "sec-thanquyen" }] : []),
    ...(texts?.ngoai_pha ? [{ title: "Ngoại phả", id: "sec-ngoaipha" }] : []),
    ...(showHonor && data.honor.length > 0
      ? [{ title: "Bảng vàng công đức", id: "sec-bangvang" }]
      : []),
    ...(showRestingPlaces && data.restingPlaces.length > 0
      ? [{ title: "Mộ phần & tro cốt", id: "sec-mophan" }]
      : []),
    ...(showHeritage && data.heritage.length > 0
      ? [{ title: "Di sản & Văn hoá", id: "sec-disan" }]
      : []),
    ...(showTimeline && (data.timeline?.length ?? 0) > 0 ? [{ title: "Dòng thời gian", id: "sec-thoigian" }] : []),
    ...(hasAnniversaries(persons) ? [{ title: "Danh sách ngày giỗ", id: "sec-gio" }] : []),
    ...(texts?.phu_khao ? [{ title: "Phụ khảo", id: "sec-phukhao" }] : []),
    ...(showGenealogy ? [{ title: "Trang ghi chép bổ sung", id: "sec-ghichep" }] : []),
  ];

  const watermarkValue = include?.watermark
    ? {
        ...BOOK_WATERMARKS[include.watermark],
        src: pdfAssets.watermarks[include.watermark] ?? BOOK_WATERMARKS[include.watermark].src,
      }
    : null;

  if (tocOnly) {
    return (
      <Document title={`Gia phả - ${cleanName}`} author="Dòng Họ Việt" subject={`Sổ gia phả dòng họ ${cleanName}`}>
        <BorderContext.Provider value={include?.border ?? "vine"}>
        <WatermarkContext.Provider value={watermarkValue}>
          <Page size="A4" style={styles.page} />
          {showGenealogy && <TocPage items={tocItems} pages={tocPages} />}
        </WatermarkContext.Provider>
        </BorderContext.Provider>
      </Document>
    );
  }

  return (
    <Document
      title={`Gia phả - ${cleanName}`}
      author="Dòng Họ Việt"
      subject={`Sổ gia phả dòng họ ${cleanName}`}
    >
      <BorderContext.Provider value={include?.border ?? "vine"}>
        <WatermarkContext.Provider value={watermarkValue}>
      {/* ─── Cover ──────────────────────────────────────────────── */}
      <Page size="A4" style={styles.page}>
        <VineBorder />
        <View style={styles.coverWrap}>
          {include?.banner ? (
            <>
              <Text style={[styles.coverEyebrow, serifStyle()]}>GIA PHẢ</Text>
              <CoverBanner id={include.banner} title={include.bannerText?.trim() || withHoPrefix(cleanName)} />
            </>
          ) : (
            <>
              <Image src={pdfAssets.logo} style={styles.coverLogo} />
              <Text style={[styles.coverEyebrow, serifStyle()]}>GIA PHẢ</Text>
              <Text style={[styles.coverTitle, serifStyle()]}>{withHoPrefix(cleanName)}</Text>
            </>
          )}
          {texts?.place_line ? (
            <Text style={[styles.coverTagline, serifStyle(), { marginBottom: 10 }]}>{texts.place_line}</Text>
          ) : null}
          <View style={styles.coverDivider} />
          <Text style={[styles.coverTagline, serifStyle()]}>Phả hệ chính thức</Text>
          {clan.description && !looksLikeDebug(clan.description) ? (
            <Text style={styles.coverSubtitle}>{clip(clan.description, 600)}</Text>
          ) : null}
          <View style={styles.coverFooter} wrap={false}>
            <Text style={styles.coverStat}>
              Tổng {stats.bloodlineCount} con cháu, {stats.maxGen} đời
              {stats.branches > 0 ? `, ${stats.branches} chi` : ""}
            </Text>
            {stats.inLawCount > 0 ? (
              <Text style={styles.coverStat}>
                Kèm {stats.inLawCount} dâu/rể kết hôn vào họ
              </Text>
            ) : null}
            <Text style={styles.coverDateline}>Biên soạn ngày {todayLabel}</Text>
            {coverQrDataUri ? (
              <View style={{ alignItems: "center", marginTop: 12 }} wrap={false}>
                <Image src={coverQrDataUri} style={{ width: 80, height: 80 }} />
                <Text style={{ fontSize: 9, color: COLORS.muted, marginTop: 4 }}>
                  Quét để xem gia phả online
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </Page>

      {showGenealogy && <TocPage items={tocItems} pages={tocPages} />}

      {showGenealogy && texts?.preface && <PrefacePage text={texts.preface} compilers={texts.compilers} place={texts.place_line} />}

      {/* ─── Phàm lệ ─────────────────────────────────────────── */}
      <Page size="A4" style={styles.page}>
        <VineBorder />
<PageNumber />
        <H1Rule id="sec-phamle">Phàm lệ</H1Rule>
        <Text style={styles.intro}>
          Một vài quy ước sử dụng trong cuốn gia phả này.
        </Text>
        <PhamLeItem>
          Cuốn sách đi từ tổng quan (phả ký, số liệu) tới sơ đồ cây, phả hệ,
          {" "}danh bạ, dâu/rể và cưới gả, rồi mộ phần, di sản, dòng thời gian và
          {" "}ngày giỗ. Cuối sách có trang trống để gia đình ghi thêm.
        </PhamLeItem>
        <PhamLeItem>
          Mỗi người trong huyết thống ghi kèm "Đời N" — số đời tính từ
          {" "}Thuỷ tổ. (Tuỳ cấu hình dòng họ, Thuỷ tổ được tính là Đời 1
          {" "}hoặc Đời 0; các đời sau cộng dần.)
        </PhamLeItem>
        <PhamLeItem>
          Danh bạ bắt đầu từ Thuỷ tổ, lần lượt theo từng đời; trong mỗi
          {" "}đời xếp theo thứ tự anh - chị - em (con trưởng trước). Người
          {" "}ngoài huyết thống (dâu/rể và thân quyến của họ) liệt kê ở mục riêng sau danh bạ.
        </PhamLeItem>
        <PhamLeItem>
          Năm sinh - năm mất ghi theo dương lịch. Khi có thông tin
          {" "}đầy đủ, mỗi người còn có ngày sinh / mất / giỗ theo âm
          {" "}lịch (Hồ Ngọc Đức), kèm Can Chi.
        </PhamLeItem>
        <PhamLeItem>
          Vai vế "Trưởng" dành cho con cả trong nhóm anh chị em;
          {" "}"Thứ" dành cho các con sau.
        </PhamLeItem>
        <PhamLeItem>
          Phần Mộ phần &amp; Di sản trình bày dạng thẻ (mỗi mục một thẻ,
          {" "}có ảnh kèm theo nếu có); Di sản được gom theo nhóm: từ đường,
          {" "}tục lệ, giai thoại, tư liệu.
        </PhamLeItem>
        <PhamLeItem>
          Trường để trống nghĩa là chưa có thông tin - chứ không
          {" "}phải là không tồn tại.
        </PhamLeItem>
      </Page>

      {showGenealogy && texts && hasClanIntro(texts) && (
        <ClanIntroPage clanName={withHoPrefix(cleanName)} texts={texts} />
      )}

      {showGenealogy && (
        <PhaKyPages
          text={texts?.phaky ?? null}
          stats={{
            bloodline,
            inLaws,
            branchName: (id) => (id ? (branchById.get(id) ?? null) : null),
            genOffset: clan.generation_offset ?? 0,
            spousesByPerson,
            personById,
          }}
        />
      )}

      {showStats && persons.length > 0 && <ClanStatsPage
          persons={persons}
          families={families}
          genOffset={clan.generation_offset ?? 0}
          breakdown={`Gồm ${bloodline.length} con cháu, ${inLaws.length} dâu/rể${kin.length > 0 ? ` và ${kin.length} thân quyến bên dâu/rể` : ""}.`}
        />}

      {showMap && <ClanMapPage counts={mapPeople} />}

      {/* ─── Cây phả hệ (SVG diagram, paginated) ─────────────── */}
      {showTree && bloodline.length > 0 &&
        renderTreePages({
          roots: treeRoots,
          childrenByParent,
          personById,
          spousesByPerson,
          genOffset,
          budget: include?.treePerPage,
          singlePage: include?.treeSinglePage,
          showLivingFullDob: clan.display_living_full_dob,
          showDeathDetails: clan.display_death_details,
          photoByPersonId,
        })}

      {/* ─── Cây thư mục (khổ giấy tự tính theo cây) ─────────── */}
      {folderRows.length > 0 && renderFolderTreePages(folderRows, !include?.treeSinglePage)}

      {showGenealogy && bloodline.length > 0 && (
        <PhaHePages
          input={{
            data,
            bloodline: bloodlineSorted,
            personById,
            spousesByPerson,
            fatherOf,
            motherOf,
            sttById,
            genOffset: clan.generation_offset ?? 0,
          }}
        />
      )}

      {/* ─── Danh bạ chi tiết (3-card grid) ─────────────────── */}
      {showDetail && bloodlineSorted.length > 0 && (
        <Page size="A4" style={styles.page}>
        <VineBorder />
<PageNumber />
          <H1Rule id="sec-danhba">Danh bạ chi tiết</H1Rule>
          <Text style={styles.intro}>
            Hồ sơ tra cứu từng người (năm sinh – mất, cha mẹ, vợ/chồng,
            nơi chốn). Muốn xem ai là con của ai thì xem mục Phả hệ. Xếp
            theo đời, trong đời theo thứ tự anh - chị - em.
          </Text>

          {chunk(bloodlineSorted, 3).map((row, i) => (
            <View key={i} style={styles.cardRow} wrap={false}>
              {row.map((p, ci) => (
                <View
                  key={p.id}
                  style={[
                    styles.card,
                    ci === row.length - 1 ? styles.cardLast : {},
                    { height: detailCardH },
                  ]}
                >
                  <CardFrameDeco />
                  {renderCardModel(detailModels.get(p.id)!)}
                </View>
              ))}
            </View>
          ))}
        </Page>
      )}

      {/* ─── Dâu / rể (3-card grid, same style as danh bạ) ──── */}
      {showInLaws && inLaws.length > 0 && (
        <Page size="A4" style={styles.page}>
        <VineBorder />
<PageNumber />
          <H1Rule id="sec-dauree">Dâu / rể kết hôn vào họ</H1Rule>
          <Text style={styles.intro}>
            Người ngoài huyết thống, xếp theo đời của vợ/chồng trong họ
            (đời 1 trước), cùng đời thì theo thứ tự anh - chị - em. Ghi
            kèm vợ/chồng trong họ để tra ngược.
          </Text>
          {chunk(inLawsSorted, 3).map((row, i) => (
            <View key={i} style={styles.cardRow} wrap={false}>
              {row.map((p, ci) => (
                <View
                  key={p.id}
                  style={[
                    styles.card,
                    ci === row.length - 1 ? styles.cardLast : {},
                    { height: inLawCardH },
                  ]}
                >
                  <CardFrameDeco />
                  {renderCardModel(inLawModels.get(p.id)!)}
                </View>
              ))}
            </View>
          ))}
        </Page>
      )}

      {showGenealogy && (
        <MarriageTablePages
          bloodline={bloodlineSorted}
          spousesByPerson={spousesByPerson}
          personById={personById}
          genOffset={clan.generation_offset ?? 0}
        />
      )}

      {showInLaws && kin.length > 0 && <KinTablePages rows={kinRows} />}

      {showGenealogy && texts?.ngoai_pha && <NgoaiPhaTextPage text={texts.ngoai_pha} />}

      {/* ─── Bảng vàng công đức (nhóm theo loại, dạng hàng) ─── */}
      {showHonor && data.honor.length > 0 && (
        <Page size="A4" style={styles.page}>
          <VineBorder />
<PageNumber />
          <H1Rule id="sec-bangvang">Bảng vàng công đức</H1Rule>
          <Text style={styles.intro}>
            Ghi công những tấm lòng đóng góp và vinh danh thành tích của con
            cháu dòng họ.
          </Text>
          {(
            [
              "donation_money",
              "donation_labor",
              "academic",
              "other",
            ] as HonorCategory[]
          ).map((cat) => {
            const items = data.honor.filter((h) => h.category === cat);
            if (items.length === 0) return null;
            return (
              <View key={cat}>
                <Text style={[styles.honorSubhead, serifStyle()]}>
                  {(honorLabels ?? HONOR_LABELS_VI)[cat]}
                </Text>
                {items.map((h) => (
                  <View key={h.id} style={styles.honorRow} wrap={false}>
                    <View style={styles.honorLeft}>
                      <Text style={styles.honorName}>{h.honoree_name}</Text>
                      {h.note ? (
                        <Text style={styles.honorNote}>{h.note}</Text>
                      ) : null}
                    </View>
                    <View style={styles.honorRight}>
                      {h.amount != null ? (
                        <Text style={styles.honorAmount}>
                          {formatVnd(h.amount)}
                        </Text>
                      ) : null}
                      {h.occurred_on ? (
                        <Text style={styles.honorDate}>
                          {formatDmy(h.occurred_on)}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                ))}
              </View>
            );
          })}
        </Page>
      )}

      {/* ─── Mộ phần & tro cốt (lưới thẻ) ───────────────────── */}
      {showRestingPlaces && data.restingPlaces.length > 0 && (
        <Page size="A4" style={styles.page}>
          <VineBorder />
<PageNumber />
          <H1Rule id="sec-mophan">Mộ phần & tro cốt</H1Rule>
          <Text style={styles.intro}>
            Nơi an nghỉ của các cụ: mộ phần, tro cốt gửi chùa / tháp họ.
          </Text>
          {chunk(data.restingPlaces, 3).map((row, i) => (
            <View key={i} style={styles.cardRow} wrap={false}>
              {row.map((rp, ci) => {
                const cover = coverByItemId?.get(rp.id);
                const t = restingText(rp);
                return (
                  <View
                    key={rp.id}
                    style={[
                      styles.mediaCard,
                      ci === row.length - 1 ? styles.cardLast : {},
                      { height: restingCardH },
                    ]}
                  >
                    {cover ? (
                      <Image src={cover} style={styles.mediaImg} />
                    ) : (
                      <CoverPlaceholder kind="grave" />
                    )}
                    <Text style={[styles.mediaTitle, serifStyle()]}>{t.title}</Text>
                    <Text style={styles.mediaMeta}>{t.meta}</Text>
                    {t.loc ? <Text style={styles.mediaText}>{t.loc}</Text> : null}
                    {t.address ? <Text style={styles.mediaText}>{t.address}</Text> : null}
                    {t.who ? <Text style={styles.mediaMeta}>{t.who}</Text> : null}
                  </View>
                );
              })}
            </View>
          ))}
        </Page>
      )}

      {/* ─── Di sản & Văn hoá (nhóm theo loại + lưới thẻ) ────── */}
      {showHeritage && data.heritage.length > 0 && (
        <Page size="A4" style={styles.page}>
          <VineBorder />
<PageNumber />
          <H1Rule id="sec-disan">Di sản & Văn hoá</H1Rule>
          <Text style={styles.intro}>
            Từ đường, tục lệ, giai thoại, tư liệu — những giá trị tinh thần
            của dòng họ.
          </Text>
          {(["place", "custom", "story", "artifact"] as const).map((cat) => {
            const items = data.heritage.filter((h) => h.category === cat);
            if (items.length === 0) return null;
            return (
              <View key={cat}>
                <Text style={[styles.mediaSubhead, serifStyle()]}>{HERITAGE_CAT_LABEL[cat]}</Text>
                {chunk(items, 3).map((row, i) => (
                  <View key={i} style={styles.cardRow} wrap={false}>
                    {row.map((h, ci) => {
                      const cover = coverByItemId?.get(h.id);
                      const t = heritageText(h);
                      return (
                        <View
                          key={h.id}
                          style={[
                            styles.mediaCard,
                            ci === row.length - 1 ? styles.cardLast : {},
                            { height: heritageCardH },
                          ]}
                        >
                          {cover ? (
                            <Image src={cover} style={styles.mediaImg} />
                          ) : (
                            <CoverPlaceholder kind="heritage" />
                          )}
                          <Text style={[styles.mediaTitle, serifStyle()]}>{t.title}</Text>
                          {t.meta ? <Text style={styles.mediaMeta}>{t.meta}</Text> : null}
                          {t.summary ? <Text style={styles.mediaSummary}>{t.summary}</Text> : null}
                          {t.body ? <Text style={styles.mediaText}>{t.body}</Text> : null}
                          {t.who ? <Text style={styles.mediaMeta}>{t.who}</Text> : null}
                        </View>
                      );
                    })}
                  </View>
                ))}
              </View>
            );
          })}
        </Page>
      )}

      {showTimeline && (data.timeline?.length ?? 0) > 0 && <TimelinePages items={data.timeline ?? []} />}

      {showGenealogy && (
        <DeathAnniversaryPages
          persons={persons}
          genOffset={clan.generation_offset ?? 0}
        />
      )}

      {showGenealogy && texts?.phu_khao && <PhuKhaoPage text={texts.phu_khao} />}

      {showGenealogy && <NotesPages />}
      </WatermarkContext.Provider>
        </BorderContext.Provider>
    </Document>
  );
}

// ─── Ảnh mặc định cho thẻ Mộ phần / Di sản ─────────────────────────

/**
 * Khung ảnh cùng cỡ với ảnh thật (mediaImg) khi mục chưa có ảnh bìa, để các
 * thẻ trong cùng hàng luôn cao bằng nhau và lưới không bị lệch.
 */
function CoverPlaceholder({ kind }: { kind: "grave" | "heritage" }) {
  const stroke = COLORS.accent;
  return (
    <View
      style={{
        width: "100%",
        height: 82,
        borderRadius: 3,
        marginBottom: 5,
        backgroundColor: "#EFE4CB",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Svg width={44} height={44} viewBox="0 0 44 44">
        {kind === "grave" ? (
          <G fill="none" stroke={stroke} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
            {/* bia */}
            <Path d="M14 36 V18 a8 8 0 0 1 16 0 V36 Z" />
            {/* vạch chữ khắc trên bia */}
            <Path d="M22 16 V30 M18.5 20 V28 M25.5 20 V28" />
            {/* nền đất */}
            <Path d="M8 36 H36" />
          </G>
        ) : (
          <G fill="none" stroke={stroke} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
            {/* mái đình */}
            <Path d="M5 17 L22 7 L39 17 Z" />
            <Path d="M9 17 H35" />
            {/* cột */}
            <Path d="M13 17 V35 M22 17 V35 M31 17 V35" />
            {/* nền */}
            <Path d="M7 35 H37" />
          </G>
        )}
      </Svg>
    </View>
  );
}

// ─── Person card (3-up grid version) ──────────────────────────────

/** Đường chỉ vàng + bốn góc vàng nằm trong viền gỗ của thẻ. Đặt làm con đầu của thẻ. */
function CardFrameDeco() {
  const gold = COLORS.accent;
  const corner = (pos: object, borders: object) => (
    <View
      style={{ position: "absolute", width: 9, height: 9, borderColor: gold, ...pos, ...borders }}
    />
  );
  return (
    <>
      <View
        style={{
          position: "absolute",
          top: 1.5,
          left: 1.5,
          right: 1.5,
          bottom: 1.5,
          borderWidth: 0.7,
          borderColor: gold,
          borderRadius: 2,
        }}
      />
      {corner({ top: 4, left: 4 }, { borderTopWidth: 1.4, borderLeftWidth: 1.4 })}
      {corner({ top: 4, right: 4 }, { borderTopWidth: 1.4, borderRightWidth: 1.4 })}
      {corner({ bottom: 4, left: 4 }, { borderBottomWidth: 1.4, borderLeftWidth: 1.4 })}
      {corner({ bottom: 4, right: 4 }, { borderBottomWidth: 1.4, borderRightWidth: 1.4 })}
    </>
  );
}

interface CardModel {
  name: string;
  isRoot: boolean;
  role?: string;
  meta: string;
  photoUri?: string;
  gender: "M" | "F";
  fields: CardField[];
}

/** `items` có thì giá trị là danh sách tên (Vợ, Con…) — có thể rút gọn "… và N người khác". */
interface CardField {
  label: string;
  value: string;
  items?: string[];
}

const DEATH_CIRCUMSTANCE_TEXT: Record<string, string> = {
  hy_sinh: "Hy sinh trong chiến đấu",
  chet_tran: "Chết trận",
  mat_tich: "Mất tích",
};

function personCardModel(
  p: PersonDetail,
  orderInSiblings: Map<string, number>,
  childrenByParent: Map<string, string[]>,
  spousesByPerson: Map<string, string[]>,
  fatherOf: Map<string, string>,
  motherOf: Map<string, string>,
  personById: Map<string, PersonDetail>,
  branchById: Map<string, string>,
  genOffset: number,
  photoByPersonId?: Map<string, string>,
  showDeathDetails = false,
  showLivingFullDob = false,
): CardModel {
  const yearOnly = p.is_living && !showLivingFullDob;
  const birthSolar = yearOnly
    ? (p.birth_date?.slice(0, 4) ?? (p.birth_lunar_year ? String(p.birth_lunar_year) : ""))
    : formatPartialDate({ date: p.birth_date, precision: p.birth_date_precision ?? null });
  const deathSolar = formatPartialDate({
    date: p.death_date,
    precision: p.death_date_precision ?? null,
  });
  const birthLunar = formatLunarDate({
    year: p.birth_lunar_year ?? undefined,
    month: p.birth_lunar_month ?? undefined,
    day: p.birth_lunar_day ?? undefined,
  });
  const gioRow = formatLunarAnniversary({
    month: p.death_anniv_lunar_month ?? undefined,
    day: p.death_anniv_lunar_day ?? undefined,
  });
  const thoYears = computeLifespanYears(p.lifespan_years, p.birth_date, p.death_date);

  const spouses = (spousesByPerson.get(p.id) ?? [])
    .map((id) => personById.get(id))
    .filter((s): s is PersonDetail => !!s);
  const children = (childrenByParent.get(p.id) ?? [])
    .map((id) => personById.get(id))
    .filter((c): c is PersonDetail => !!c && c.generation !== null);
  const father = fatherOf.has(p.id) ? (personById.get(fatherOf.get(p.id)!) ?? null) : null;
  const mother = motherOf.has(p.id) ? (personById.get(motherOf.get(p.id)!) ?? null) : null;

  const branchName = p.branch_id ? branchById.get(p.branch_id) : null;
  const order = orderInSiblings.get(p.id) ?? 0;
  const vaiVe = order === 0 ? "trưởng" : "thứ";

  const metaParts: string[] = [];
  if (p.generation !== null) metaParts.push(`Đời ${p.generation - genOffset}`);
  metaParts.push(`${p.gender === "M" ? "Nam" : "Nữ"} (${vaiVe})`);
  if (!p.is_living) metaParts.push("đã mất");
  if (branchName) metaParts.push(`chi ${branchName}`);

  const fields: CardField[] = [];
  const add = (label: string, value: string | null | undefined, items?: string[]) => {
    if (value) fields.push({ label, value, items });
  };
  add("Sinh", birthSolar || null);
  add("Sinh ÂL", yearOnly ? null : birthLunar || null);
  if (!p.is_living) {
    add("Mất", deathSolar || null);
    add("Giỗ", gioRow || null);
    if (showDeathDetails && thoYears != null) add(lifespanLabel(thoYears), `${thoYears} tuổi`);
  }
  add("Học vị", p.education?.trim());
  add("Nghề nghiệp", p.occupation?.trim());
  if (!p.is_living) add("Hoàn cảnh mất", DEATH_CIRCUMSTANCE_TEXT[p.death_circumstance ?? ""]);
  add("Cha", father?.full_name);
  add("Mẹ", mother?.full_name);
  add(
    p.gender === "M" ? "Vợ" : "Chồng",
    spouses.length > 0 ? spouses.map((x) => x.full_name).join(", ") : null,
    spouses.map((x) => x.full_name),
  );
  add(
    "Con",
    children.length > 0 ? children.map((c) => c.full_name).join(", ") : null,
    children.map((c) => c.full_name),
  );

  return {
    name: p.full_name,
    isRoot: p.is_root,
    role: roleLabel(p.role),
    meta: metaParts.join(" · "),
    photoUri: photoByPersonId?.get(p.id),
    gender: p.gender,
    fields,
  };
}

function renderCardModel(m: CardModel): React.ReactNode {
  return (
    <>
      <Image src={m.photoUri ?? avatarSrc(m.gender)} style={styles.avatarImg} />
      <Text style={[styles.personName, serifStyle()]}>{m.name}</Text>
      {(m.isRoot || m.role) && (
        <Text style={{ fontSize: 8, color: COLORS.accent, marginBottom: 2, textAlign: "center" }}>
          {[m.isRoot ? "Thuỷ tổ" : null, m.role].filter(Boolean).join(" · ")}
        </Text>
      )}
      <Text style={styles.personMeta}>{m.meta}</Text>
      <View style={styles.cardBody}>
        {m.fields.map((f) => (
          <FieldLine key={f.label} label={f.label} value={f.value} />
        ))}
      </View>
    </>
  );
}

/** Cắt chữ dài thành `max` ký tự có dấu …, cắt ở khoảng trắng cho khỏi đứt giữa từ. */
function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const sp = cut.lastIndexOf(" ");
  return `${(sp > max * 0.6 ? cut.slice(0, sp) : cut).trimEnd()}…`;
}

/** Thẻ danh bạ cao tối đa bấy nhiêu pt để một trang luôn xếp được 2 hàng × 3 thẻ = 6 thẻ. */
const MAX_CARD_H = 288;

/**
 * Rút gọn nội dung thẻ cho vừa MAX_CARD_H: danh sách dài (vợ, con…) cắt bớt
 * thành "A, B, C và N người khác", rồi nếu vẫn dài thì cắt tiểu sử.
 * Người nhiều vợ/con (vd vua) không còn làm cả trang thẻ cao theo.
 */
function fitCardModel(m: CardModel): CardModel {
  const keep = new Map<string, number>();
  for (const f of m.fields) if (f.items) keep.set(f.label, f.items.length);
  const build = (bioCut: number): CardModel => ({
    ...m,
    fields: m.fields.map((f) => {
      if (f.items) {
        const k = keep.get(f.label) ?? f.items.length;
        const hidden = f.items.length - k;
        return {
          ...f,
          value:
            f.items.slice(0, k).join(", ") + (hidden > 0 ? ` và ${hidden} người khác` : ""),
        };
      }
      if (f.label === "Tiểu sử" && f.value.length > bioCut) {
        return { ...f, value: `${f.value.slice(0, bioCut).trimEnd()}…` };
      }
      return f;
    }),
  });
  let bioCut = 10_000;
  let out = build(bioCut);
  for (let guard = 0; guard < 400 && estimateCardHeight(out) > MAX_CARD_H; guard++) {
    // Cắt bớt từ danh sách còn nhiều tên nhất.
    let target: string | null = null;
    let most = 1;
    for (const f of m.fields) {
      const k = keep.get(f.label);
      if (f.items && k !== undefined && k > most) {
        most = k;
        target = f.label;
      }
    }
    if (target) {
      keep.set(target, Math.max(1, (keep.get(target) ?? 1) - Math.max(1, Math.floor(most * 0.15))));
    } else if (bioCut > 60) {
      bioCut = Math.max(60, Math.min(bioCut, 400) - 40);
    } else {
      break;
    }
    out = build(bioCut);
  }
  return out;
}

/**
 * Ước lượng chiều cao thẻ (pt) từ nội dung, để MỌI thẻ trong một trang cao
 * bằng nhau (lấy thẻ cao nhất). Chữ 8,5pt trong thẻ rộng ~136pt ≈ 29 ký tự
 * mỗi dòng; dư vài pt cho an toàn để không bao giờ tràn khung.
 */
function estimateCardHeight(m: CardModel): number {
  const lines = (text: string, perLine: number) =>
    Math.max(1, Math.ceil(text.length / perLine));
  const nameLines = lines(m.name, 21);
  const rootLine = m.isRoot || m.role ? 11 : 0;
  const metaLines = lines(m.meta, 33);
  // Giá trị có xuống dòng (vd tiểu sử có dòng "Theo: …") tính từng dòng một.
  const fieldLines = m.fields.reduce(
    (n, f) =>
      n +
      `${f.label}: ${f.value}`
        .split("\n")
        .reduce((k, seg) => k + lines(seg, 27), 0),
    0,
  );
  const wrapSlack = m.fields.length * 1.2;
  return Math.ceil(
    2 * 8 /* padding */ + 2 * 3.5 /* khung gỗ */ + 44 + 6 /* ảnh */ +
      nameLines * 13 + 1 + rootLine + metaLines * 10.5 + 5 +
      fieldLines * 12.5 + wrapSlack + 4,
  );
}

/**
 * Chiều cao thẻ Mộ phần / Di sản ước lượng từ nội dung (ảnh 82 + các dòng chữ),
 * để mọi thẻ trong sổ cao bằng thẻ cao nhất. Mỗi phần tử: chữ, số ký tự mỗi
 * dòng, cao mỗi dòng, khoảng cách dưới.
 */
function estimateMediaHeight(
  parts: { text: string; perLine: number; lineH: number; gap: number }[],
): number {
  const body = parts.reduce(
    (n, p) =>
      n +
      p.text
        .split("\n")
        .reduce((k, seg) => k + Math.max(1, Math.ceil(seg.length / p.perLine)), 0) *
        p.lineH +
      p.gap,
    0,
  );
  return Math.ceil(16 /* padding */ + 2 /* viền */ + 82 + 5 /* ảnh */ + body + 4);
}

// ─── In-law card (matches bloodline card layout) ──────────────────

function inLawCardModel(
  p: PersonDetail,
  spousesByPerson: Map<string, string[]>,
  personById: Map<string, PersonDetail>,
  photoByPersonId?: Map<string, string>,
  parents: string[] = [],
  bioElsewhere = false,
): CardModel {
  const ls = lifespanText(p);
  const spouseList = (spousesByPerson.get(p.id) ?? [])
    .map((id) => personById.get(id))
    .filter((x): x is PersonDetail => !!x);

  const metaParts: string[] = [p.gender === "M" ? "Nam" : "Nữ"];
  if (ls) metaParts.push(ls);
  if (!p.is_living) metaParts.push("đã mất");

  const fields: CardField[] = [];
  const add = (label: string, value: string | null | undefined, items?: string[]) => {
    if (value) fields.push({ label, value, items });
  };
  add(
    "Vợ/chồng của",
    spouseList.length > 0 ? spouseList.map((x) => x.full_name).join(", ") : null,
    spouseList.map((x) => x.full_name),
  );
  add("Cha mẹ", parents.length > 0 ? parents.join(", ") : null, parents);
  add("Học vị", p.education?.trim());
  add("Nghề nghiệp", p.occupation?.trim());
  add("Nơi sinh", p.birth_place);
  add("Nơi an táng", p.burial_place);
  // Tiểu sử dài làm cả trang thẻ cao theo (mọi thẻ cùng chiều cao), nên cắt gọn.
  const bio = softWrapLongTokens(bioToPlainText(p.bio));
  if (bioElsewhere && bio) add("Tiểu sử", "xem mục Phả hệ");
  else add("Tiểu sử", bio.length > 200 ? `${bio.slice(0, 200).trimEnd()}…` : bio);

  return {
    name: p.full_name,
    isRoot: false,
    meta: metaParts.join(" · "),
    photoUri: photoByPersonId?.get(p.id),
    gender: p.gender,
    fields,
  };
}

// ─── Tree diagram (A4 landscape SVG) ───────────────────────────────

/** Tách tên thành các âm tiết (mỗi âm tiết một dòng khi vẽ dọc). */
function nameSyllables(name: string): string[] {
  const s = (name ?? "").trim().split(/\s+/).filter(Boolean);
  return s.length ? s : [(name ?? "").trim() || "?"];
}

/** Số lá tối đa mỗi trang phả đồ. Ô dọc hẹp + viewBox tự co nên chứa
 *  được nhiều hơn kiểu ô ngang cũ. */
const TREE_LEAF_BUDGET = 24;

function countLeaves(
  roots: PersonDetail[],
  childrenByParent: Map<string, string[]>,
  personById: Map<string, PersonDetail>,
  memberFilter?: Set<string>,
): number {
  let n = 0;
  const walk = (p: PersonDetail) => {
    const kids = (childrenByParent.get(p.id) ?? [])
      .map((id) => personById.get(id))
      .filter((c): c is PersonDetail => !!c && c.generation !== null)
      .filter((c) => !memberFilter || memberFilter.has(c.id));
    if (kids.length === 0) n++;
    else kids.forEach(walk);
  };
  roots.forEach(walk);
  return n || 1;
}

/**
 * Chia sơ đồ ra nhiều trang mà KHÔNG cắt đôi một nhánh:
 *   - Cả cây vừa 1 trang → 1 trang.
 *   - Không thì: 1 trang tổng quan (Thuỷ tổ + vài đời), rồi mỗi trang là
 *     một hoặc vài nhánh-con TRỌN VẸN (gói theo số lá); nhánh nào quá lớn
 *     thì đệ quy tách sâu hơn nhưng vẫn giữ mỗi nhánh nguyên vẹn.
 * Tiêu đề trang nhánh kèm "Đời N" của gốc nhánh.
 */
export function renderTreePages({
  roots,
  childrenByParent,
  personById,
  spousesByPerson,
  genOffset,
  budget: budgetOpt,
  singlePage = false,
  showLivingFullDob = false,
  showDeathDetails = false,
  photoByPersonId,
}: {
  roots: PersonDetail[];
  childrenByParent: Map<string, string[]>;
  personById: Map<string, PersonDetail>;
  spousesByPerson: Map<string, string[]>;
  genOffset: number;
  budget?: number;
  /** true → một trang khổ tự tính chứa toàn bộ cây, không tách theo đời. */
  singlePage?: boolean;
  showLivingFullDob?: boolean;
  /** Ghi thêm ngày giỗ + tuổi thọ ("Thọ …" / "Hưởng dương …") trên ô người đã mất. */
  showDeathDetails?: boolean;
  /** personId → ảnh (data URI) để vẽ avatar trên ô; thiếu thì dùng ảnh mặc định theo giới tính. */
  photoByPersonId?: Map<string, string>;
}): React.ReactNode {
  // Tách trang cho vừa A4 thì dễ in, nhưng muốn nhìn toàn cảnh dòng họ
  // phải ghép nhiều trang trong đầu. Kiểu một trang đổi lại: khổ giấy
  // lớn theo cây, đổi lấy cả sơ đồ liền một mạch.
  if (singlePage) {
    return (
      <TreeDiagramPage
        key="tree-single"
        fitPage
        roots={roots}
        childrenByParent={childrenByParent}
        personById={personById}
        spousesByPerson={spousesByPerson}
        showLivingFullDob={showLivingFullDob}
        showDeathDetails={showDeathDetails}
        photoByPersonId={photoByPersonId}
      />
    );
  }

  const budget =
    budgetOpt && budgetOpt >= 4 ? Math.floor(budgetOpt) : TREE_LEAF_BUDGET;
  const kidsOf = (id: string): PersonDetail[] =>
    (childrenByParent.get(id) ?? [])
      .map((cid) => personById.get(cid))
      .filter((c): c is PersonDetail => !!c && c.generation !== null);

  const descendantsOf = (id: string): Set<string> => {
    const set = new Set<string>([id]);
    const q = [id];
    while (q.length > 0) {
      const cur = q.shift()!;
      for (const k of kidsOf(cur)) {
        if (!set.has(k.id)) {
          set.add(k.id);
          q.push(k.id);
        }
      }
    }
    return set;
  };

  // Gom trang kèm ĐỜI của gốc trang để cuối cùng sắp theo đời (đời nhỏ
  // trước), giữ thứ tự phát sinh cho các trang cùng đời.
  const pages: { gen: number; seq: number; node: React.ReactNode }[] = [];
  let pageSeq = 0;
  const mkPage = (
    key: string,
    rootsArg: PersonDetail[],
    mf: Set<string> | undefined,
    title: string,
    subtitle?: string,
  ) =>
    pages.push({
      gen: rootsArg[0]?.generation ?? 0,
      seq: pageSeq++,
      node: (
        <TreeDiagramPage
          key={key}
          title={title}
          subtitle={subtitle}
          roots={rootsArg}
          childrenByParent={childrenByParent}
          personById={personById}
          spousesByPerson={spousesByPerson}
          memberFilter={mf}
          showLivingFullDob={showLivingFullDob}
          showDeathDetails={showDeathDetails}
          photoByPersonId={photoByPersonId}
        />
      ),
    });

  const genOf = (p: PersonDetail) => displayGenLabel(p.generation, genOffset);

  // ─── Chia trang theo CHIỀU SÂU ─────────────────────────────────────
  // Cây dòng dõi dài (ít nhánh nhưng nhiều đời) nếu để một trang sẽ bị co
  // rất nhỏ + thừa hai bên. Giới hạn số đời mỗi trang; đời sâu hơn tách
  // sang trang tiếp, gốc mỗi trang là người ở ranh giới (lặp lại làm mốc).
  const MAX_GEN_PER_PAGE = 6;

  const kidsIn = (id: string, mf?: Set<string>): PersonDetail[] =>
    kidsOf(id).filter((c) => !mf || mf.has(c.id));

  function subtreeDepth(rootsArg: PersonDetail[], mf?: Set<string>): number {
    let max = 1;
    const walk = (p: PersonDetail, d: number) => {
      if (d > max) max = d;
      for (const c of kidsIn(p.id, mf)) walk(c, d + 1);
    };
    for (const r of rootsArg) walk(r, 1);
    return max;
  }

  // Tập node trong <= maxGen đời từ rootsArg (theo mf); frontier = node ở
  // đời cuối cùng còn con sâu hơn (để mở trang tiếp).
  function depthSlice(
    rootsArg: PersonDetail[],
    mf: Set<string> | undefined,
    maxGen: number,
  ): { set: Set<string>; frontier: PersonDetail[] } {
    const set = new Set<string>();
    const frontier: PersonDetail[] = [];
    const walk = (p: PersonDetail, depth: number) => {
      set.add(p.id);
      const kids = kidsIn(p.id, mf);
      if (depth + 1 >= maxGen) {
        if (kids.length > 0) frontier.push(p);
        return;
      }
      for (const c of kids) walk(c, depth + 1);
    };
    for (const r of rootsArg) walk(r, 0);
    return { set, frontier };
  }

  const descIn = (id: string, mf?: Set<string>): Set<string> => {
    const s = new Set<string>();
    for (const d of descendantsOf(id)) if (!mf || mf.has(d)) s.add(d);
    return s;
  };

  // Emit theo kiểu SỔ: ưu tiên CHIỀU SÂU, mỗi nhánh vẽ TRỌN (kèm các trang
  // "(tiếp)") rồi mới sang nhánh kế → thứ tự đọc mạch lạc, KHÔNG xen kẽ,
  // không trùng tiêu đề. Mỗi trang tối đa MAX_GEN_PER_PAGE đời và ≤ budget lá.
  function emitTree(
    rootsArg: PersonDetail[],
    mf: Set<string> | undefined,
    title: string,
    subtitle: string | undefined,
    keyPrefix: string,
  ) {
    const deep = subtreeDepth(rootsArg, mf) > MAX_GEN_PER_PAGE;
    const wide = countLeaves(rootsArg, childrenByParent, personById, mf) > budget;
    if (!deep && !wide) {
      mkPage(keyPrefix, rootsArg, mf, title, subtitle);
      return;
    }

    const { set, frontier } = depthSlice(rootsArg, mf, MAX_GEN_PER_PAGE);
    const sliceWide =
      countLeaves(rootsArg, childrenByParent, personById, set) > budget;

    if (!sliceWide) {
      // Chỉ sâu → cắt theo chiều sâu; đời sau nối tiếp ở trang "(tiếp)".
      mkPage(
        keyPrefix,
        rootsArg,
        set,
        title,
        subtitle ? `${subtitle} · đời sau ở trang kế` : "Đời sau tiếp ở trang kế",
      );
      frontier.forEach((f, i) =>
        emitTree(
          [f],
          descIn(f.id, mf),
          `Phả hệ từ ${f.full_name} — ${genOf(f)} (tiếp)`,
          undefined,
          `${keyPrefix}d${i}`,
        ),
      );
      return;
    }

    // Một đời quá nhiều nhánh → trang tổng quan (gốc + các con), rồi mỗi
    // người con CÓ HẬU DUỆ vẽ trọn một mục riêng (đệ quy, vẫn ưu tiên sâu).
    // Con là "lá" đã nằm trên trang tổng quan nên không tách trang riêng.
    const kids = rootsArg.flatMap((r) => kidsIn(r.id, mf));
    const ovSet = new Set<string>([
      ...rootsArg.map((r) => r.id),
      ...kids.map((k) => k.id),
    ]);
    mkPage(
      `${keyPrefix}-ov`,
      rootsArg,
      ovSet,
      title,
      subtitle ?? "Tổng quan các nhánh",
    );
    kids
      .filter((c) => kidsIn(c.id, mf).length > 0)
      .forEach((c, i) =>
        emitTree(
          [c],
          descIn(c.id, mf),
          `Phả hệ từ ${c.full_name} — ${genOf(c)}`,
          undefined,
          `${keyPrefix}c${i}`,
        ),
      );
  }

  emitTree(roots, undefined, "Sơ đồ cây gia phả", undefined, "tree");
  // Sắp trang theo ĐỜI của gốc trang → đọc lần lượt Đời 1, 2, 3… thay vì
  // đi sâu hết một nhánh (đời 16) rồi nhảy về nhánh khác (đời 6).
  return pages
    .sort((a, b) => a.gen - b.gen || a.seq - b.seq)
    .map((p) => p.node);
}

/**
 * Một trang phả đồ. Ô DỌC: tên xếp mỗi âm tiết một dòng + dòng năm; vợ/
 * chồng (dâu/rể) vẽ cạnh (ô nhạt, viền đứt), con nối xuống từ giữa cặp.
 * viewBox tự co cho vừa trang.
 */
function TreeDiagramPage({
  title = "Sơ đồ cây gia phả",
  subtitle,
  roots,
  childrenByParent,
  personById,
  spousesByPerson,
  memberFilter,
  showLivingFullDob = false,
  showDeathDetails = false,
  fitPage = false,
  photoByPersonId,
}: {
  /** Khổ giấy tự tính theo sơ đồ (không co sơ đồ cho vừa A4). */
  fitPage?: boolean;
  title?: string;
  subtitle?: string;
  roots: PersonDetail[];
  childrenByParent: Map<string, string[]>;
  personById: Map<string, PersonDetail>;
  spousesByPerson: Map<string, string[]>;
  memberFilter?: Set<string>;
  showLivingFullDob?: boolean;
  showDeathDetails?: boolean;
  photoByPersonId?: Map<string, string>;
}): React.ReactNode {
  const PAGE_W_LS = 842;
  const PAGE_H_LS = 595;
  const SVG_W = PAGE_W_LS - 56 * 2; // 730
  // Chừa đủ chỗ cho tiêu đề + phụ đề (tối đa ~2 dòng) phía trên: cao trang
  // trong lòng ≈ 595-60-68=467, khối tiêu đề ~86 → SVG tối đa ~340 để cả
  // hai NẰM CÙNG MỘT TRANG (nếu cao hơn, react-pdf đẩy SVG sang trang mới
  // → trang tiêu đề bị trống). drawH ≤ SVG_H nên luôn an toàn.
  const SVG_H = 352;

  const kidsOf = (id: string): PersonDetail[] =>
    (childrenByParent.get(id) ?? [])
      .map((cid) => personById.get(cid))
      .filter((c): c is PersonDetail => !!c && c.generation !== null)
      .filter((c) => !memberFilter || memberFilter.has(c.id));

  // Cây huyết thống hiện TRÊN TRANG NÀY = các gốc có con + toàn bộ hậu duệ.
  const connectedRoots = roots.filter((r) => kidsOf(r.id).length > 0);
  const lineagePrimaries = new Set<string>();
  {
    const collect = (id: string) => {
      if (lineagePrimaries.has(id)) return;
      lineagePrimaries.add(id);
      for (const c of kidsOf(id)) collect(c.id);
    };
    for (const r of connectedRoots) collect(r.id);
  }

  // Ô vợ/chồng vẽ cạnh = bạn đời KHÔNG xuất hiện như một node dòng máu trên
  // trang này: dâu/rể cưới vào, HOẶC người trong họ nhưng nhánh cha mẹ ở
  // trang khác (vd lấy người cùng họ — bà A là vợ ông B
  // nhưng có cha mẹ ở nhánh khác). Tối đa 2 ô.
  const spousesToShow = (id: string): PersonDetail[] =>
    (spousesByPerson.get(id) ?? [])
      .map((sid) => personById.get(sid))
      .filter((s): s is PersonDetail => !!s && !lineagePrimaries.has(s.id))
      .slice(0, 2);
  // Ai đã được vẽ như ô vợ/chồng → không cho rơi vào lưới "người rời rạc".
  const shownAsSpouse = new Set<string>();

  // Kích thước ô ĐỒNG NHẤT theo trang: rộng = âm tiết dài nhất, cao = số
  // âm tiết nhiều nhất (+ dòng năm) → mọi ô thẳng hàng.
  const rendered: PersonDetail[] = [];
  {
    const seen = new Set<string>();
    const walk = (id: string) => {
      if (seen.has(id)) return;
      seen.add(id);
      const p = personById.get(id);
      if (!p) return;
      rendered.push(p, ...spousesToShow(id));
      for (const c of kidsOf(id)) walk(c.id);
    };
    for (const r of roots) walk(r.id);
  }
  let maxSyl = 1;
  let maxSylLen = 1;
  for (const p of rendered) {
    const sy = nameSyllables(p.full_name);
    maxSyl = Math.max(maxSyl, sy.length);
    for (const s of sy) maxSylLen = Math.max(maxSylLen, s.length);
  }
  maxSyl = Math.min(maxSyl, 6); // tên quá dài: cắt bớt (… ) ở dòng cuối

  const NAME_FS = 7;
  const YEAR_FS = 5;
  // Giãn dòng giữa các âm tiết cho dễ đọc (thẻ cao thêm chút).
  const LINE_H = NAME_FS + 3.4;
  const PAD_T = 5;
  const PAD_B = 3;
  // Rộng tối thiểu đủ cho dòng năm "1900-1970" (9 ký tự cỡ YEAR_FS) — trước đây ô hẹp làm năm bị cắt thành "900-1970".
  const YEAR_MIN_W = Math.ceil(YEAR_FS * 0.6 * 9 + 4);
  // Chữ thêm như thẻ cây trong app: "Thuỷ tổ"/vai trò ở trên tên; giỗ + tuổi thọ dưới dòng năm.
  const CHIP_FS = 4.2;
  const CHIP_H = 6.4;
  const EXTRA_FS = 4.2;
  const EXTRA_H = 5.4;
  const chipsOf = (p: PersonDetail): string[] =>
    [p.is_root ? "Thuỷ tổ" : null, roleLabel(p.role)].filter(
      (label): label is string => !!label,
    );
  const extraOf = (p: PersonDetail): string => {
    if (!showDeathDetails || p.is_living) return "";
    const parts = [
      lifespanPhrase(p.lifespan_years, p.birth_date, p.death_date),
      p.death_anniv_lunar_month && p.death_anniv_lunar_day
        ? `Giỗ ${p.death_anniv_lunar_day}/${p.death_anniv_lunar_month} ÂL`
        : "",
    ];
    return parts.filter(Boolean).join(" · ");
  };
  const hasChips = rendered.some((p) => chipsOf(p).length > 0);
  const hasExtra = rendered.some((p) => extraOf(p) !== "");
  // Ô nới vừa đủ cho chữ thêm ("Vua khai quốc", "Giỗ 12/3 ÂL").
  const EXTRA_MIN_W = hasChips ? 34 : hasExtra ? 30 : 0;
  const CARD_W = Math.round(
    Math.min(
      36,
      Math.max(YEAR_MIN_W, EXTRA_MIN_W, maxSylLen * NAME_FS * 0.62 + 5),
    ),
  );
  const extraLinesOf = (p: PersonDetail): string[] => {
    const text = extraOf(p);
    return text
      ? wrapTallExtra(text, Math.floor((CARD_W - 4) / (EXTRA_FS * 0.56)))
      : [];
  };
  // Avatar tròn ở ĐẦU ô (như thẻ trên cây trong app): ảnh thật nếu có, không thì ảnh mặc định theo giới tính.
  const AVATAR = Math.max(10, Math.min(22, CARD_W - 6));
  const AV_BLOCK = AVATAR + 3; // chỗ avatar chiếm trong ô (kể cả khe trước tên)
  // Cao ô = người cần nhiều chỗ nhất (chip + tên tính CHUNG theo từng người, không cộng dồn cái dài nhất của mỗi thứ).
  const headH = Math.max(
    maxSyl * LINE_H,
    ...rendered.map(
      (p) =>
        chipsOf(p).length * CHIP_H +
        Math.min(nameSyllables(p.full_name).length, maxSyl) * LINE_H,
    ),
  );
  const EXTRA_BLOCK =
    Math.max(0, ...rendered.map((p) => extraLinesOf(p).length)) * EXTRA_H;
  const CARD_H = Math.round(
    PAD_T + AV_BLOCK + headH + YEAR_FS + 2 + EXTRA_BLOCK + PAD_B,
  );
  const MARRIAGE_GAP = 6;
  const SIBLING_GAP = 12;
  const ROW_GAP = 26;
  const ROW_PITCH = CARD_H + ROW_GAP;

  type Card = {
    person: PersonDetail;
    cx: number;
    y: number;
    kind: "primary" | "spouse";
    coupleCenterX: number;
    /** Có vợ/chồng vẽ cạnh → con thả từ NÉT HÔN NHÂN (giữa cặp), không
     *  phải từ đáy ô đơn. */
    hasSpouse: boolean;
  };
  const cards: Card[] = [];
  const childLinks: { parent: Card; child: Card }[] = [];
  const marriageLinks: { a: Card; b: Card }[] = [];
  let cursor = 0;

  function place(person: PersonDetail, depth: number): Card {
    const spouses = spousesToShow(person.id);
    const groupCount = 1 + spouses.length;
    const groupWidth = groupCount * CARD_W + (groupCount - 1) * MARRIAGE_GAP;
    const kids = kidsOf(person.id);
    const startIdx = cards.length;
    const childCards: Card[] = [];
    let groupLeft: number;

    if (kids.length === 0) {
      groupLeft = cursor;
      cursor += groupWidth + SIBLING_GAP;
    } else {
      const childStart = cursor;
      for (const k of kids) childCards.push(place(k, depth + 1));
      const childrenWidth = cursor - SIBLING_GAP - childStart;
      // Căn cha giữa các CẶP con (dùng tâm cặp, không phải ô đơn) — nếu dùng
      // cx ô đơn, cha của 1 con-có-vợ/chồng bị đẩy lệch trái (âm → tràn mép).
      const childrenCenter =
        (childCards[0].coupleCenterX +
          childCards[childCards.length - 1].coupleCenterX) /
        2;
      if (groupWidth > childrenWidth) {
        // Cặp rộng hơn hàng con → dịch con sang phải cho cân giữa cặp.
        const shift = (groupWidth - childrenWidth) / 2;
        for (let i = startIdx; i < cards.length; i++) {
          cards[i].cx += shift;
          cards[i].coupleCenterX += shift;
        }
        groupLeft = childStart;
        cursor = childStart + groupWidth + SIBLING_GAP;
      } else {
        groupLeft = childrenCenter - groupWidth / 2;
      }
    }

    const y = depth * ROW_PITCH;
    const primary: Card = {
      person,
      cx: groupLeft + CARD_W / 2,
      y,
      kind: "primary",
      coupleCenterX: groupLeft + groupWidth / 2,
      hasSpouse: spouses.length > 0,
    };
    cards.push(primary);
    let sx = groupLeft + CARD_W + MARRIAGE_GAP;
    for (const s of spouses) {
      const sc: Card = {
        person: s,
        cx: sx + CARD_W / 2,
        y,
        kind: "spouse",
        coupleCenterX: sx + CARD_W / 2,
        hasSpouse: false,
      };
      cards.push(sc);
      marriageLinks.push({ a: primary, b: sc });
      shownAsSpouse.add(s.id);
      sx += CARD_W + MARRIAGE_GAP;
    }
    for (const cc of childCards) childLinks.push({ parent: primary, child: cc });
    return primary;
  }
  // Vẽ cây huyết thống trước (kèm ô vợ/chồng cạnh mỗi người).
  for (const r of connectedRoots) place(r, 0);

  // Người RỜI RẠC = gốc không con, KHÔNG thuộc cây trên trang, và CHƯA được
  // vẽ như ô vợ/chồng → gom vào LƯỚI nhiều hàng bên dưới (tránh kéo trang
  // rộng làm chữ bé). Bạn đời của người trong họ đã nằm cạnh họ rồi.
  const singleRoots = roots.filter(
    (r) =>
      kidsOf(r.id).length === 0 &&
      !lineagePrimaries.has(r.id) &&
      !shownAsSpouse.has(r.id),
  );

  if (singleRoots.length > 0) {
    const treeBottom = cards.reduce((m, c) => Math.max(m, c.y + CARD_H), 0);
    const gridTop = connectedRoots.length > 0 ? treeBottom + ROW_GAP * 1.4 : 0;
    const cols = Math.max(
      1,
      Math.ceil(Math.sqrt(singleRoots.length * (SVG_W / SVG_H))),
    );
    let gx = 0;
    let gy = gridTop;
    let col = 0;
    for (const s of singleRoots) {
      if (shownAsSpouse.has(s.id)) continue; // đã là ô vợ/chồng của single khác
      const spouses = spousesToShow(s.id);
      const gw = (1 + spouses.length) * CARD_W + spouses.length * MARRIAGE_GAP;
      const primary: Card = {
        person: s,
        cx: gx + CARD_W / 2,
        y: gy,
        kind: "primary",
        coupleCenterX: gx + gw / 2,
        hasSpouse: spouses.length > 0,
      };
      cards.push(primary);
      let sx = gx + CARD_W + MARRIAGE_GAP;
      for (const sp of spouses) {
        const sc: Card = {
          person: sp,
          cx: sx + CARD_W / 2,
          y: gy,
          kind: "spouse",
          coupleCenterX: sx + CARD_W / 2,
          hasSpouse: false,
        };
        cards.push(sc);
        marriageLinks.push({ a: primary, b: sc });
        shownAsSpouse.add(sp.id);
        sx += CARD_W + MARRIAGE_GAP;
      }
      gx += gw + SIBLING_GAP;
      col += 1;
      if (col >= cols) {
        col = 0;
        gx = 0;
        gy += CARD_H + ROW_GAP * 0.7;
      }
    }
  }

  // Chuẩn hoá: nếu có ô lệch sang trái mép (x âm), dịch cả sơ đồ về ≥ 0
  // để không bị cắt mất mép trái.
  const minX = cards.reduce((m, c) => Math.min(m, c.cx - CARD_W / 2), 0);
  if (minX < 0) {
    for (const c of cards) {
      c.cx -= minX;
      c.coupleCenterX -= minX;
    }
  }

  const contentW = Math.max(
    1,
    cards.reduce((m, c) => Math.max(m, c.cx + CARD_W / 2), 0),
  );
  const contentH = Math.max(
    1,
    cards.reduce((m, c) => Math.max(m, c.y + CARD_H), 0),
  );
  // Vẽ SVG đúng cỡ nội dung đã co (không letterbox) → thẻ to hết mức mà
  // vẫn nằm gọn trong khung trang, bớt khoảng trắng thừa.
  //
  // Khổ tự tính (fitPage): KHÔNG co sơ đồ cho vừa trang mà nới trang cho
  // vừa sơ đồ, phóng 1,5× để tên lên cỡ chữ thân bài (7pt → 10,5pt). Chỉ
  // khi một cạnh chạm trần 14.400pt của PDF mới phải co lại.
  const PDF_MAX_SIDE = 14400;
  const HEADER_H = 96; // tiêu đề + phụ đề, để SVG không bị đẩy sang trang sau
  const fit = fitPage
    ? Math.min(
        1.5,
        (PDF_MAX_SIDE - SIDE_PAD * 2) / contentW,
        (PDF_MAX_SIDE - TOP_PAD - BOTTOM_PAD - HEADER_H) / contentH,
      )
    : Math.min(SVG_W / contentW, SVG_H / contentH);
  const drawW = Math.max(1, Math.round(contentW * fit));
  const drawH = Math.max(1, Math.round(contentH * fit));
  const pageW = fitPage ? Math.max(PAGE_W_LS, drawW + SIDE_PAD * 2) : PAGE_W_LS;
  const pageH = fitPage
    ? Math.max(PAGE_H_LS, drawH + TOP_PAD + BOTTOM_PAD + HEADER_H)
    : PAGE_H_LS;

  const yearOf = (p: PersonDetail): string => {
    if (showLivingFullDob && p.is_living) {
      const full = formatPartialDate({
        date: p.birth_date,
        precision: p.birth_date_precision ?? null,
      });
      if (full) return full;
    }
    return lifespanText(p);
  };

  return (
    <Page
      size={fitPage ? [pageW, pageH] : "A4"}
      // Khổ tự tính đã mang sẵn chiều ngang/dọc; thêm "landscape" là
      // react-pdf đảo hai cạnh lần nữa, ra trang dọc hẹp.
      orientation={fitPage ? undefined : "landscape"}
      style={styles.page}
    >
      <VineBorder width={pageW} height={pageH} />
<PageNumber pageHeight={fitPage ? pageH : 595} />
      <H1Rule id="sec-tree" serif={false}>{title}</H1Rule>
      <Text style={styles.intro}>
        {subtitle ??
          "Mỗi ô là một thành viên; ô nhạt viền đứt là dâu/rể kết hôn vào họ. Tên đọc từ trên xuống. Thuỷ tổ ở đầu, các đời xuôi xuống dưới."}
      </Text>
      <View style={{ alignItems: "center" }}>
      {/* react-pdf không có <Image> trong <Svg>: avatar vẽ bằng <Image> đặt chồng đúng toạ độ ô (nhân hệ số co `fit`). */}
      <View style={{ width: drawW, height: drawH, position: "relative" }}>
      <Svg
        width={drawW}
        height={drawH}
        viewBox={`0 0 ${contentW} ${contentH}`}
        preserveAspectRatio="xMidYMin meet"
      >
        {/* Nối cha/mẹ → con. Có vợ/chồng: thả từ NÉT HÔN NHÂN (giữa cặp,
            ngay giữa chiều cao ô); độc thân: thả từ đáy ô. */}
        {childLinks.map((e, i) => {
          const px = e.parent.coupleCenterX;
          const py = e.parent.hasSpouse
            ? e.parent.y + CARD_H / 2
            : e.parent.y + CARD_H;
          const cx = e.child.cx;
          const cy = e.child.y;
          const midY = (e.parent.y + CARD_H + cy) / 2;
          return (
            <Path
              key={`c${i}`}
              d={`M ${px} ${py} V ${midY} H ${cx} V ${cy}`}
              stroke={COLORS.accent}
              strokeWidth={0.9}
              fill="none"
            />
          );
        })}
        {/* Đường hôn nhân: gạch ngang giữa hai ô */}
        {marriageLinks.map((m, i) => {
          const y = m.a.y + CARD_H / 2;
          return (
            <Path
              key={`m${i}`}
              d={`M ${m.a.cx + CARD_W / 2} ${y} H ${m.b.cx - CARD_W / 2}`}
              stroke={COLORS.primary}
              strokeWidth={0.9}
              fill="none"
            />
          );
        })}
        {/* Ô thành viên (dọc) */}
        {cards.map((c, i) => {
          const p = c.person;
          const x = c.cx - CARD_W / 2;
          // Kiểu ô theo VỊ TRÍ: ô đứng ở chỗ vợ/chồng (kind="spouse") tô nhạt
          // + viền đứt = "kết hôn vào nhánh này" — kể cả khi người đó là con
          // gái trong họ lấy người cùng họ (vd bà A bên nhánh chồng).
          // Ở trang nhánh cha mẹ của họ, họ là node chính → tô đặc bình thường.
          const isSpouse = c.kind === "spouse";
          const fill = isSpouse
            ? "#F4EBD6"
            : p.gender === "M"
              ? "#EFE0B8"
              : p.gender === "F"
                ? "#EFCDBE"
                : "#EDE5D3";
          const sylls = nameSyllables(p.full_name);
          // Tên dài hơn số dòng cho phép: giữ MỖI DÒNG MỘT âm tiết (khỏi
          // tràn ngang), dòng cuối thêm "…" báo còn nữa (tên đầy đủ ở Danh bạ).
          const lines =
            sylls.length > maxSyl
              ? [...sylls.slice(0, maxSyl - 1), sylls[maxSyl - 1] + "…"]
              : sylls;
          const yr = yearOf(p);
          const chips = chipsOf(p);
          const extras = extraLinesOf(p);
          const nameY = c.y + PAD_T + AV_BLOCK + chips.length * CHIP_H;
          return (
            <G key={`${p.id}-${i}`}>
              <Rect
                x={x}
                y={c.y}
                width={CARD_W}
                height={CARD_H}
                rx={2.5}
                ry={2.5}
                fill={fill}
                stroke={COLORS.accent}
                strokeWidth={0.9}
                strokeDasharray={isSpouse ? "1.5 1.5" : undefined}
              />
              <Rect
                x={x + 1.6}
                y={c.y + 1.6}
                width={CARD_W - 3.2}
                height={CARD_H - 3.2}
                rx={1.4}
                ry={1.4}
                fill="none"
                stroke={COLORS.accent}
                strokeWidth={0.3}
                opacity={0.6}
              />
              {chips.map((chip, ci) => (
                <Text
                  key={`chip${ci}`}
                  x={c.cx}
                  y={c.y + PAD_T + AV_BLOCK + (ci + 1) * CHIP_H - 1.6}
                  style={{
                    fontFamily: pdfSerifFamily(),
                    fontSize: CHIP_FS,
                    fontWeight: 600,
                    fill: COLORS.primary,
                    textAnchor: "middle",
                  }}
                >
                  {chip}
                </Text>
              ))}
              {lines.map((ln, li) => (
                <Text
                  key={li}
                  x={c.cx}
                  y={nameY + (li + 1) * LINE_H - 1.8}
                  style={{
                    fontFamily: pdfSerifFamily(),
                    fontSize: NAME_FS,
                    fontWeight: isSpouse ? 400 : 600,
                    fill: COLORS.ink,
                    textAnchor: "middle",
                  }}
                >
                  {ln}
                </Text>
              ))}
              {yr ? (
                <Text
                  x={c.cx}
                  y={c.y + CARD_H - PAD_B - EXTRA_BLOCK - 1}
                  style={{
                    fontFamily: pdfSerifFamily(),
                    fontSize: YEAR_FS,
                    fill: COLORS.muted,
                    textAnchor: "middle",
                  }}
                >
                  {yr}
                </Text>
              ) : null}
              {extras.map((line, ei) => (
                <Text
                  key={`extra${ei}`}
                  x={c.cx}
                  y={c.y + CARD_H - PAD_B - EXTRA_BLOCK + (ei + 1) * EXTRA_H - 1}
                  style={{
                    fontFamily: pdfSerifFamily(),
                    fontSize: EXTRA_FS,
                    fill: COLORS.muted,
                    textAnchor: "middle",
                  }}
                >
                  {line}
                </Text>
              ))}
            </G>
          );
        })}
      </Svg>
      {cards.map((c, i) => (
        <Image
          key={`av-${c.person.id}-${i}`}
          src={photoByPersonId?.get(c.person.id) ?? avatarSrc(c.person.gender)}
          style={{
            position: "absolute",
            left: (c.cx - AVATAR / 2) * fit,
            top: (c.y + PAD_T) * fit,
            width: AVATAR * fit,
            height: AVATAR * fit,
            borderRadius: (AVATAR * fit) / 2,
            objectFit: "cover",
          }}
        />
      ))}
      </View>
      </View>
    </Page>
  );
}

// ─── Shared sub-components & helpers ───────────────────────────────

function FieldLine({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <Text style={styles.field}>
      {label}: {value}
    </Text>
  );
}


function lifespanText(p: PersonDetail): string {
  const b = p.birth_date?.slice(0, 4);
  const d = p.death_date?.slice(0, 4);
  if (b && d) return `${b}-${d}`;
  if (b && p.is_living) return `sinh ${b}`;
  if (b && !p.is_living) return `${b}-`;
  if (d && !p.is_living) return `-${d}`;
  return "";
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function pushTo<K, V>(m: Map<K, V[]>, key: K, value: V) {
  const arr = m.get(key);
  if (arr) arr.push(value);
  else m.set(key, [value]);
}

function stripParenthetical(s: string): string {
  return s.replace(/\s*\([^)]*\)\s*$/, "").trim() || s;
}

/** Add "Họ " prefix unless the clan name already starts with "Họ". */
function withHoPrefix(s: string): string {
  return /^(dòng\s+h[ọo]|gia\s+tộc|h[ọo]|tộc)\s/i.test(s) ? s : `Họ ${s}`;
}

function looksLikeDebug(s: string): boolean {
  return /\b(demo|test|fixture|seed|sample)\b/i.test(s);
}

function birthOrder(a: PersonDetail, b: PersonDetail): number {
  // Ưu tiên "con thứ mấy" (birth_order) như cây & hồ sơ; rồi tới ngày
  // sinh; cuối cùng theo tên. Khớp familyChartAdapter để sổ và cây có
  // cùng thứ tự anh chị em.
  const oa = a.birth_order ?? null;
  const ob = b.birth_order ?? null;
  if (oa !== null && ob !== null && oa !== ob) return oa - ob;
  if (oa !== null && ob === null) return -1;
  if (oa === null && ob !== null) return 1;
  const ay = a.birth_date ?? "";
  const by = b.birth_date ?? "";
  if (ay && by) return ay.localeCompare(by);
  if (ay) return -1;
  if (by) return 1;
  return a.full_name.localeCompare(b.full_name, "vi");
}

function avatarSrc(g: "M" | "F"): string {
  return g === "M" ? pdfAssets.avatarM : pdfAssets.avatarF;
}

/**
 * Trang "Dòng thời gian" cùng diện mạo với dòng thời gian trên app / trang chia sẻ: một TRỤC THẲNG đỏ son chạy dọc giữa trang nối các con dấu
 * năm (đỏ son, viền ngà), nội dung xen kẽ hai bên trục với nhãn can chi vàng, tiêu đề
 * chữ có chân, vạch vàng nhỏ, chữ mô tả màu xám và thẻ bối cảnh. Mỗi hàng giữ nguyên trong một trang; trục liền mạch qua các trang.
 * Trục là một đường SVG thẳng kéo hết chiều cao hàng nên liền mạch qua các hàng và các trang.
 * Hai bên trục là hai cột `flexBasis: 0` KHÔNG padding (padding ở lớp trong) nên trục luôn nằm đúng giữa ở mọi hàng.
 * Không in ảnh minh hoạ của mốc (bản PDF chỉ có chữ).
 */
const TL_SEAL = 40;
const TL_AXIS_W = 56;
const TL_SIDE = { flexGrow: 1, flexShrink: 1, flexBasis: 0, justifyContent: "center" } as const;
const clipText = (v: string, n: number) => (v.length > n ? `${v.slice(0, n).trimEnd()}…` : v);

export function TimelinePages({ items }: { items: ClanBookTimelineItem[] }) {
  return (
    <Page size="A4" style={styles.page}>
      <VineBorder />
      <PageNumber />
      <H1Rule id="sec-thoigian">Dòng thời gian</H1Rule>
      <Text style={[styles.intro, { marginTop: 12 }]}>
        Câu chuyện dòng họ qua các thế hệ, theo từng năm từ xưa đến nay.
      </Text>
      {items.map((m, i) => {
        const left = i % 2 === 0; // nội dung nằm bên trái trục (chữ căn phải), như hàng lẻ trên web
        const align = left ? "right" : "left";
        const xt = TL_AXIS_W / 2;
        const block = (
          <View style={TL_SIDE}>
            <View style={{ paddingVertical: 12, paddingLeft: left ? 0 : 6, paddingRight: left ? 6 : 0, alignItems: left ? "flex-end" : "flex-start" }}>
              {m.era ? (
                <Text style={{ fontSize: 8, fontWeight: 700, color: COLORS.accent, textTransform: "uppercase", letterSpacing: 1.2, marginRight: left ? -1.2 : 0 }}>{m.era}</Text>
              ) : null}
              <Text style={[{ fontSize: 13, fontWeight: 700, color: COLORS.ink, textAlign: align, marginTop: 1 }, serifStyle()]}>{m.title}</Text>
              <View style={{ width: 28, height: 2, borderRadius: 1, backgroundColor: COLORS.accent, opacity: 0.6, marginVertical: 5 }} />
              {m.body ? <Text style={{ fontSize: 10, color: COLORS.muted, textAlign: "justify", lineHeight: 1.5 }}>{clipText(m.body, 700)}</Text> : null}
            </View>
          </View>
        );
        // Bối cảnh nằm ở BÊN ĐỐI DIỆN nội dung (so le như ảnh minh hoạ trên app): chữ nhỏ, không khung/nền, căn sát phía trục
        // (bên trái căn phải, bên phải căn trái).
        const hasCtx = !!m.contextTitle || m.contextBullets.length > 0;
        const ctxAlign = left ? "left" : "right"; // bối cảnh nằm bên đối diện nội dung nên căn ngược lại `align`
        const ctxBlock = (
          <View style={TL_SIDE}>
            {hasCtx ? (
              <View style={{ paddingVertical: 12, paddingLeft: left ? 6 : 0, paddingRight: left ? 0 : 6, alignItems: left ? "flex-start" : "flex-end" }}>
                {m.contextTitle ? (
                  <Text style={{ fontSize: 8.5, fontWeight: 700, color: COLORS.ink, textAlign: ctxAlign }}>{m.contextTitle}</Text>
                ) : null}
                {m.contextBullets.map((b, bi) => (
                  <Text key={bi} style={{ fontSize: 8, color: COLORS.muted, marginTop: 1, textAlign: ctxAlign }}>
                    {clipText(b, 160)}
                  </Text>
                ))}
              </View>
            ) : null}
          </View>
        );
        return (
          <View key={m.id} style={{ flexDirection: "row" }} wrap={false}>
            {left ? block : ctxBlock}
            <View style={{ width: TL_AXIS_W, justifyContent: "center" }}>
              <Svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: TL_AXIS_W }}
              >
                <Path d="M 50 0 L 50 100" stroke={COLORS.primary} strokeWidth={1.6} fill="none" />
              </Svg>
              <View
                style={{
                  marginLeft: xt - TL_SEAL / 2,
                  width: TL_SEAL,
                  height: TL_SEAL,
                  borderRadius: TL_SEAL / 2,
                  backgroundColor: COLORS.primary,
                  borderWidth: 3,
                  borderColor: COLORS.paper,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text style={[{ fontSize: 9.5, fontWeight: 700, color: "#FFFFFF" }, serifStyle()]}>{m.year}</Text>
              </View>
            </View>
            {left ? ctxBlock : block}
          </View>
        );
      })}
    </Page>
  );
}

/* ─── Trang "Số liệu dòng họ" và "Bản đồ dòng họ" ─────────────────────────────────────────────────────────
 * Cùng nội dung với khối "Số liệu dòng họ" / "Bản đồ dòng họ" ở Tổng quan và trang chia sẻ, vẽ lại bằng phần tử của PDF. */
const pct = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 100) : 0);

function StatKpi({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flex: 1, alignItems: "center", paddingVertical: 10, borderWidth: 0.8, borderColor: COLORS.divider, borderRadius: 6, backgroundColor: "#FBF6EA" }}>
      <Text style={[{ fontSize: 20, fontWeight: 700, color: COLORS.primary, lineHeight: 1.3 }, serifStyle()]}>{value}</Text>
      <Text style={{ fontSize: 8.5, color: COLORS.muted, marginTop: 3, textAlign: "center" }}>{label}</Text>
    </View>
  );
}

/** Thanh chia hai phần (nam/nữ, còn sống/đã mất) kèm số và phần trăm. */
function StatSplit({ title, a, b }: { title: string; a: { label: string; value: number; color: string }; b: { label: string; value: number; color: string } }) {
  const total = a.value + b.value;
  const pa = pct(a.value, total);
  return (
    <View style={{ marginTop: 14 }} wrap={false}>
      <Text style={{ fontSize: 10, fontWeight: 700, color: COLORS.ink, marginBottom: 4 }}>{title}</Text>
      <View style={{ flexDirection: "row", height: 10, borderRadius: 5, overflow: "hidden", backgroundColor: COLORS.divider }}>
        <View style={{ width: `${total > 0 ? (a.value / total) * 100 : 0}%`, backgroundColor: a.color }} />
        <View style={{ width: `${total > 0 ? (b.value / total) * 100 : 0}%`, backgroundColor: b.color }} />
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 3 }}>
        <Text style={{ fontSize: 9, color: COLORS.muted }}>{`${a.label}: ${a.value} (${pa}%)`}</Text>
        <Text style={{ fontSize: 9, color: COLORS.muted }}>{`${b.label}: ${b.value} (${total > 0 ? 100 - pa : 0}%)`}</Text>
      </View>
    </View>
  );
}

/** Người dùng cho số liệu: các trường gia phả học là tuỳ chọn (không có thì chỉ in phần cơ bản). */
export interface StatsPerson {
  id?: string;
  full_name?: string;
  gender: "M" | "F";
  is_living: boolean;
  generation: number | null;
  birth_date?: string | null;
  death_date?: string | null;
  birth_lunar_year?: number | null;
  death_lunar_year?: number | null;
  lifespan_years?: number | null;
  birth_order?: number | null;
  birth_family_id?: string | null;
  death_anniv_lunar_month?: number | null;
  education?: string | null;
  occupation?: string | null;
  death_circumstance?: "hy_sinh" | "chet_tran" | "mat_tich" | null;
}

export function ClanStatsPage({
  persons,
  families,
  genOffset,
  breakdown,
}: {
  persons: StatsPerson[];
  families?: { id: string; husband_id: string | null; wife_id: string | null; union_type?: string | null }[];
  genOffset: number;
  breakdown?: string;
}) {
  const genealogy = families
    ? computeStats(
        persons.map((p, i) => ({
          id: p.id ?? `p${i}`,
          full_name: p.full_name ?? "",
          gender: p.gender,
          is_living: p.is_living,
          birth_year: pickYear(p.birth_date, p.birth_lunar_year),
          death_year: pickYear(p.death_date, p.death_lunar_year),
          lifespan_years: p.lifespan_years,
          birth_order: p.birth_order,
          birth_family_id: p.birth_family_id,
          death_circumstance: p.death_circumstance,
          education: p.education,
          occupation: p.occupation,
          has_anniversary: p.death_anniv_lunar_month != null,
        })),
        families,
      )
    : null;
  const total = persons.length;
  const males = persons.filter((p) => p.gender === "M").length;
  const living = persons.filter((p) => p.is_living).length;
  const byGenMap = new Map<number, number>();
  for (const p of persons) {
    if (p.generation == null) continue;
    const g = p.generation - genOffset;
    byGenMap.set(g, (byGenMap.get(g) ?? 0) + 1);
  }
  const byGen = [...byGenMap.entries()].sort((x, y) => x[0] - y[0]);
  const maxInGen = Math.max(1, ...byGen.map(([, n]) => n));
  const biggest = byGen.reduce<[number, number] | null>((best, cur) => (!best || cur[1] > best[1] ? cur : best), null);
  const maxGen = byGen.length ? byGen[byGen.length - 1][0] : null;
  return (
    <Page size="A4" style={styles.page}>
      <VineBorder />
      <PageNumber />
      <H1Rule id="sec-solieu">Số liệu dòng họ</H1Rule>
      <Text style={[styles.intro, { marginTop: 12 }]}>Tổng hợp từ toàn bộ người đã nhập trong gia phả. {breakdown}</Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <StatKpi value={String(total)} label="Thành viên" />
        <StatKpi value={maxGen != null ? String(maxGen) : "—"} label="Số đời" />
        <StatKpi value={biggest ? `Đời ${biggest[0]}` : "—"} label={biggest ? `Đông nhất · ${biggest[1]} người` : "Đời đông nhất"} />
      </View>
      <StatSplit title="Nam – Nữ" a={{ label: "Nam", value: males, color: COLORS.primary }} b={{ label: "Nữ", value: total - males, color: COLORS.accent }} />
      <StatSplit title="Còn sống – Đã mất" a={{ label: "Còn sống", value: living, color: COLORS.primary }} b={{ label: "Đã mất", value: total - living, color: "#9A8F84" }} />
      {byGen.length > 1 ? (
        <View style={{ marginTop: 18 }}>
          <Text style={{ fontSize: 10, fontWeight: 700, color: COLORS.ink, marginBottom: 6 }}>Số người theo từng đời</Text>
          {byGen.map(([g, n]) => (
            <View key={g} style={{ flexDirection: "row", alignItems: "center", marginBottom: 4 }} wrap={false}>
              <Text style={{ width: 46, fontSize: 9, color: COLORS.muted }}>{`Đời ${g}`}</Text>
              <View style={{ flex: 1, height: 9, borderRadius: 4.5, backgroundColor: "#EFE6D3" }}>
                <View style={{ width: `${(n / maxInGen) * 100}%`, height: 9, borderRadius: 4.5, backgroundColor: COLORS.primary }} />
              </View>
              <Text style={{ width: 52, fontSize: 9, fontWeight: 700, color: COLORS.ink, textAlign: "right" }}>{`${n} người`}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {genealogy ? (
        <View style={{ marginTop: 18 }} wrap={false}>
          <Text style={{ fontSize: 10, fontWeight: 700, color: COLORS.ink, marginBottom: 6 }}>Chỉ số gia phả học</Text>
          {genealogyStatRows(genealogy).map(([label, value]) => (
            <View key={label} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 2.5, borderBottomWidth: 0.5, borderBottomColor: COLORS.divider }}>
              <Text style={{ fontSize: 9, color: COLORS.muted }}>{label}</Text>
              <Text style={{ fontSize: 9, fontWeight: 700, color: COLORS.ink }}>{value}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </Page>
  );
}

const MAP_W = 270;
const MAP_H = (MAP_W * 642.8) / 600;

export function ClanMapPage({ counts }: { counts: Record<string, number> }) {
  const max = Math.max(1, ...Object.values(counts));
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const top = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([code, n]) => ({ code, n, name: VN_MAP_PROVINCES.find((p) => p.code === code)?.name ?? code }));
  const topMax = top[0]?.n ?? 1;
  return (
    <Page size="A4" style={styles.page}>
      <VineBorder />
      <PageNumber />
      <H1Rule id="sec-bando">Bản đồ dòng họ</H1Rule>
      <Text style={[styles.intro, { marginTop: 12 }]}>
        Nơi ở hiện tại của con cháu theo tỉnh/thành; màu càng đậm càng nhiều người. Chỉ tính những người đã nhập “Nơi ở hiện tại” trong nước.
      </Text>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 18 }}>
        <Svg viewBox={VN_MAP_VIEWBOX} style={{ width: MAP_W, height: MAP_H }}>
          {VN_MAP_PROVINCES.map((p) => {
            const n = counts[p.code] ?? 0;
            // Căn bậc hai như bản đồ trên app để tỉnh ít người vẫn thấy được.
            const strength = n > 0 ? 0.3 + 0.7 * Math.sqrt(n / max) : 0;
            return (
              <Path
                key={p.code}
                d={p.d}
                fill={n > 0 ? COLORS.primary : "#E4DACA"}
                fillOpacity={n > 0 ? strength : 0.6}
                stroke="#BFB3A2"
                strokeWidth={0.6}
              />
            );
          })}
        </Svg>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 10, fontWeight: 700, color: COLORS.ink, marginBottom: 6 }}>{`Tỉnh/thành nhiều con cháu nhất (${total} người có nơi ở)`}</Text>
          {top.map((t, i) => (
            <View key={t.code} style={{ marginBottom: 7 }} wrap={false}>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Text style={{ fontSize: 9.5, color: COLORS.ink }}>{`${i + 1}. ${t.name}`}</Text>
                <Text style={{ fontSize: 9.5, fontWeight: 700, color: COLORS.primary }}>{`${t.n} người`}</Text>
              </View>
              <View style={{ height: 5, borderRadius: 2.5, backgroundColor: "#EFE6D3", marginTop: 2 }}>
                <View style={{ width: `${(t.n / topMax) * 100}%`, height: 5, borderRadius: 2.5, backgroundColor: COLORS.accent }} />
              </View>
            </View>
          ))}
        </View>
      </View>
    </Page>
  );
}

/** Tiêu đề trang + gạch chân vàng DÀI BẰNG CHỮ tiêu đề (khối co theo chữ, gạch phủ 100% khối đó). */
/** Một điều trong Phàm lệ: chấm tròn treo, chữ canh đều. */
function PhamLeItem({ children }: { children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: "row", marginBottom: 10 }} wrap={false}>
      <Text style={{ width: 14, fontSize: 12, fontWeight: 700, color: COLORS.primary }}>•</Text>
      <Text style={{ flex: 1, fontSize: 12, lineHeight: 1.65, textAlign: "justify" }}>{children}</Text>
    </View>
  );
}

function H1Rule({ id, serif = true, children }: { id: string; serif?: boolean; children: string }) {
  return (
    <View style={{ alignSelf: "flex-start" }}>
      <SectionTitle id={id} style={serif ? [styles.h1, serifStyle()] : [styles.h1]}>
        {children}
      </SectionTitle>
      <View style={styles.h1Underline} />
    </View>
  );
}

function chunk<T>(arr: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
}

/** Khoá "chi" của số thứ tự d'Aboville: hai đoạn đầu (ví dụ chi 1-2-3 thuộc chi 1-2); thuỷ tổ "1" tự là một nhóm. */
export function branchKeyOfStt(stt: string): string {
  return stt.split(".").slice(0, 2).join(".");
}

function compareStt(a: string, b: string): number {
  const aa = a.split(".").map(Number);
  const bb = b.split(".").map(Number);
  for (let i = 0; i < Math.min(aa.length, bb.length); i++) {
    if (aa[i] !== bb[i]) return aa[i] - bb[i];
  }
  return aa.length - bb.length;
}
