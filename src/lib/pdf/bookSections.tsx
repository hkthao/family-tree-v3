import { computeLifespanYears, lifespanLabel } from "@/lib/lifespan";
import { formatPartialDate } from "@/lib/partialDate";
import { Fragment } from "react";
import { Link, Page, StyleSheet, Text, View, Svg, Line, Circle, Path } from "@react-pdf/renderer";

import { bioToPlainText, softWrapLongTokens } from "@/lib/bio";
import type { ClanBookData, ClanBookTexts } from "@/lib/queries/clan-book";
import type { PersonDetail } from "@/lib/queries/persons";
import { formatLunarAnniversary, formatLunarDate } from "@/lib/lunarDate";

import { COLORS, VineBorder, styles as bookStyles } from "./ClanBookPdf";
import { PageNumber, SectionTitle } from "./bookPages";
import { joinPlaces } from "./bookData";
import { familyRankMap, groupFamilyRank } from "./childOrder";
import { serifStyle } from "./registerFont";

/**
 * Các phần theo bố cục "bộ gia phả hoàn chỉnh": lời nói đầu, phả ký,
 * phả hệ theo đời, ngoại phả (ngày giỗ, cưới gả), phụ khảo.
 *
 * Style tạo trễ vì file này và ClanBookPdf import lẫn nhau: COLORS chỉ có
 * giá trị sau khi ClanBookPdf chạy xong, nên không được đọc ở cấp module.
 */
let cached: ReturnType<typeof makeStyles> | null = null;
function S() {
  return (cached ??= makeStyles());
}
function makeStyles() {
  return StyleSheet.create({
    h1: {
      fontSize: 24,
      fontWeight: 700,
      lineHeight: 1.2,
      color: COLORS.primary,
      marginBottom: 2,
    },
    underline: {
      height: 1,
      backgroundColor: COLORS.primary,
      marginBottom: 12,
    },
    intro: { color: COLORS.muted, marginBottom: 12, fontSize: 11 },
    para: { fontSize: 12, lineHeight: 1.55, marginBottom: 7, textAlign: "justify", textIndent: 18 },
    sub: {
      fontSize: 14,
      fontWeight: 600,
      color: COLORS.primary,
      marginTop: 10,
      marginBottom: 4,
    },
    genHead: {
      fontSize: 17,
      fontWeight: 600,
      color: COLORS.primary,
      textAlign: "center",
      marginTop: 8,
      marginBottom: 6,
    },
    heading: {
      fontSize: 13.5,
      fontWeight: 700,
      color: COLORS.primary,
      marginTop: 10,
      marginBottom: 4,
    },
    groupHead: {
      fontSize: 12,
      fontWeight: 700,
      color: COLORS.ink,
      textAlign: "center",
      marginTop: 8,
      marginBottom: 5,
    },
    box: {
      flexDirection: "row",
      borderWidth: 0.8,
      borderColor: COLORS.primary,
      marginBottom: 2,
    },
    boxCell: { flex: 1, padding: 5 },
    boxCellRight: {
      flex: 1,
      padding: 5,
      borderLeftWidth: 0.8,
      borderLeftColor: COLORS.primary,
    },
    genBand: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      backgroundColor: COLORS.primary,
      paddingVertical: 6,
      paddingHorizontal: 10,
      marginTop: 14,
      marginBottom: 8,
      borderRadius: 5,
    },
    genBandText: { fontSize: 13, fontWeight: 700, color: "#FFFFFF", letterSpacing: 1 },
    genBandCount: { fontSize: 9.5, color: "#F3E3C0" },
    grpHead: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 6,
      marginTop: 4,
      paddingVertical: 4,
      paddingHorizontal: 8,
      backgroundColor: "#EFE3C6",
      borderRadius: 4,
    },
    grpLabel: { fontSize: 9.5, color: COLORS.muted, marginRight: 5 },
    grpNames: { fontSize: 11.5, fontWeight: 700, color: COLORS.primary, flex: 1 },
    // Mỗi người một nền kem nhạt bo nhẹ để tách khỏi người khác; vợ/chồng và
    // kỷ sự có nền đậm hơn một chút để phân biệt từng loại thông tin.
    entry: {
      flexDirection: "row",
      paddingVertical: 7,
      paddingHorizontal: 8,
      marginBottom: 6,
      backgroundColor: "#FFFDFA",
      borderWidth: 0.5,
      borderColor: COLORS.divider,
      borderRadius: 8,
    },
    entryNo: {
      width: 20,
      height: 20,
      borderRadius: 10,
      backgroundColor: COLORS.accent,
      alignItems: "center",
      justifyContent: "center",
      marginRight: 9,
      marginTop: 1,
    },
    entryNoText: { fontSize: 10, fontWeight: 700, color: "#FFFFFF" },
    entryBody: { flex: 1 },
    entryName: { fontSize: 12.5, fontWeight: 700, color: COLORS.ink },
    entryTag: { fontSize: 9, fontWeight: 400, color: COLORS.muted },
    entryFacts: { flexDirection: "row", flexWrap: "wrap", marginTop: 2 },
    fact: { fontSize: 10, color: COLORS.ink, marginRight: 12 },
    factLabel: { color: COLORS.muted },
    spouseLine: {
      marginTop: 4,
      flexDirection: "row",
      backgroundColor: "#F1E6E1",
      borderRadius: 4,
      paddingVertical: 3,
      paddingHorizontal: 6,
    },
    spouseTag: {
      fontSize: 9,
      fontWeight: 700,
      color: COLORS.primary,
      width: 34,
      marginTop: 1,
    },
    spouseBody: { flex: 1 },
    spouseName: { fontSize: 10.5, fontWeight: 700, color: COLORS.ink },
    kySuBox: {
      marginTop: 5,
      paddingVertical: 4,
      paddingHorizontal: 7,
      backgroundColor: "transparent",
      borderRadius: 4,
    },
    // Lề trái 37 = lề thẻ (8) + số thứ tự (20) + khoảng cách (9).
    longBio: {
      marginLeft: 37,
      marginRight: 8,
      marginBottom: 8,
      paddingTop: 6,
      paddingBottom: 1,
      paddingHorizontal: 7,
      backgroundColor: "transparent",
      borderRadius: 4,
    },
    longBioPara: { fontSize: 10, lineHeight: 1.45, color: COLORS.muted, marginBottom: 5, textAlign: "justify" },
    boxName: { fontSize: 11.5, fontWeight: 700, color: COLORS.ink },
    boxLine: { fontSize: 10, color: COLORS.ink },
    boxSep: { marginTop: 4, paddingTop: 3, borderTopWidth: 0.4, borderTopColor: COLORS.divider },
    kySu: { fontSize: 10, lineHeight: 1.45, color: COLORS.muted },
    row: {
      flexDirection: "row",
      paddingVertical: 3,
      borderBottomWidth: 0.4,
      borderBottomColor: COLORS.divider,
    },
    th: { fontSize: 10.5, fontWeight: 700, color: COLORS.primary },
    td: { fontSize: 11, color: COLORS.ink },
    tocGroup: { fontSize: 10.5, fontWeight: 600, color: COLORS.accent, marginTop: 6, marginBottom: 4, marginLeft: 10, letterSpacing: 0.8 },
    tocCard: { backgroundColor: "#FFFDFA", borderWidth: 0.5, borderColor: "#D6D0C5", borderRadius: 10 },
    tocRowLine: { borderTopWidth: 0.5, borderTopColor: "#E4DFD6" },
    tocRow: { flexDirection: "row", alignItems: "center", marginLeft: 54, paddingVertical: 3.5, paddingRight: 12, fontSize: 12.5 },
    tocPage: { fontSize: 12, fontWeight: 700 },
    tocNum: { position: "absolute", left: -44, width: 40, fontSize: 12, fontWeight: 700, color: COLORS.primary },
  });
}

const NUMBERED = /^((?:\d+|[IVXLC]+)[.)])\s+(\S.*)$/;

/**
 * Dòng đánh số "1. …", "2) …", "II. …" hoặc "PHẦN …" là chỉ mục: luôn in
 * đậm. Dòng ngắn thì đậm cả dòng (đề mục); dòng dài (cả đoạn văn mở đầu
 * bằng số) thì chỉ đậm phần số và tiêu đề đầu câu.
 */
export function parseNumbered(t: string): { prefix: string; rest: string; heading: boolean } | null {
  const m = NUMBERED.exec(t);
  if (m) return { prefix: m[1], rest: m[2], heading: t.length <= 120 };
  if (/^PHẦN\s+\S/.test(t)) return { prefix: "", rest: t, heading: true };
  return null;
}

/** Giữ cho test cũ/nơi khác còn dùng: dòng đó là đề mục đậm nguyên dòng. */
export function isHeadingLine(t: string): boolean {
  return parseNumbered(t)?.heading ?? false;
}

export type BookBlock =
  | { kind: "h"; level: 1 | 2; text: string }
  | { kind: "li"; text: string }
  | { kind: "quote"; text: string }
  | { kind: "p"; text: string };

/** Gỡ ký hiệu inline thừa (liên kết, ảnh, nghiêng, mã) — GIỮ **đậm** để tách thành đoạn chữ đậm. */
function cleanInline(t: string): string {
  return t
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/(^|[^*])\*(?!\*)([^*]+)\*(?!\*)/g, "$1$2")
    .replace(/__(.+?)__/g, "**$1**")
    .replace(/[`~]/g, "")
    .trim();
}

/** Chia nội dung Markdown của sổ thành khối: tiêu đề (# ##), gạch đầu dòng, trích dẫn, đoạn văn. */
export function parseBookBlocks(text: string): BookBlock[] {
  const out: BookBlock[] = [];
  for (const raw of text.split(/\n+/)) {
    const line = raw.trim();
    if (!line || /^(-{3,}|\*{3,}|_{3,})$/.test(line)) continue;
    let m: RegExpExecArray | null;
    if ((m = /^(#{1,6})\s+(.+)$/.exec(line))) {
      const t = cleanInline(m[2]).replace(/\*\*/g, "");
      if (t) out.push({ kind: "h", level: m[1].length === 1 ? 1 : 2, text: t });
    } else if ((m = /^[-*+•]\s+(.+)$/.exec(line))) {
      const t = cleanInline(m[1]);
      if (t) out.push({ kind: "li", text: t });
    } else if ((m = /^>\s?(.*)$/.exec(line))) {
      const t = cleanInline(m[1]);
      if (t) out.push({ kind: "quote", text: t });
    } else {
      const t = cleanInline(line);
      if (t) out.push({ kind: "p", text: t });
    }
  }
  return out;
}

/** Tách "a **b** c" thành các đoạn chữ, đoạn đậm bật bold. */
function InlineRuns({ text }: { text: string }) {
  // URL / chuỗi dài không dấu cách: cho phép ngắt dòng để không tràn khỏi trang.
  const parts = softWrapLongTokens(text).split(/\*\*(.+?)\*\*/g);
  return (
    <>
      {parts.map((p, i) =>
        i % 2 === 1 ? (
          <Text key={i} style={{ fontWeight: 700 }}>
            {p}
          </Text>
        ) : (
          p
        ),
      )}
    </>
  );
}

function TextPage({
  title,
  id,
  intro,
  text,
  children,
  ornament,
}: {
  title: string;
  /** Mốc để mục lục bấm nhảy tới. */
  id?: string;
  intro?: string;
  text?: string | null;
  children?: React.ReactNode;
  /** Hoa văn ngăn dưới tiêu đề (Lời nói đầu). */
  ornament?: boolean;
}) {
  const s = S();
  return (
    <Page size="A4" style={BOOK_PAGE()}>
      <VineBorder />
      <PageNumber />
      {/* Khối co theo chữ để gạch dưới dài đúng bằng tiêu đề. */}
      <View style={{ alignSelf: "flex-start" }}>
        {id ? <SectionTitle id={id} style={[s.h1, serifStyle()]}>{title}</SectionTitle> : <Text style={[s.h1, serifStyle()]}>{title}</Text>}
        <View style={s.underline} />
      </View>
      {intro ? <Text style={s.intro}>{intro}</Text> : null}
      {ornament ? <View style={{ alignItems: "center", marginBottom: 14 }}><Ornament /></View> : null}
      {text
        ? parseBookBlocks(text).map((b, i) => {
            if (b.kind === "h") {
              return (
                <Text key={i} style={[b.level === 1 ? s.sub : s.heading, serifStyle()]} minPresenceAhead={60}>
                  {b.text}
                </Text>
              );
            }
            if (b.kind === "li") {
              return (
                <Text key={i} style={[s.para, { paddingLeft: 14, textIndent: 0 }]}>
                  <Text style={{ color: COLORS.primary }}>{"•  "}</Text>
                  <InlineRuns text={b.text} />
                </Text>
              );
            }
            if (b.kind === "quote") {
              return (
                <Text
                  key={i}
                  style={[s.para, { paddingLeft: 10, textIndent: 0, borderLeftWidth: 2, borderLeftColor: COLORS.accent, color: COLORS.muted }]}
                >
                  <InlineRuns text={b.text} />
                </Text>
              );
            }
            const t = b.text.replace(/\*\*/g, "");
            const n = parseNumbered(t);
            if (n?.heading) {
              return (
                <Text key={i} style={[s.heading, serifStyle()]} minPresenceAhead={60}>
                  {t}
                </Text>
              );
            }
            if (n) {
              return (
                <Text key={i} style={s.para}>
                  <Text style={{ fontWeight: 700, color: COLORS.primary }}>{n.prefix} </Text>
                  {n.rest}
                </Text>
              );
            }
            return (
              <Text key={i} style={s.para}>
                <InlineRuns text={b.text} />
              </Text>
            );
          })
        : null}
      {children}
    </Page>
  );
}

// Cùng khung trang với các trang khác của sổ (đọc lúc render, không phải lúc nạp module).
function BOOK_PAGE() {
  return bookStyles.page;
}

// ─── Mục lục ───────────────────────────────────────────────────────

export interface TocEntry {
  title: string;
  /** Có mốc thì dòng mục lục bấm nhảy tới đúng trang. */
  id?: string;
}

export function TocPage({
  items,
  pages,
}: {
  items: TocEntry[];
  /** id mục → số trang (lượt dựng thứ hai). Chưa có thì để trống. */
  pages?: Record<string, number>;
}) {
  const s = S();
  return (
    <Page size="A4" style={BOOK_PAGE()}>
      <VineBorder />
      <PageNumber />
      {/* Khối co theo chữ để gạch dưới dài đúng bằng tiêu đề. */}
      <View style={{ alignSelf: "flex-start" }}>
        <Text style={[s.h1, serifStyle()]}>Mục lục</Text>
        <View style={s.underline} />
      </View>
      {tocGroups(items).map((g) => (
        <View key={g.label} wrap={false}>
          <Text style={s.tocGroup}>{g.label}</Text>
          <View style={s.tocCard}>
            {g.items.map(({ it, no }, i) => {
              const row = (
                <View style={[s.tocRow, i > 0 ? s.tocRowLine : {}]}>
                  <Text style={s.tocNum}>{toRoman(no)}</Text>
                  <Text style={{ flex: 1 }}>{it.title}</Text>
                  <Text style={s.tocPage}>{(it.id ? pages?.[it.id] : undefined) ?? ""}</Text>
                </View>
              );
              return it.id ? (
                <Link key={it.title} src={`#${it.id}`} style={{ textDecoration: "none", color: COLORS.ink }}>{row}</Link>
              ) : (
                <View key={it.title}>{row}</View>
              );
            })}
          </View>
        </View>
      ))}
    </Page>
  );
}

const TOC_GROUPS: { label: string; titles: string[] }[] = [
  { label: "MỞ ĐẦU", titles: ["Lời nói đầu", "Phàm lệ", "Giới thiệu dòng họ", "Phả ký"] },
  { label: "TỔNG QUAN", titles: ["Số liệu dòng họ", "Bản đồ dòng họ", "Sơ đồ cây gia phả"] },
  { label: "CON NGƯỜI VÀ QUAN HỆ", titles: ["Phả hệ", "Danh bạ chi tiết", "Dâu / rể kết hôn vào họ", "Quan hệ cưới gả", "Thân quyến bên dâu / rể", "Ngoại phả"] },
];
const TOC_LAST_GROUP = "TƯỞNG NIỆM VÀ PHỤ LỤC";

/** Chia mục lục thành các thẻ theo khối, giữ nguyên thứ tự và số La Mã của từng mục. */
function tocGroups(items: TocEntry[]) {
  const out: { label: string; items: { it: TocEntry; no: number }[] }[] = [];
  items.forEach((it, i) => {
    const label = TOC_GROUPS.find((g) => g.titles.includes(it.title))?.label ?? TOC_LAST_GROUP;
    if (out[out.length - 1]?.label !== label) out.push({ label, items: [] });
    out[out.length - 1].items.push({ it, no: i + 1 });
  });
  return out;
}

function toRoman(n: number): string {
  return toRoman2(n);
}

// ─── Giới thiệu dòng họ (thông tin biên soạn) ──────────────────────

const INTRO_ROWS: { key: keyof ClanBookTexts; label: string }[] = [
  { key: "origin_place", label: "Nguyên quán / tổ quán" },
  { key: "ancestral_hall", label: "Nhà thờ họ" },
  { key: "ancestor_anniversary", label: "Ngày giỗ tổ" },
  { key: "chief_name", label: "Trưởng họ / người chủ trì" },
  { key: "compilers", label: "Ban biên soạn" },
  { key: "compiled_year", label: "Năm biên soạn" },
  { key: "contact", label: "Liên hệ" },
];

export function hasClanIntro(t: ClanBookTexts | null | undefined): boolean {
    return !!t && INTRO_ROWS.some((r) => !!t[r.key]?.trim());
}

// ─── Bảng dùng chung ───────────────────────────────────────────────

export interface Col {
  label: string;
  width?: number;
  /** Cột co giãn lấp chỗ trống (mặc định nếu không có width). */
  align?: "left" | "center" | "right";
  bold?: boolean;
}

/**
 * Kiểu bảng chuẩn của sổ (lấy bảng "Theo đời" làm mẫu): khung bo nhẹ, hàng
 * tiêu đề tô nền, kẻ ngang giữa các hàng và kẻ dọc giữa các cột, hàng
 * "Tổng" ở cuối nếu có. Mặc định cả bảng không bị cắt giữa trang (`wrap={false}`).
 * `flow`: bảng dài chảy qua nhiều trang — chỉ ngắt GIỮA các hàng, hàng tiêu đề `fixed` lặp lại đầu mỗi trang (không hỗ trợ `total`).
 */
export function DataTable({
  cols,
  rows,
  total,
  flow = false,
}: {
  cols: Col[];
  rows: (string | number)[][];
  total?: (string | number)[];
  flow?: boolean;
}) {
  const s = S();
  const edge = "#D6D0C5";
  const cellStyle = (c: Col, ci: number) =>
    [
      c.width ? { width: c.width } : { flex: 1 },
      {
        paddingVertical: 5,
        paddingHorizontal: 10,
        textAlign: c.align ?? "left",
      },
      ci > 0 ? { borderLeftWidth: 0.6, borderLeftColor: edge } : {},
    ] as const;
  if (flow) {
    // Khung bảng bị cắt qua trang thì viền khung kéo dài tới đáy trang (dải trống có kẻ dọc) — nên khung KHÔNG vẽ viền;
    // mỗi hàng tự vẽ viền trái/phải/dưới, hàng tiêu đề (lặp đầu mỗi trang) vẽ đủ bốn cạnh.
    const side = { borderLeftWidth: 0.6, borderRightWidth: 0.6, borderColor: edge };
    return (
      <View style={{ marginBottom: 8 }}>
        <View
          fixed
          style={[
            { flexDirection: "row", borderWidth: 0.6, borderColor: edge, borderTopLeftRadius: 5, borderTopRightRadius: 5 },
          { backgroundColor: "#F1E6E1" },
          ]}
        >
          {cols.map((c, ci) => (
            <Text key={ci} style={[s.th, { fontSize: 10, color: COLORS.primary }, ...cellStyle(c, ci)]}>
              {c.label}
            </Text>
          ))}
        </View>
        {rows.map((r, ri) => (
          <View
            key={ri}
            wrap={false}
            style={[
              { flexDirection: "row", borderBottomWidth: 0.6, borderBottomColor: edge },
              side,
              ri === rows.length - 1 ? { borderBottomLeftRadius: 5, borderBottomRightRadius: 5 } : {},
            ]}
          >
            {cols.map((c, ci) => (
              <Text key={ci} style={[s.td, ...cellStyle(c, ci), c.bold ? { fontWeight: 700 } : {}]}>
                {r[ci] ?? ""}
              </Text>
            ))}
          </View>
        ))}
      </View>
    );
  }
  return (
    <View
      wrap={false}
      style={{ borderWidth: 0.5, borderColor: edge, borderRadius: 8, overflow: "hidden", marginBottom: 8, backgroundColor: "#FFFDFA" }}
    >
      <View style={{ flexDirection: "row", borderBottomWidth: 0.6, borderBottomColor: edge }}>
        {cols.map((c, ci) => (
          <Text key={ci} style={[s.th, { fontSize: 10, color: COLORS.primary }, ...cellStyle(c, ci), { backgroundColor: "#F1E6E1" }]}>
            {c.label}
          </Text>
        ))}
      </View>
      {rows.map((r, ri) => (
        <View
          key={ri}
          wrap={false}
          style={[
            { flexDirection: "row" },
            ri < rows.length - 1 || total ? { borderBottomWidth: 0.6, borderBottomColor: edge } : {},
          ]}
        >
          {cols.map((c, ci) => (
            <Text key={ci} style={[s.td, ...cellStyle(c, ci), c.bold ? { fontWeight: 700 } : {}]}>
              {r[ci] ?? ""}
            </Text>
          ))}
        </View>
      ))}
      {total ? (
        <View style={{ flexDirection: "row" }}>
          {cols.map((c, ci) => (
            <Text key={ci} style={[s.th, ...cellStyle(c, ci)]}>
              {total[ci] ?? ""}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Bảng dài chia thành các khối (mỗi khối một khung đủ tiêu đề) để khung không bị cắt giữa trang. */
export function ChunkedTable({
  cols,
  rows,
  chunk = 24,
  first = 20,
}: {
  cols: Col[];
  rows: (string | number)[][];
  chunk?: number;
  /** Số dòng của khối đầu: ít hơn để đứng chung trang với tiêu đề mục (khối không cắt được). */
  first?: number;
}) {
  const parts: (string | number)[][][] = [rows.slice(0, first)];
  for (let i = first; i < rows.length; i += chunk) parts.push(rows.slice(i, i + chunk));
  return (
    <>
      {parts.map((part, i) => (
        <DataTable key={i} cols={cols} rows={part} />
      ))}
    </>
  );
}

export function ClanIntroPage({
  clanName,
  texts,
}: {
  clanName: string;
  texts: ClanBookTexts;
}) {
  const s = S();
  const rows = INTRO_ROWS.filter((r) => !!texts[r.key]?.trim());
  return (
    <Page size="A4" style={BOOK_PAGE()}>
      <VineBorder />
      <PageNumber />
      <View style={{ alignSelf: "center" }}>
        <SectionTitle id="sec-intro" style={[s.h1, serifStyle()]}>Giới thiệu dòng họ</SectionTitle>
        <View style={s.underline} />
      </View>
      <View style={{ alignItems: "center", marginTop: 24 }}>
        <Text style={[serifStyle(), { fontSize: 30, lineHeight: 1.3, fontWeight: 600, color: COLORS.primary, textAlign: "center" }]}>{clanName}</Text>
        <Ornament />
      </View>
      <View style={{ alignItems: "center", gap: 18, marginTop: 24 }}>
        {rows.map((r) => (
          <View key={r.key} style={{ alignItems: "center", maxWidth: "100%" }} wrap={false}>
            <Text style={{ fontSize: 9.5, fontWeight: 600, letterSpacing: 1.2, color: COLORS.accent, textAlign: "center", marginBottom: 3 }}>{r.label.toLocaleUpperCase("vi")}</Text>
            <Text style={{ fontSize: 13, lineHeight: 1.4, color: COLORS.ink, textAlign: "center" }}>{texts[r.key]!.trim()}</Text>
          </View>
        ))}
      </View>
    </Page>
  );
}

// ─── Lời nói đầu ───────────────────────────────────────────────────

export function PrefacePage({ text, compilers, place }: { text: string; compilers?: string | null; place?: string | null }) {
  const now = new Date();
  const date = `ngày ${now.getDate()} tháng ${now.getMonth() + 1} năm ${now.getFullYear()}`;
  return (
    <TextPage title="Lời nói đầu" id="sec-preface" text={text} ornament>
      <View style={{ alignItems: "center", marginTop: 14 }} wrap={false}>
        <Ornament />
        <Text style={{ fontSize: 13, lineHeight: 1.9, fontWeight: 600, color: COLORS.primary, textAlign: "center", marginVertical: 8 }}>
          {"Uống nước nhớ nguồn\nĂn quả nhớ kẻ trồng cây"}
        </Text>
        <Ornament />
      </View>
      {compilers?.trim() ? (
        <View style={{ marginTop: 14, alignSelf: "flex-end", alignItems: "center", minWidth: 200 }} wrap={false}>
          <Text style={{ fontSize: 11.5, color: COLORS.muted }}>{place?.trim() ? `${place.trim()}, ${date}` : date.replace("ngày", "Ngày")}</Text>
          <Text style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1.4, marginTop: 4 }}>BAN BIÊN SOẠN</Text>
          <Text style={{ fontSize: 12, fontWeight: 700, marginTop: 46 }}>{compilers.trim()}</Text>
        </View>
      ) : null}
    </TextPage>
  );
}

/** Hoa văn ngăn: hai gạch mảnh hai bên một hình thoi. */
function Ornament() {
  return (
    <Svg width={130} height={8} viewBox="0 0 130 8">
      <Line x1={0} y1={4} x2={50} y2={4} stroke={COLORS.accent} strokeWidth={0.7} />
      <Circle cx={55} cy={4} r={1.3} fill={COLORS.primary} />
      <Path d="M 65 0 L 69 4 L 65 8 L 61 4 Z" fill={COLORS.accent} />
      <Circle cx={75} cy={4} r={1.3} fill={COLORS.primary} />
      <Line x1={80} y1={4} x2={130} y2={4} stroke={COLORS.accent} strokeWidth={0.7} />
    </Svg>
  );
}

// ─── Phả ký (văn bản + số liệu tự tính) ────────────────────────────

export interface PhaKyStats {
  bloodline: PersonDetail[];
  inLaws: PersonDetail[];
  branchName: (id: string | null) => string | null;
  genOffset: number;
  spousesByPerson: Map<string, string[]>;
  personById: Map<string, PersonDetail>;
}

/** Bảng số liệu: Đời/Chi — Nam — Nữ — Tổng, đơn vị người. */
function StatTable({
  title,
  firstHead,
  rows,
}: {
  title: string;
  firstHead: string;
  rows: { label: string; m: number; f: number }[];
}) {
  const s = S();
  return (
    <View wrap={false}>
      <Text style={[s.groupHead, { textAlign: "left" }]}>
        {title}{" "}
        <Text style={{ fontWeight: 400, color: COLORS.muted, fontSize: 10 }}>(đơn vị: người)</Text>
      </Text>
      <DataTable
        cols={[
          { label: firstHead },
          { label: "Nam", width: 64, align: "center" },
          { label: "Nữ", width: 64, align: "center" },
          { label: "Tổng", width: 64, align: "center", bold: true },
        ]}
        rows={rows.map((r) => [r.label, r.m, r.f, r.m + r.f])}
        total={[
          "Tổng",
          rows.reduce((a, r) => a + r.m, 0),
          rows.reduce((a, r) => a + r.f, 0),
          rows.reduce((a, r) => a + r.m + r.f, 0),
        ]}
      />
    </View>
  );
}

export function PhaKyPages({ text, stats }: { text: string | null; stats: PhaKyStats }) {
  const s = S();
  const { bloodline, genOffset } = stats;
  const male = bloodline.filter((p) => p.gender === "M").length;
  const female = bloodline.length - male;
  const living = bloodline.filter((p) => p.is_living).length;

  const byGen = new Map<number, { m: number; f: number }>();
  for (const p of bloodline) {
    if (p.generation === null) continue;
    const g = p.generation - genOffset;
    const c = byGen.get(g) ?? { m: 0, f: 0 };
    if (p.gender === "M") c.m++;
    else c.f++;
    byGen.set(g, c);
  }
  const gens = [...byGen.entries()].sort((a, b) => a[0] - b[0]);

  const byBranch = new Map<string, { m: number; f: number }>();
  for (const p of bloodline) {
    const name = stats.branchName(p.branch_id);
    if (!name) continue;
    const c = byBranch.get(name) ?? { m: 0, f: 0 };
    if (p.gender === "M") c.m++;
    else c.f++;
    byBranch.set(name, c);
  }

  // Họ của người cưới vào: chữ đầu của tên. Chỉ là ước tính vì tên ghi
  // tự do, nhưng đủ cho câu "đã kết thông gia với khoảng N họ khác".
  const otherHo = new Set(
    stats.inLaws.map((p) => p.full_name.trim().split(/\s+/)[0]?.toLowerCase()).filter(Boolean),
  );

  return (
    <TextPage
      title="Phả ký"
      id="sec-phaky"
      intro="Lịch sử tổng hợp của dòng họ."
      text={text}
    >
      <Text style={[s.sub, serifStyle()]}>Số liệu tổng hợp</Text>
      <Text style={s.para}>
        Hiện sổ ghi nhận {bloodline.length} người thuộc huyết thống ({male} nam,
        {" "}{female} nữ; {living} người còn sống), kéo dài {gens.length} đời
        {byBranch.size > 0 ? `, chia ${byBranch.size} chi` : ""}.
        {stats.inLaws.length > 0
          ? ` Có ${stats.inLaws.length} dâu/rể, kết thông gia với khoảng ${otherHo.size} họ khác.`
          : ""}
      </Text>
      {gens.length > 0 ? (
        <StatTable
          title="Theo đời"
          firstHead="Đời"
          rows={gens.map(([g, c]) => ({ label: String(g), m: c.m, f: c.f }))}
        />
      ) : null}
      {byBranch.size > 0 ? (
        <StatTable
          title="Theo chi"
          firstHead="Chi"
          rows={[...byBranch.entries()].map(([name, c]) => ({ label: name, m: c.m, f: c.f }))}
        />
      ) : null}
    </TextPage>
  );
}

// ─── Phả hệ theo đời ───────────────────────────────────────────────

export interface PhaHeInput {
  data: ClanBookData;
  bloodline: PersonDetail[];
  personById: Map<string, PersonDetail>;
  spousesByPerson: Map<string, string[]>;
  fatherOf: Map<string, string>;
  motherOf: Map<string, string>;
  sttById: Map<string, string>;
  genOffset: number;
  show: { livingFullDob: boolean; deathDetails: boolean };
}

function yearOf(p: PersonDetail, kind: "birth" | "death"): string | null {
  const solar = kind === "birth" ? p.birth_date : p.death_date;
  const lunar = kind === "birth" ? p.birth_lunar_year : p.death_lunar_year;
  return solar?.slice(0, 4) ?? (lunar ? String(lunar) : null);
}

const DEATH_CIRCUMSTANCE_TEXT: Record<string, string> = {
  hy_sinh: "Hy sinh trong chiến đấu",
  chet_tran: "Chết trận",
  mat_tich: "Mất tích",
};

/** Các dữ kiện của một người: sinh–mất, giỗ âm lịch, mộ, chi, học vị, nghề nghiệp (thẻ danh bạ không in các mục sau). */
function personFacts(
  p: PersonDetail,
  burial: (p: PersonDetail) => string | null,
  branch: string | undefined,
  show: { livingFullDob: boolean; deathDetails: boolean },
): { label: string; value: string }[] {
  const b = yearOf(p, "birth");
  const d = yearOf(p, "death");
  const out: { label: string; value: string }[] = [];
  if (b || d) {
    out.push({
      label: "Sinh – mất",
      value: `${b ?? "?"} – ${d ?? (p.is_living ? "nay" : "?")}`,
    });
  }
  // Người còn sống chỉ in ngày sinh đầy đủ khi dòng họ cho phép.
  if (!p.is_living || show.livingFullDob) {
    if (p.birth_date && p.birth_date_precision !== "year") {
      out.push({ label: "Ngày sinh", value: formatPartialDate({ date: p.birth_date, precision: p.birth_date_precision ?? null }) });
    }
    const lunar = formatLunarDate({
      year: p.birth_lunar_year ?? undefined,
      month: p.birth_lunar_month ?? undefined,
      day: p.birth_lunar_day ?? undefined,
      isLeap: !!(p as { birth_lunar_is_leap?: boolean | null }).birth_lunar_is_leap,
    });
    if (lunar && p.birth_lunar_month) out.push({ label: "Sinh ÂL", value: lunar });
  }
  if (p.birth_place?.trim()) out.push({ label: "Nơi sinh", value: p.birth_place.trim() });
  if (!p.is_living) {
    if (p.death_date && p.death_date_precision !== "year") {
      out.push({ label: "Ngày mất", value: formatPartialDate({ date: p.death_date, precision: p.death_date_precision ?? null }) });
    }
    const age = show.deathDetails ? computeLifespanYears(p.lifespan_years, p.birth_date, p.death_date) : null;
    if (age != null) out.push({ label: lifespanLabel(age), value: `${age} tuổi` });
    const gio = formatLunarAnniversary({
      month: p.death_anniv_lunar_month ?? undefined,
      day: p.death_anniv_lunar_day ?? undefined,
    });
    if (gio) out.push({ label: "Giỗ", value: gio });
    const mo = burial(p);
    if (mo) out.push({ label: "Mộ", value: mo });
    const how = DEATH_CIRCUMSTANCE_TEXT[p.death_circumstance ?? ""];
    if (how) out.push({ label: "Hoàn cảnh mất", value: how });
  }
  if (branch) out.push({ label: "Chi", value: branch });
  if (p.education?.trim()) out.push({ label: "Học vị", value: p.education.trim() });
  if (p.occupation?.trim()) out.push({ label: "Nghề nghiệp", value: p.occupation.trim() });
  return out;
}

function Facts({ items }: { items: { label: string; value: string }[] }) {
  const s = S();
  if (items.length === 0) return null;
  return (
    <View style={s.entryFacts}>
      {items.map((f) => (
        <Text key={f.label} style={s.fact}>
          <Text style={s.factLabel}>{f.label}: </Text>
          {f.value}
        </Text>
      ))}
    </View>
  );
}

/**
 * Phả hệ trình bày tổng hợp: mỗi ĐỜI một tiêu đề, trong đó từng nhóm
 * "CÁC CON ÔNG … VÀ BÀ …"; mỗi con một khung chia đôi (trái: người trong họ,
 * phải: vợ/chồng), kèm kỷ sự ngắn bên dưới.
 */
export function PhaHePages({ input }: { input: PhaHeInput }) {
  const s = S();
  const { bloodline, personById, spousesByPerson, fatherOf, motherOf, sttById, genOffset } = input;

  const familyRank = familyRankMap(input.data.families);
  const burialByName = new Map<string, string>();
  for (const rp of input.data.restingPlaces) {
    const where = joinPlaces([rp.name, rp.location_name], ", ");
    if (!where) continue;
    for (const n of rp.occupant_names) burialByName.set(n, where);
  }
  const burial = (p: PersonDetail) => p.burial_place || burialByName.get(p.full_name) || null;

  type Group = { key: string; father?: PersonDetail; mother?: PersonDetail; kids: PersonDetail[] };
  const groups = new Map<number, Map<string, Group>>();
  for (const p of bloodline) {
    if (p.generation === null) continue;
    const g = p.generation - genOffset;
    const fid = fatherOf.get(p.id);
    const mid = motherOf.get(p.id);
    const key = `${fid ?? ""}|${mid ?? ""}`;
    const gm = groups.get(g) ?? new Map<string, Group>();
    const grp = gm.get(key) ?? {
      key,
      father: fid ? personById.get(fid) : undefined,
      mother: mid ? personById.get(mid) : undefined,
      kids: [],
    };
    grp.kids.push(p);
    gm.set(key, grp);
    groups.set(g, gm);
  }

  const sttKey = (g: Group) => {
    const ref = g.father ?? g.mother ?? g.kids[0];
    return sttById.get(ref.id) ?? sttById.get(g.kids[0].id) ?? "999";
  };
  const cmp = (a: string, b: string) => {
    const aa = a.split(".").map(Number);
    const bb = b.split(".").map(Number);
    for (let i = 0; i < Math.min(aa.length, bb.length); i++) {
      if (aa[i] !== bb[i]) return aa[i] - bb[i];
    }
    return aa.length - bb.length;
  };

  // Con của từng người (theo cha, không có cha thì theo mẹ), đúng thứ tự trưởng – thứ.
  const childrenOf = new Map<string, PersonDetail[]>();
  for (const c of bloodline) {
    const parent = fatherOf.get(c.id) ?? motherOf.get(c.id);
    if (!parent) continue;
    const arr = childrenOf.get(parent) ?? [];
    arr.push(c);
    childrenOf.set(parent, arr);
  }
  for (const arr of childrenOf.values()) {
    arr.sort((a, b) => cmp(sttById.get(a.id) ?? "999", sttById.get(b.id) ?? "999"));
  }

  const genList = [...groups.keys()].sort((a, b) => a - b);
  return (
    <Page size="A4" style={BOOK_PAGE()}>
      <VineBorder />
      <PageNumber />
      {/* Khối co theo chữ để gạch dưới dài đúng bằng tiêu đề. */}
      <View style={{ alignSelf: "flex-start" }}>
        <SectionTitle id="sec-phahe" style={[s.h1, serifStyle()]}>Phả hệ</SectionTitle>
        <View style={s.underline} />
      </View>
      <Text style={s.intro}>
        Quan hệ cha mẹ – con – vợ/chồng theo từng đời: con của cùng một cặp đứng
        chung nhóm, xếp trưởng – thứ, kèm tiểu sử. Ngày giỗ tính theo âm lịch.
      </Text>
      {genList.map((g) => {
        // Cùng một cha thì các nhóm con có cùng số thứ tự → so tiếp theo thứ bậc bà vợ (vợ cả → vợ hai), như cây trong app.
        const gGroups = [...groups.get(g)!.values()].sort(
          (x, y) =>
            cmp(sttKey(x), sttKey(y)) ||
            groupFamilyRank(x.kids.map((k) => k.id), input.data.childToFamily, familyRank) -
              groupFamilyRank(y.kids.map((k) => k.id), input.data.childToFamily, familyRank),
        );
        const count = gGroups.reduce((n, grp) => n + grp.kids.length, 0);
        return (
          <Fragment key={g}>
            {gGroups.map((grp, gi) => {
              const names = [grp.father?.full_name, grp.mother?.full_name].filter(Boolean);
              const head =
                names.length === 0 ? "Thuỷ tổ" : names.join(" và ");
              return (
                <Fragment key={grp.key}>
                  {grp.kids.map((k, i) => {
                    const spouses = (spousesByPerson.get(k.id) ?? [])
                      .map((id) => personById.get(id))
                      .filter((x): x is PersonDetail => !!x);
                    const kids = (childrenOf.get(k.id) ?? []);
                    const spouseBios = spouses
                      .map((sp) => ({ sp, text: sp.bio ? softWrapLongTokens(bioToPlainText(sp.bio)).trim() : "" }))
                      .filter((x) => x.text);
                    const kySu = k.bio ? softWrapLongTokens(bioToPlainText(k.bio)).trim() : "";
                    // Tiểu sử dài tách khỏi thẻ thành khung riêng (cùng nền, cùng vạch trái, thẳng lề
                    // với nội dung thẻ) để thẻ không bị cắt đôi và chỉ khung chữ sang trang.
                    const longBio = kySu.length + spouseBios.reduce((n, x) => n + x.text.length, 0) > 700;
                    // Người quá nhiều vợ/con (cả khối cao hơn một trang) thì không được cấm
                    // ngắt trang — khối không vừa trang sẽ bị vẽ chồng lên nhau.
                    // Con xếp ba cột hẹp: tên dài chiếm hai, ba dòng.
                    const perCol = Math.ceil(kids.length / 3);
                    const tallestCol = Math.max(0, ...[0, 1, 2].map((col) =>
                      kids.slice(col * perCol, (col + 1) * perCol).reduce((n, c) => n + Math.ceil(c.full_name.length / 22), 0)));
                    const estHeight = 70 + tallestCol * 16 + spouses.length * 30;
                    const bigCard = estHeight > 440;
                    const splittable = bigCard || longBio;
                    const alias = [
                      k.courtesy_name && `Tự ${k.courtesy_name}`,
                      k.nickname && `Hiệu ${k.nickname}`,
                      k.posthumous_name && `Thuỵ ${k.posthumous_name}`,
                    ].filter(Boolean);
                    return (
                      // Dải đời + tiêu đề nhóm + người đầu tiên là MỘT khối không ngắt trang, để dải không bị bỏ lại cuối trang.
                      <View key={k.id} wrap={splittable}>
                       {/* Dải đời, tiêu đề nhóm và thẻ đi liền nhau; chỉ tiểu sử dài được sang trang. */}
                       <View wrap={bigCard}>
                        {i === 0 && gi === 0 ? (
                          <View style={s.genBand} wrap={false} minPresenceAhead={splittable ? 120 : 0}>
                            <Text style={[s.genBandText, serifStyle()]}>ĐỜI THỨ {toRoman2(g)}</Text>
                            <Text style={s.genBandCount}>{count} người</Text>
                          </View>
                        ) : null}
                        {i === 0 ? (
                          <View style={s.grpHead} wrap={false} minPresenceAhead={splittable ? 100 : 0}>
                            <Text style={s.grpLabel}>
                              {names.length === 0 ? "" : "Con của"}
                            </Text>
                            <Text style={s.grpNames}>{head}</Text>
                          </View>
                        ) : null}
                        <View style={[s.entry, longBio ? { marginBottom: 3 } : {}]}>
                          <View style={s.entryNo}>
                            <Text style={s.entryNoText}>{i + 1}</Text>
                          </View>
                          <View style={s.entryBody}>
                            <Text style={s.entryName}>
                              {k.full_name}
                              <Text style={s.entryTag}>
                                {"  "}
                                {k.is_root ? "Thuỷ tổ · " : ""}
                                {k.gender === "M" ? "Nam" : "Nữ"}
                              </Text>
                            </Text>
                            {alias.length > 0 ? (
                              <Text style={s.fact}>{alias.join(" · ")}</Text>
                            ) : null}
                            <Facts items={personFacts(k, burial, input.data.branches.find((b) => b.id === k.branch_id)?.name, input.show)} />
                            {kids.length > 0 ? (
                              kids.length <= 4 ? (
                                <Text style={[s.fact, { marginTop: 3 }]}>
                                  <Text style={s.factLabel}>Con: </Text>
                                  {kids.map((c, ci) => `${ci === 0 ? "trưởng" : `thứ ${ci + 1}`} ${c.full_name}`).join("; ")}
                                </Text>
                              ) : (
                                <View style={{ marginTop: 3 }}>
                                  <Text style={s.fact}><Text style={s.factLabel}>Con ({kids.length}):</Text></Text>
                                  <View style={{ flexDirection: "row", gap: 6, marginTop: 2 }}>
                                    {Array.from({ length: 3 }, (_, col) => {
                                      const perCol = Math.ceil(kids.length / 3);
                                      return (
                                        <View key={col} style={{ flex: 1 }}>
                                          {kids.slice(col * perCol, (col + 1) * perCol).map((child, ci) => (
                                            <Text key={child.id} style={[s.fact, { lineHeight: 1.35 }]}>
                                              {col * perCol + ci + 1}. {child.full_name}
                                            </Text>
                                          ))}
                                        </View>
                                      );
                                    })}
                                  </View>
                                </View>
                              )
                            ) : null}
                            {spouses.map((sp) => (
                              <View key={sp.id} style={s.spouseLine} wrap={false}>
                                <Text style={s.spouseTag}>{k.gender === "M" ? "Vợ" : "Chồng"}</Text>
                                <View style={s.spouseBody}>
                                  <Text style={s.spouseName}>{sp.full_name}</Text>
                                  <Facts items={personFacts(sp, burial, undefined, input.show)} />
                                </View>
                              </View>
                            ))}
                            {!longBio && kySu ? (
                              <View style={s.kySuBox}>
                                <Text style={s.kySu}>{kySu}</Text>
                              </View>
                            ) : null}
                            {!longBio && spouseBios.map(({ sp, text }) => (
                              <View key={sp.id} style={s.kySuBox}>
                                <Text style={s.kySu}>
                                  <Text style={{ fontWeight: 700 }}>{sp.full_name}: </Text>
                                  {text}
                                </Text>
                              </View>
                            ))}
                          </View>
                        </View>
                       </View>
                        {longBio ? (
                          <View style={s.longBio}>
                            {[{ name: "", text: kySu }, ...spouseBios.map(({ sp, text }) => ({ name: sp.full_name, text }))]
                              .flatMap(({ name, text }) =>
                                text
                                  .split(/\n+/)
                                  .filter((para) => para.trim())
                                  .map((para, pi) => ({ name: pi === 0 ? name : "", para })),
                              )
                              .map(({ name, para }, pi) => (
                                <Text key={pi} style={s.longBioPara} orphans={2} widows={2}>
                                  {name ? <Text style={{ fontWeight: 700 }}>{name}: </Text> : null}
                                  {para}
                                </Text>
                              ))}
                          </View>
                        ) : null}
                      </View>
                    );
                  })}
                </Fragment>
              );
            })}
          </Fragment>
        );
      })}
    </Page>
  );
}

function toRoman2(n: number): string {
  if (n <= 0) return String(n);
  const map: [number, string][] = [
    [1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"],
    [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"],
  ];
  let out = "";
  for (const [v, r] of map) while (n >= v) { out += r; n -= v; }
  return out;
}

// ─── Ngoại phả ─────────────────────────────────────────────────────

export function NgoaiPhaTextPage({ text }: { text: string }) {
  return <TextPage title="Ngoại phả" id="sec-ngoaipha" text={text} />;
}

/** Danh sách ngày giỗ theo âm lịch, xếp từ tháng 1 đến tháng 12. */
export function DeathAnniversaryPages({
  persons,
  genOffset,
}: {
  persons: PersonDetail[];
  genOffset: number;
}) {
  const s = S();
  const rows = persons
    .filter((p) => !p.is_living && p.death_anniv_lunar_month && p.death_anniv_lunar_day)
    .sort(
      (a, b) =>
        a.death_anniv_lunar_month! - b.death_anniv_lunar_month! ||
        a.death_anniv_lunar_day! - b.death_anniv_lunar_day! ||
        a.full_name.localeCompare(b.full_name, "vi"),
    );
  if (rows.length === 0) return null;
  return (
    <Page size="A4" style={BOOK_PAGE()}>
      <VineBorder />
      <PageNumber />
      {/* Khối co theo chữ để gạch dưới dài đúng bằng tiêu đề. */}
      <View style={{ alignSelf: "flex-start" }}>
        <SectionTitle id="sec-gio" style={[s.h1, serifStyle()]}>Danh sách ngày giỗ</SectionTitle>
        <View style={s.underline} />
      </View>
      <Text style={s.intro}>Ngày giỗ tính theo âm lịch.</Text>
      <ChunkedTable
        cols={[
          { label: "Ngày giỗ", width: 96 },
          { label: "Người mất" },
          { label: "Đời", width: 56, align: "center" },
        ]}
        rows={rows.map((p) => [
          `${p.death_anniv_lunar_day}/${p.death_anniv_lunar_month} ÂL`,
          p.full_name,
          p.generation === null ? "" : p.generation - genOffset,
        ])}
      />
    </Page>
  );
}

/** Biểu quan hệ cưới gả: con trai cưới (vợ họ nào), con gái gả (chồng họ nào). */
export function MarriageTablePages({
  bloodline,
  spousesByPerson,
  personById,
  genOffset,
}: {
  bloodline: PersonDetail[];
  spousesByPerson: Map<string, string[]>;
  personById: Map<string, PersonDetail>;
  genOffset: number;
}) {
  const s = S();
  const rows: { who: PersonDetail; spouse: PersonDetail }[] = [];
  for (const p of bloodline) {
    for (const id of spousesByPerson.get(p.id) ?? []) {
      const sp = personById.get(id);
      if (sp) rows.push({ who: p, spouse: sp });
    }
  }
  if (rows.length === 0) return null;
  rows.sort(
    (a, b) =>
      (a.who.generation ?? 0) - (b.who.generation ?? 0) ||
      a.who.full_name.localeCompare(b.who.full_name, "vi"),
  );
  return (
    <Page size="A4" style={BOOK_PAGE()}>
      <VineBorder />
      <PageNumber />
      {/* Khối co theo chữ để gạch dưới dài đúng bằng tiêu đề. */}
      <View style={{ alignSelf: "flex-start" }}>
        <SectionTitle id="sec-cuoiga" style={[s.h1, serifStyle()]}>Quan hệ cưới gả</SectionTitle>
        <View style={s.underline} />
      </View>
      <Text style={s.intro}>
        Con trai cưới vợ, con gái gả chồng; ghi theo đời của người trong họ.
      </Text>
      <ChunkedTable
        cols={[
          { label: "Đời", width: 44, align: "center" },
          { label: "Người trong họ" },
          { label: "Quan hệ", width: 66, align: "center" },
          { label: "Vợ / chồng" },
        ]}
        rows={rows.map((r) => [
          r.who.generation === null ? "" : r.who.generation - genOffset,
          r.who.full_name,
          r.who.gender === "M" ? "cưới" : "gả",
          r.spouse.full_name,
        ])}
      />
    </Page>
  );
}

// ─── Thân quyến bên dâu / rể ───────────────────────────────────────

export function KinTablePages({ rows }: { rows: string[][] }) {
  const s = S();
  return (
    <Page size="A4" style={BOOK_PAGE()}>
      <VineBorder />
      <PageNumber />
      {/* Khối co theo chữ để gạch dưới dài đúng bằng tiêu đề. */}
      <View style={{ alignSelf: "flex-start" }}>
        <SectionTitle id="sec-thanquyen" style={[s.h1, serifStyle()]}>Thân quyến bên dâu / rể</SectionTitle>
        <View style={s.underline} />
      </View>
      <Text style={s.intro}>Cha mẹ, anh chị em và con cháu của dâu/rể, không thuộc dòng con cháu của Thuỷ tổ.</Text>
      <ChunkedTable cols={[{ label: "Họ tên" }, { label: "Cha, mẹ" }, { label: "Vợ / chồng" }]} rows={rows} />
    </Page>
  );
}

// ─── Trang ghi chép ────────────────────────────────────────────────

/** Trang kẻ dòng ở cuối sách để gia đình ghi tay người mới, ngày giỗ, đính chính. */
export function NotesPages({ count = 3 }: { count?: number }) {
  const s = S();
  return (
    <>
      {Array.from({ length: count }, (_, page) => (
        <Page key={page} size="A4" style={BOOK_PAGE()}>
          <VineBorder />
          <PageNumber />
          {/* Khối co theo chữ để gạch dưới dài đúng bằng tiêu đề. */}
          <View style={{ alignSelf: "flex-start" }}>
            {page === 0 ? (
              <SectionTitle id="sec-ghichep" style={[s.h1, serifStyle()]}>Trang ghi chép bổ sung</SectionTitle>
            ) : (
              <Text style={[s.h1, serifStyle()]}>Ghi chép bổ sung</Text>
            )}
            <View style={s.underline} />
          </View>
          {page === 0 ? (
            <Text style={{ fontSize: 11, color: COLORS.muted, marginBottom: 4 }}>
              Dành để gia đình ghi tay người mới, ngày giỗ, đính chính.
            </Text>
          ) : null}
          {Array.from({ length: 22 }, (_, i) => (
            <View key={i} style={{ height: 27, borderBottomWidth: 0.5, borderBottomColor: COLORS.muted }} />
          ))}
        </Page>
      ))}
    </>
  );
}

// ─── Phụ khảo ──────────────────────────────────────────────────────

export function PhuKhaoPage({ text }: { text: string }) {
  return <TextPage title="Phụ khảo" id="sec-phukhao" text={text} />;
}

/** Có người đã mất ghi ngày giỗ âm lịch (để mục lục biết trang Danh sách ngày giỗ có hay không). */
export function hasAnniversaries(persons: PersonDetail[]): boolean {
  return persons.some((p) => !p.is_living && p.death_anniv_lunar_month && p.death_anniv_lunar_day);
}

/** Có ít nhất một cặp vợ chồng trong họ (trang Quan hệ cưới gả có hay không). */
export function hasMarriages(
  bloodline: PersonDetail[],
  spousesByPerson: Map<string, string[]>,
  personById: Map<string, PersonDetail>,
): boolean {
  return bloodline.some((p) => (spousesByPerson.get(p.id) ?? []).some((id) => personById.has(id)));
}

/** Kiểu chữ chung của các trang sổ (tiêu đề, gạch chân, đoạn, tiêu đề phụ…) cho PDF khác dùng lại. */
export { S as sectionStyles };
