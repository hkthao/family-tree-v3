import { Document, Image, Page, Text, View } from "@react-pdf/renderer";

import { PageNumber, SectionTitle } from "@/lib/pdf/bookPages";
import { BOOK_WATERMARKS } from "@/lib/pdf/bookWatermarks";
import { DataTable, sectionStyles, type Col } from "@/lib/pdf/bookSections";
import {
  COLORS,
  VineBorder,
  WatermarkContext,
  styles as bookStyles,
} from "@/lib/pdf/ClanBookPdf";
import { clampFanGens } from "@/lib/tree/fanModel";
import {
  FanChartSvg,
  fanLayout,
  fanPageSide,
  type FanPdfFamily,
  type FanPdfPerson,
} from "@/lib/pdf/FanChartPdf";
import { pdfAssets } from "@/lib/pdf/pdfAssets";
import { ensurePdfFontRegistered, serifStyle } from "@/lib/pdf/registerFont";
import type { ClanDetail } from "@/lib/queries/clan-detail";
import {
  deathLabel,
  ancestorLabel,
  yearOf,
  type RelPerson,
  type RelationsReport,
} from "@/lib/relations";

const stripParen = (name: string): string =>
  name.replace(/\s*\(.*?\)\s*$/, "").trim() || name;

const dmy = (d: Date): string =>
  `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;

const dash = (v: string | null | undefined): string =>
  v && v.trim() ? v : "—";

/** "1887 – 1942", "sinh 1950", hoặc rỗng nếu chưa rõ năm. */
function lifeLine(p: RelPerson): string {
  const b = yearOf(p.birth_date);
  const d = yearOf(p.death_date);
  if (b && d) return `${b} – ${d}`;
  if (b) return p.is_living ? `Sinh ${b}` : `${b} – ?`;
  return d ? `? – ${d}` : "";
}

/** Các cột "Sinh – Mất – Quê quán" dùng chung cho mọi bảng người. */
const personCols = (p: RelPerson): string[] => [
  dash(yearOf(p.birth_date)),
  deathLabel(p),
  dash(p.birth_place),
];

export interface RelationsFanOptions {
  /** Mỗi phần tử là một trang quạt (theo thứ tự). Tổ tiên và con cháu chọn độc lập, có thể kèm cả hai. */
  pages: {
    direction: "ancestors" | "descendants";
    /** Số đời tính cả người gốc (kẹp theo FAN_LIMITS của hướng). */
    gens: number;
  }[];
  /** Toàn bộ người và gia đình của dòng họ (nguồn dựng quạt). */
  persons: FanPdfPerson[];
  families: FanPdfFamily[];
}

/**
 * Trang "Biểu đồ quạt" của người tra cứu. Khổ tự tính như sơ đồ cây của Sổ: nhánh nhỏ vừa A4; nhánh đông thì nới trang
 * (trần 14.400pt của PDF) để chữ ở ô hẹp vẫn đọc được.
 */
function RelationsFanPage({
  focalId,
  focalName,
  fan,
  direction,
  gens: gensIn,
}: {
  focalId: string;
  focalName: string;
  fan: RelationsFanOptions;
  direction: "ancestors" | "descendants";
  gens: number;
}) {
  const s = sectionStyles();
  const gens = clampFanGens(direction, gensIn);
  const slots = fanLayout(fan.persons, fan.families, focalId, direction, gens);
  // Chỉ vẽ tới đời có người ở chế độ con cháu; tổ tiên giữ đủ vòng (ô nét đứt cho biết chỗ còn thiếu).
  const used = Math.max(
    2,
    1 + Math.max(0, ...slots.filter((x) => x.personId).map((x) => x.gen)),
  );
  const drawGens = direction === "ancestors" ? gens : Math.min(gens, used);
  const A4_SIDE = 470;
  const PAD = 56;
  const HEAD = 150 + 90; // tiêu đề + khối "Cách xem"
  const chart = fanPageSide(slots, drawGens, A4_SIDE, 14400 - HEAD - PAD * 2);
  const custom = chart > A4_SIDE;
  const pageW = custom ? chart + PAD * 2 : 595;
  const pageH = custom ? chart + HEAD + PAD * 2 : 842;
  const total = slots.filter((x) => x.personId).length;
  const guideLines =
    direction === "ancestors"
      ? [
          `Ô tròn giữa là ${focalName}; mỗi vòng bao quanh là một đời tổ tiên, càng ra ngoài càng xa.`,
          "Từ đỉnh đọc theo chiều kim đồng hồ: nửa bên phải là bên cha (nội), nửa bên trái là bên mẹ (ngoại); mỗi vòng chia đôi tiếp, cha đứng trước mẹ.",
          "Ô nét đứt là chưa có người trong gia phả. Chữ ở ô hẹp xoay dọc theo vòng.",
        ]
      : [
          `Ô tròn giữa là ${focalName}; mỗi vòng bao quanh là một đời con cháu.`,
          "Con xếp theo từng bà vợ (vợ cả trước), trong mỗi bà theo thứ tự con; nhánh đông con cháu chiếm góc rộng hơn.",
          "Chỉ có con cháu ruột của người gốc, kể cả con của con gái; vợ/chồng của họ không có trong hình. Chữ ở ô hẹp xoay dọc theo vòng.",
        ];
  return (
    <Page size={custom ? [pageW, pageH] : "A4"} style={bookStyles.page}>
      <VineBorder width={pageW} height={pageH} />
      <PageNumber pageHeight={pageH} />
      {/* Khối co theo chữ để gạch dưới dài đúng bằng tiêu đề. */}
      <View style={{ alignSelf: "flex-start" }}>
        <SectionTitle
          id={direction === "ancestors" ? "rel-quat-to" : "rel-quat-con"}
          style={[s.h1]}
        >
          {direction === "ancestors"
            ? "Biểu đồ quạt tổ tiên"
            : "Biểu đồ quạt con cháu"}
        </SectionTitle>
        <View style={s.underline} />
      </View>
      {/* Chỉ thông tin người: quanh ai, bao nhiêu đời, bao nhiêu người. Phần giải thích nằm ở khối "Cách xem" dưới hình. */}
      <Text style={s.intro}>
        {`${focalName} · ${gens} đời (tính cả người gốc) · ${total} người`}
      </Text>
      <View style={{ alignItems: "center", marginTop: 6 }}>
        <FanChartSvg
          persons={fan.persons}
          slots={slots}
          gens={drawGens}
          size={chart}
        />
      </View>
      <View
        wrap={false}
        style={{
          marginTop: 12,
          paddingVertical: 6,
          paddingHorizontal: 10,
          borderWidth: 0.6,
          borderColor: COLORS.divider,
          borderRadius: 4,
        }}
      >
        <Text
          style={{
            fontSize: 9,
            fontWeight: 700,
            color: COLORS.ink,
            marginBottom: 3,
          }}
        >
          Cách xem
        </Text>
        {guideLines.map((line) => (
          <Text
            key={line}
            style={{ fontSize: 8.5, color: COLORS.muted, lineHeight: 1.45 }}
          >
            {`• ${line}`}
          </Text>
        ))}
      </View>
    </Page>
  );
}

/**
 * PDF "Tra cứu quan hệ" của một người — cùng kiểu Sổ gia phả: khổ A4, khung dây leo, hình nền mờ,
 * số trang giữa chân trang, bảng khung rượu vang bo nhẹ (DataTable), tiêu đề màu rượu vang.
 * Nội dung lấy từ `RelationsReport`, đúng một nguồn với màn hình và CSV.
 */
export function RelationsPdf({
  clan,
  report,
  genOffset,
  generatedAt,
  coverQrDataUri,
  fan,
}: {
  clan: ClanDetail;
  report: RelationsReport;
  genOffset: number;
  generatedAt: Date;
  /** QR trang bìa → link xem gia phả công khai (bỏ trống = không in QR). */
  coverQrDataUri?: string;
  /** Thêm trang "Biểu đồ quạt" quanh người đang tra cứu ở cuối tài liệu (bỏ trống = không có). */
  fan?: RelationsFanOptions | null;
}) {
  ensurePdfFontRegistered();
  const s = sectionStyles();
  const clanName = stripParen(clan.name);
  // "Họ Trần" giữ nguyên, "Trần" thành "Họ Trần" — tránh "Dòng họ Họ Trần".
  const clanLabel = /^họ\s/i.test(clanName) ? clanName : `Họ ${clanName}`;
  const { focal } = report;
  const heading = (text: string) => (
    <Text style={[s.sub, serifStyle()]} minPresenceAhead={70}>
      {text}
    </Text>
  );
  const empty = (text: string) => (
    <Text style={[s.intro, { marginBottom: 8 }]}>{text}</Text>
  );

  const genderCol: Col = { label: "Giới tính", width: 64, align: "center" };
  const yearCol: Col = { label: "Sinh", width: 44, align: "center" };
  const deathCol: Col = { label: "Mất", width: 48, align: "center" };
  const placeCol: Col = { label: "Quê quán" };

  const infoRows: [string, string][] = [
    ["Họ và tên", focal.full_name],
    ["Đời", report.generation !== null ? String(report.generation) : "—"],
    ["Giới tính", focal.gender === "M" ? "Nam" : "Nữ"],
    ["Sinh", dash(yearOf(focal.birth_date))],
    ["Mất", deathLabel(focal)],
    ["Hưởng thọ", focal.lifespan_years ? `${focal.lifespan_years} tuổi` : "—"],
    ["Quê quán", dash(focal.birth_place)],
    ["Nơi an táng", dash(focal.burial_place)],
  ];

  const ancestorRows = [
    ...report.line.map((a, i) => [
      ancestorLabel(i + 1),
      a.full_name,
      ...personCols(a),
    ]),
    ...(report.mother
      ? [["Mẹ", report.mother.full_name, ...personCols(report.mother)]]
      : []),
  ];
  const uncleRows = [
    ...report.fatherSiblings.map((u) => [
      "Bên cha",
      u.full_name,
      u.gender === "M" ? "Nam" : "Nữ",
      ...personCols(u),
    ]),
    ...report.motherSiblings.map((u) => [
      "Bên mẹ",
      u.full_name,
      u.gender === "M" ? "Nam" : "Nữ",
      ...personCols(u),
    ]),
  ];
  const descendantCols: Col[] = [
    { label: "Đời", width: 30, align: "center" },
    { label: "Họ tên", width: 112, bold: true },
    { label: "Sinh", width: 40, align: "center" },
    { label: "Vợ / chồng", width: 110 },
    { label: "Quê quán", width: 76 },
    { label: "Bố / Mẹ" },
  ];
  const descendantRows = report.rows.map((r) => [
    r.person.generation !== null
      ? String(r.person.generation - genOffset)
      : "—",
    r.person.full_name,
    dash(yearOf(r.person.birth_date)),
    r.spouses.length
      ? r.spouses
          .map((sp) => {
            const y = yearOf(sp.birth_date);
            return y ? `${sp.full_name} (${y})` : sp.full_name;
          })
          .join("; ")
      : "—",
    dash(
      r.person.birth_place ??
        r.spouses.map((sp) => sp.birth_place).find(Boolean),
    ),
    dash(
      [r.father?.full_name, r.mother?.full_name].filter(Boolean).join(" · "),
    ),
  ]);

  return (
    <Document
      title={`Tra cứu quan hệ - ${focal.full_name}`}
      author="Dòng Họ Việt"
      subject={`Quan hệ của ${focal.full_name} — ${clanLabel}`}
    >
      <WatermarkContext.Provider
        value={{
          ...BOOK_WATERMARKS.phoenix,
          src: pdfAssets.watermarks.phoenix ?? BOOK_WATERMARKS.phoenix.src,
        }}
      >
        {/* ─── Bìa: cùng bố cục bìa Sổ gia phả ─────────────────────── */}
        <Page size="A4" style={bookStyles.page}>
          <VineBorder />
          <View style={bookStyles.coverWrap}>
            <Image src={pdfAssets.logo} style={bookStyles.coverLogo} />
            <Text style={[bookStyles.coverEyebrow, serifStyle()]}>
              TRA CỨU QUAN HỆ
            </Text>
            <Text style={[bookStyles.coverTitle, serifStyle()]}>
              {focal.full_name}
            </Text>
            <View style={bookStyles.coverDivider} />
            <Text style={[bookStyles.coverTagline, serifStyle()]}>
              {clanLabel}
            </Text>
            <Text style={bookStyles.coverSubtitle}>Quan hệ trong dòng họ</Text>
            <Text style={bookStyles.coverStat}>
              {[
                report.generation !== null ? `Đời ${report.generation}` : null,
                lifeLine(focal),
              ]
                .filter(Boolean)
                .join(" · ")}
            </Text>
            {report.summary ? (
              <Text style={bookStyles.coverStat}>Có {report.summary}</Text>
            ) : null}
            <Text style={bookStyles.coverDateline}>
              Biên soạn ngày {dmy(generatedAt)}
            </Text>
            {coverQrDataUri ? (
              <View style={{ alignItems: "center", marginTop: 18 }}>
                <Image src={coverQrDataUri} style={{ width: 94, height: 94 }} />
                <Text
                  style={{ fontSize: 9, color: COLORS.muted, marginTop: 4 }}
                >
                  Quét để xem gia phả online
                </Text>
              </View>
            ) : null}
          </View>
        </Page>

        <Page size="A4" style={bookStyles.page}>
          <VineBorder />
          <PageNumber />
          {/* Khối co theo chữ để gạch dưới dài đúng bằng tiêu đề. */}
          <View style={{ alignSelf: "flex-start" }}>
            <SectionTitle id="rel-title" style={[s.h1]}>
              Tra cứu quan hệ
            </SectionTitle>
            <View style={s.underline} />
          </View>
          <Text style={s.intro}>
            {focal.full_name} · {clanLabel} · Lập ngày {dmy(generatedAt)}
          </Text>

          {heading("Thông tin cá nhân")}
          <DataTable
            cols={[{ label: "Mục", width: 110 }, { label: "Nội dung" }]}
            rows={infoRows}
          />

          {heading(`Tổ tiên (dòng cha) và mẹ (${ancestorRows.length})`)}
          {ancestorRows.length === 0 ? (
            empty("Chưa ghi nhận cha mẹ.")
          ) : (
            <DataTable
              cols={[
                { label: "Quan hệ", width: 80 },
                { label: "Họ tên", bold: true },
                yearCol,
                deathCol,
                placeCol,
              ]}
              rows={ancestorRows}
            />
          )}

          {heading(`Vợ / chồng (${report.spouses.length})`)}
          {report.spouses.length === 0 ? (
            empty("Chưa ghi nhận vợ/chồng.")
          ) : (
            <DataTable
              cols={[
                { label: "Họ tên", bold: true },
                yearCol,
                deathCol,
                placeCol,
              ]}
              rows={report.spouses.map((sp) => [
                sp.full_name,
                ...personCols(sp),
              ])}
            />
          )}

          {heading(`Anh chị em (${report.siblings.length})`)}
          {report.siblings.length === 0 ? (
            empty("Không có anh chị em được ghi nhận.")
          ) : (
            <DataTable
              cols={[
                { label: "Họ tên", bold: true },
                genderCol,
                yearCol,
                deathCol,
                placeCol,
              ]}
              rows={report.siblings.map((sb) => [
                sb.full_name,
                sb.gender === "M" ? "Nam" : "Nữ",
                ...personCols(sb),
              ])}
            />
          )}

          {heading(`Bác, chú, cô, cậu, dì (${uncleRows.length})`)}
          {uncleRows.length === 0 ? (
            empty("Chưa ghi nhận anh chị em của cha mẹ.")
          ) : (
            <DataTable
              cols={[
                { label: "Bên", width: 56 },
                { label: "Họ tên", bold: true },
                genderCol,
                yearCol,
                deathCol,
                placeCol,
              ]}
              rows={uncleRows}
            />
          )}

          {descendantRows.length === 0 ? (
            <>
              {heading("Con cháu (0)")}
              {empty("Chưa ghi nhận con cháu.")}
            </>
          ) : (
            <>
              {/* minPresenceAhead: tiêu đề + tóm tắt không mồ côi cuối trang — phải còn chỗ cho vài hàng đầu của bảng. */}
              <View minPresenceAhead={90}>
                {heading(`Con cháu (${descendantRows.length})`)}
                <Text style={[s.intro, { marginBottom: 6 }]}>
                  Có {report.summary}.
                </Text>
              </View>
              {/* Một bảng chảy qua các trang (ngắt giữa các hàng, tiêu đề lặp đầu trang) — không chia khối theo chiều cao
                  ước tính: khối ước sai thì kết thúc giữa trang rồi lặp tiêu đề ngay bên dưới. */}
              <DataTable cols={descendantCols} rows={descendantRows} flow />
            </>
          )}
          <Text style={{ fontSize: 9, color: COLORS.muted, marginTop: 6 }}>
            Tài liệu lập từ gia phả {clanLabel} trên Dòng Họ Việt.
          </Text>
        </Page>
        {fan?.pages.map((pg) => (
          <RelationsFanPage
            key={pg.direction}
            focalId={focal.id}
            focalName={focal.full_name}
            fan={fan}
            direction={pg.direction}
            gens={pg.gens}
          />
        ))}
      </WatermarkContext.Provider>
    </Document>
  );
}
