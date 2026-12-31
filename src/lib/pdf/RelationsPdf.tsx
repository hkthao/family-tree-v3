import { Document, Image, Page, Text, View } from "@react-pdf/renderer";
import { InlineQr } from "@/lib/pdf/InlineQr";
import { avatarSrc } from "@/lib/pdf/ClanBookPdf";

import { PageNumber, SectionTitle } from "@/lib/pdf/bookPages";
import { BOOK_WATERMARKS } from "@/lib/pdf/bookWatermarks";
import { DataTable, sectionStyles } from "@/lib/pdf/bookSections";
import {
  COLORS,
  VineBorder,
  WatermarkContext,
  styles as bookStyles,
} from "@/lib/pdf/ClanBookPdf";
import { computeLifespanYears, lifespanLabel } from "@/lib/lifespan";
import { clampFanGens } from "@/lib/tree/fanModel";
import {
  FanChartSvg,
  fanLayout,
  fanPageSide,
  fanNumberedPeople,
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

const CARD_HEIGHT = 202;
const CARD_GAP = 8;

type RelationCard = {
  id: string;
  personId: string;
  name: string;
  gender: "M" | "F";
  years: string;
  relation: string;
  rows: [string, string][];
};

function relationYears(person: RelPerson): string {
  const born = yearOf(person.birth_date);
  const died = person.is_living ? "" : yearOf(person.death_date);
  if (person.is_living) return born ? `sinh ${born}` : "";
  return born || died ? `${born || "?"} – ${died || "?"}` : "đã mất";
}

function basicPersonRows(person: RelPerson): [string, string][] {
  return [
    ["Sinh", dash(yearOf(person.birth_date))],
    ["Mất", deathLabel(person)],
    ["Quê quán", dash(person.birth_place)],
  ];
}

function relationCard(card: RelationCard, photos?: Map<string, string>, token?: string, origin?: string) {
  return (
    <View
      key={card.id}
      wrap={false}
      style={{
        width: 154,
        height: CARD_HEIGHT,
        marginRight: CARD_GAP,
        borderWidth: 0.5,
        borderColor: "#D6D0C5",
        borderRadius: 14,
        backgroundColor: "#FFFDFA",
        overflow: "hidden",
        paddingTop: 8,
      }}
    >
      <View style={{ position: "absolute", right: 5, top: 5, zIndex: 2 }}><InlineQr token={token} origin={origin ?? ""} page="person" id={card.personId} /></View>
      <View style={{ alignItems: "center", paddingHorizontal: 8 }}>
        <Image src={photos?.get(card.personId) ?? avatarSrc(card.gender)} style={{ width: 34, height: 34, borderRadius: 17, objectFit: "cover", marginBottom: 3 }} />
        <Text
          style={[
            serifStyle(),
            { fontSize: 11, fontWeight: 600, textAlign: "center", lineHeight: 1.3, maxLines: 2, textOverflow: "ellipsis" },
          ]}
        >
          {card.name}
        </Text>
        <Text style={{ fontSize: 10, marginTop: 2 }}>
          {card.years || "—"}
        </Text>
        <Text
          style={{
            fontSize: 10,
            fontWeight: 600,
            color: COLORS.primary,
            backgroundColor: "#F1E6E1",
            borderRadius: 7,
            paddingHorizontal: 8,
            paddingVertical: 1,
            marginTop: 3,
            marginBottom: 4,
            maxLines: 1,
            textOverflow: "ellipsis",
          }}
        >
          {card.relation}
        </Text>
      </View>
      <View style={{ alignSelf: "stretch" }}>
        {card.rows.map(([label, value]) => (
          <View
            key={label}
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              borderTopWidth: 0.5,
              borderTopColor: "#E4DFD6",
              marginLeft: 10,
              paddingRight: 10,
              paddingVertical: 2,
              gap: 5,
            }}
          >
            <Text style={{ fontSize: 9.5, color: COLORS.muted }}>{label}</Text>
            <Text
              style={{
                flex: 1,
                fontSize: 10,
                fontWeight: 600,
                textAlign: "right",
                maxLines: 3,
                textOverflow: "ellipsis",
              }}
            >
              {value || "—"}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function relationCardPages(title: string, intro: string, cards: RelationCard[], photos?: Map<string, string>, token?: string, origin?: string) {
  const s = sectionStyles();
  const pages: RelationCard[][] = [];
  for (let i = 0; i < cards.length; i += 9) pages.push(cards.slice(i, i + 9));
  return pages.map((pageCards, pageIndex) => (
    <Page key={`${title}-${pageIndex}`} size="A4" style={bookStyles.page}>
      <VineBorder />
      <PageNumber />
      <View style={{ alignSelf: "flex-start" }}>
        <SectionTitle id={`rel-${title}-${pageIndex}`} style={[s.h1, { fontWeight: 600 }]}>
          {title}
        </SectionTitle>
        <View style={s.underline} />
      </View>
      <Text style={[s.intro, { marginBottom: 10 }]}>
        {pageIndex === 0 ? intro : `${title} · tiếp (${pageIndex + 1})`}
      </Text>
      {Array.from({ length: Math.ceil(pageCards.length / 3) }, (_, rowIndex) => (
        <View
          key={rowIndex}
          wrap={false}
          style={{ flexDirection: "row", marginBottom: 8 }}
        >
          {pageCards.slice(rowIndex * 3, rowIndex * 3 + 3).map((c) => relationCard(c, photos, token, origin))}
        </View>
      ))}
    </Page>
  ));
}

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
  const numbered = direction === "descendants"
    ? fanNumberedPeople(slots, fan.persons, drawGens, chart)
    : [];
  const numberById = new Map(numbered.map((p, i) => [p.id, i + 1]));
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
    <>
    <Page size={custom ? [pageW, pageH] : "A4"} style={bookStyles.page}>
      <VineBorder width={pageW} height={pageH} />
      <PageNumber pageHeight={pageH} />
      {/* Khối co theo chữ để gạch dưới dài đúng bằng tiêu đề. */}
      <View style={{ alignSelf: "flex-start" }}>
        <SectionTitle
          id={direction === "ancestors" ? "rel-quat-to" : "rel-quat-con"}
          style={[s.h1, { fontWeight: 600 }]}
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
          direction={direction}
          numberById={numberById}
        />
      </View>
      {numbered.length > 0 && (
        <Text style={{ fontSize: 8.5, color: COLORS.muted, marginTop: 6 }}>
          Ô có số: xem bảng tên ở trang tiếp theo.
        </Text>
      )}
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
            fontWeight: 600,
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
    {numbered.length > 0 && Array.from({ length: Math.ceil(numbered.length / 90) }, (_, pageIndex) => {
      const items = numbered.slice(pageIndex * 90, (pageIndex + 1) * 90);
      return (
        <Page key={`fan-names-${pageIndex}`} size="A4" style={bookStyles.page}>
          <VineBorder /><PageNumber pageHeight={842} />
          <View style={{ alignSelf: "flex-start" }}>
            <SectionTitle id={`rel-quat-con-ten-${pageIndex}`} style={[s.h1, { fontWeight: 600 }]}>Tên theo số</SectionTitle>
            <View style={s.underline} />
          </View>
          <Text style={s.intro}>Biểu đồ quạt con cháu · Trang {pageIndex + 1}</Text>
          <View style={{ marginTop: 14, flexDirection: "row", flexWrap: "wrap" }}>
            {[0, 1, 2].map((col) => (
              <View key={col} style={{ width: "33.33%", paddingRight: 8 }}>
                {items.slice(col * 30, (col + 1) * 30).map((item, i) => (
                  <View key={item.id} style={{ flexDirection: "row", marginBottom: 4 }}>
                    <Text style={{ width: 30, fontSize: 9, fontWeight: 600, color: "#792A2A" }}>{pageIndex * 90 + col * 30 + i + 1}.</Text>
                    <Text style={{ flex: 1, fontSize: 9, color: COLORS.ink, maxLines: 1, textOverflow: "ellipsis" }}>{item.name}</Text>
                  </View>
                ))}
              </View>
            ))}
          </View>
        </Page>
      );
    })}
    </>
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
  photos,
  shareToken,
  shareOrigin,
  fan,
}: {
  clan: ClanDetail;
  report: RelationsReport;
  genOffset: number;
  generatedAt: Date;
  /** QR trang bìa → link xem gia phả công khai (bỏ trống = không in QR). */
  coverQrDataUri?: string;
  photos?: Map<string, string>;
  shareToken?: string;
  shareOrigin?: string;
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
    <Text style={[s.sub, serifStyle(), { fontWeight: 600 }]} minPresenceAhead={70}>
      {text}
    </Text>
  );
  // Cùng cách tính với sổ gia phả: ưu tiên số nhập tay, không có thì lấy năm mất trừ năm sinh.
  const age = focal.is_living ? null : computeLifespanYears(focal.lifespan_years, focal.birth_date, focal.death_date);
  const infoRows: [string, string][] = [
    ["Họ và tên", focal.full_name],
    ["Đời", report.generation !== null ? String(report.generation) : "—"],
    ["Giới tính", focal.gender === "M" ? "Nam" : "Nữ"],
    ["Sinh", dash(yearOf(focal.birth_date))],
    ["Mất", deathLabel(focal)],
    [age != null ? lifespanLabel(age) : "Hưởng thọ", age != null ? `${age} tuổi` : "—"],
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
  const relativeCards: RelationCard[] = [
    ...report.line.map((person, index) => ({
      id: `ancestor-${person.id}`,
      personId: person.id,
      name: person.full_name,
      gender: person.gender,
      years: relationYears(person),
      relation: ancestorLabel(index + 1),
      rows: basicPersonRows(person),
    })),
    ...(report.mother
      ? [{
          id: `mother-${report.mother.id}`,
          personId: report.mother.id,
          name: report.mother.full_name,
          gender: report.mother.gender,
          years: relationYears(report.mother),
          relation: "Mẹ",
          rows: basicPersonRows(report.mother),
        }]
      : []),
    ...report.spouses.map((person) => ({
      id: `spouse-${person.id}`,
      personId: person.id,
      name: person.full_name,
      gender: person.gender,
      years: relationYears(person),
      relation: person.gender === "F" ? "Vợ" : "Chồng",
      rows: basicPersonRows(person),
    })),
    ...report.siblings.map((person) => ({
      id: `sibling-${person.id}`,
      personId: person.id,
      name: person.full_name,
      gender: person.gender,
      years: relationYears(person),
      relation: "Anh chị em",
      rows: basicPersonRows(person),
    })),
    ...[...report.fatherSiblings, ...report.motherSiblings].map((person) => ({
      id: `uncle-${person.id}`,
      personId: person.id,
      name: person.full_name,
      gender: person.gender,
      years: relationYears(person),
      relation: report.fatherSiblings.some((x) => x.id === person.id)
        ? "Bên cha"
        : "Bên mẹ",
      rows: basicPersonRows(person),
    })),
  ];
  const descendantCards: RelationCard[] = report.rows.map((r) => ({
    id: `descendant-${r.person.id}`,
    personId: r.person.id,
    name: r.person.full_name,
    gender: r.person.gender,
    years: yearOf(r.person.birth_date) ? `sinh ${yearOf(r.person.birth_date)}` : "",
    relation: r.person.generation !== null
      ? `Đời ${r.person.generation - genOffset}`
      : `${r.level} đời`,
    rows: [
      [
        r.person.gender === "M" ? "Vợ / chồng" : "Chồng / vợ",
        r.spouses.length
          ? r.spouses.map((sp) => {
              const year = yearOf(sp.birth_date);
              return year ? `${sp.full_name} (${year})` : sp.full_name;
            }).join("; ")
          : "—",
      ],
      ["Quê quán", dash(r.person.birth_place ?? r.spouses.map((sp) => sp.birth_place).find(Boolean))],
      ["Bố / Mẹ", dash([r.father?.full_name, r.mother?.full_name].filter(Boolean).join(" · "))],
    ],
  }));
  const emptyRelativeGroups = [
    ancestorRows.length === 0 ? "tổ tiên và cha mẹ" : "",
    report.spouses.length === 0 ? "vợ / chồng" : "",
    report.siblings.length === 0 ? "anh chị em" : "",
    uncleRows.length === 0 ? "bác, chú, cô, cậu, dì" : "",
  ].filter(Boolean);
  const relativeIntro = [
    `Tổ tiên và cha mẹ: ${ancestorRows.length}`,
    `Vợ / chồng: ${report.spouses.length}`,
    `Anh chị em: ${report.siblings.length}`,
    `Bác, chú, cô, cậu, dì: ${uncleRows.length}`,
  ].join(" · ") + (emptyRelativeGroups.length
    ? `\nChưa ghi nhận: ${emptyRelativeGroups.join("; ")}.`
    : "");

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
                report.summary ? `Có ${report.summary}` : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </Text>
            <View
              style={{
                flexDirection: "row",
                marginTop: 28,
                marginBottom: 12,
              }}
            >
              {[
                [String(ancestorRows.length), "tổ tiên"],
                [String(report.siblings.length), "anh chị em"],
                [String(report.rows.length), "con cháu"],
              ].map(([value, label], index) => (
                <View
                  key={label}
                  style={{
                    width: 112,
                    height: 60,
                    marginRight: index === 2 ? 0 : 10,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: "#FFFDFA",
                    borderWidth: 0.6,
                    borderColor: COLORS.divider,
                    borderRadius: 9,
                  }}
                >
                  <Text style={{ fontSize: 16, fontWeight: 600, color: COLORS.primary }}>
                    {value}
                  </Text>
                  <Text style={{ fontSize: 10, color: COLORS.muted }}>
                    {label}
                  </Text>
                </View>
              ))}
            </View>
            <Text style={bookStyles.coverDateline}>
              Biên soạn ngày {dmy(generatedAt)}
            </Text>
            {coverQrDataUri ? (
              <View style={{ alignItems: "center", marginTop: 18 }}>
                <Image src={coverQrDataUri} style={{ width: 94, height: 94 }} />
                <Text style={{ fontSize: 9, color: COLORS.muted, marginTop: 4 }}>Quét để xem gia phả online</Text>
              </View>
            ) : null}
          </View>
        </Page>

        <Page size="A4" style={bookStyles.page}>
          <VineBorder />
          <PageNumber />
          {/* Khối co theo chữ để gạch dưới dài đúng bằng tiêu đề. */}
          <View style={{ alignSelf: "flex-start" }}>
            <SectionTitle id="rel-title" style={[s.h1, { fontWeight: 600 }]}>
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

          <Text style={{ fontSize: 10, color: COLORS.muted, marginTop: "auto", textAlign: "center" }}>
            Tài liệu lập từ gia phả {clanLabel} trên Dòng Họ Việt.
          </Text>
        </Page>
        {relativeCards.length === 0
          ? <Page size="A4" style={bookStyles.page}>
              <VineBorder /><PageNumber />
              <View style={{ alignSelf: "flex-start" }}><SectionTitle id="rel-nguoi-than" style={[s.h1, { fontWeight: 600 }]}>Người thân</SectionTitle><View style={s.underline} /></View>
              <Text style={s.intro}>Chưa ghi nhận người thân.</Text>
            </Page>
          : relationCardPages(
              "Người thân",
              relativeIntro,
              relativeCards, photos, shareToken, shareOrigin,
            )}
        {descendantCards.length === 0
          ? <Page size="A4" style={bookStyles.page}>
              <VineBorder /><PageNumber />
              <View style={{ alignSelf: "flex-start" }}><SectionTitle id="rel-con-chau" style={[s.h1, { fontWeight: 600 }]}>Con cháu (0)</SectionTitle><View style={s.underline} /></View>
              <Text style={s.intro}>Chưa ghi nhận con cháu.</Text>
            </Page>
          : relationCardPages(
              `Con cháu (${descendantCards.length})`,
              `Có ${report.summary}. Mỗi trang tối đa 9 người.`,
              descendantCards, photos, shareToken, shareOrigin,
            )}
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
