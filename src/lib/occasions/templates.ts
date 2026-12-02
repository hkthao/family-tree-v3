import { lunarToSolarString, solarStringToLunar } from "@/lib/lunarDate";

/**
 * Thư viện mẫu Lịch dịp lễ (docs/mau-dip-le.md). Mẫu mô tả việc theo MỐC TƯƠNG ĐỐI so với ngày chính (`offset` ngày: âm = trước),
 * nên cùng một mẫu dùng lại mọi năm. Admin chép mẫu ra lịch của họ rồi sửa tự do; không sửa được mẫu gốc.
 * Nội dung là BẢN NHÁP chờ chủ dự án / người am hiểu duyệt trước khi đưa lên prod.
 */
export type OccasionKind =
  "tet" | "gio" | "thanh_minh" | "vu_lan" | "trung_thu" | "noel" | "tuy_chinh";
export type Region = "bac" | "trung" | "nam";
export type ItemCategory =
  "cung" | "nau" | "mua" | "don_dep" | "tham" | "kieng" | "khac";

export const CATEGORY_LABEL: Record<ItemCategory, string> = {
  cung: "Cúng",
  nau: "Nấu",
  mua: "Mua sắm",
  don_dep: "Dọn dẹp",
  tham: "Thăm họ hàng",
  kieng: "Kiêng",
  khac: "Khác",
};
export const CATEGORIES = Object.keys(CATEGORY_LABEL) as ItemCategory[];
export const REGION_LABEL: Record<Region, string> = {
  bac: "Miền Bắc",
  trung: "Miền Trung",
  nam: "Miền Nam",
};
export const KIND_LABEL: Record<OccasionKind, string> = {
  tet: "Tết Nguyên Đán",
  gio: "Giỗ",
  thanh_minh: "Thanh minh · tảo mộ",
  vu_lan: "Rằm tháng 7 · Vu Lan",
  trung_thu: "Trung thu",
  noel: "Noel · Giáng sinh",
  tuy_chinh: "Tuỳ chỉnh",
};

export interface TemplateItem {
  offset: number;
  /** "HH:MM"; không có = cả ngày. */
  time?: string;
  category: ItemCategory;
  title: string;
  note?: string;
  /** Việc của cả họ (không giao cho một người). */
  wholeClan?: boolean;
}

export interface OccasionTemplate {
  kind: OccasionKind;
  label: string;
  /** Có chia theo miền (Bắc / Trung / Nam) không. */
  regional: boolean;
  /** Việc chung cho mọi miền. */
  items: TemplateItem[];
  /** Việc riêng từng miền (cộng thêm vào `items`). */
  regionItems?: Partial<Record<Region, TemplateItem[]>>;
}

const i = (
  offset: number,
  category: ItemCategory,
  title: string,
  extra: { time?: string; note?: string; wholeClan?: boolean } = {},
): TemplateItem => ({ offset, category, title, ...extra });

const TET: OccasionTemplate = {
  kind: "tet",
  label: KIND_LABEL.tet,
  regional: true,
  items: [
    i(-15, "mua", "Lên danh sách mua Tết", {
      note: "Bánh mứt, trái cây, hoa, đồ cúng, lì xì.",
    }),
    i(-12, "mua", "Mua đồ khô, bánh kẹo, mứt", {
      note: "Mua sớm cho rẻ, đỡ chen.",
    }),
    i(-10, "don_dep", "Tổng vệ sinh nhà cửa", {
      note: "Lau chùi, giặt rèm, sắp xếp lại.",
    }),
    i(-9, "khac", "Chốt ai về, ai ở, ngày về quê", {
      note: "Báo cho người lo đón, bố trí chỗ ngủ.",
    }),
    i(-8, "cung", "Dọn dẹp, lau chùi bàn thờ", {
      note: "Lau bát hương, đồ thờ, thay cát, tro nếu cần.",
    }),
    i(-7, "khac", "Gửi thiệp, tin chúc Tết sớm cho người ở xa", {
      note: "Dùng mục Gửi thiệp trong Dịp lễ.",
    }),
    i(-5, "mua", "Mua hoa, cây cảnh (mai, đào, quất, cúc)", {
      note: "Mua sát Tết cho tươi.",
    }),
    i(-3, "mua", "Mua thực phẩm tươi: thịt, cá, rau, gà"),
    i(-2, "mua", "Đổi tiền mới, bỏ lì xì", {
      note: "Chuẩn bị theo tuổi, theo vai vế.",
    }),
    i(-1, "cung", "Cúng tất niên, lễ tạ cuối năm", { time: "09:00" }),
    i(-1, "cung", "Cúng Giao thừa trong nhà", {
      time: "23:30",
      note: "Hương, hoa, trà, rượu, mâm cúng.",
    }),
    i(0, "cung", "Dọn bàn thờ, thắp hương sáng mùng 1", { time: "06:30" }),
    i(0, "cung", "Lễ cúng sáng tại từ đường", {
      time: "09:00",
      note: "Cả họ cùng dâng hương.",
      wholeClan: true,
    }),
    i(0, "tham", "Mừng tuổi ông bà, cha mẹ", {
      time: "11:00",
      note: "Chuẩn bị lì xì theo tuổi; chúc đúng vai vế.",
    }),
    i(0, "kieng", "Điều nên kiêng", {
      note: "Không quét nhà, không cãi vã, không đòi nợ, tránh nói điều xui.",
    }),
    i(1, "tham", "Mùng 2: thăm bên ngoại"),
    i(2, "tham", "Mùng 3: thăm thầy cô, họ hàng xa"),
    i(3, "khac", "Hạ nêu, dọn bàn tiệc, chuẩn bị đi làm lại"),
  ],
  regionItems: {
    bac: [
      i(-30, "mua", "Chọn, đặt cây quất, cành đào"),
      i(-7, "cung", "Cúng ông Công ông Táo (23 tháng Chạp)", {
        note: "Cá chép, mũ, hia.",
      }),
      i(-5, "mua", "Đi chợ hoa, cắm cành đào"),
      i(-4, "nau", "Làm giò chả, gói và nấu bánh chưng", {
        note: "Nếu tự gói, thức đêm canh nồi.",
      }),
      i(0, "nau", "Cỗ mùng 1: gà luộc, xôi, giò, canh măng, miến", {
        note: "Ăn cỗ cùng họ.",
        wholeClan: true,
      }),
      i(2, "cung", "Hoá vàng, tiễn ông bà (mùng 3 hoặc 4)"),
    ],
    trung: [
      i(-5, "nau", "Gói bánh tét / bánh chưng nhỏ, làm mứt gừng, mứt dừa"),
      i(-4, "nau", "Làm dưa món, củ kiệu"),
      i(-1, "cung", "Cúng chiều 30: cá kho, canh khổ qua", {
        time: "16:00",
        note: "Canh khổ qua mang ý xua điều không may.",
      }),
      i(-1, "tham", "Thăm mộ, rước ông bà chiều 30"),
      i(0, "cung", "Cơm cúng ông bà buổi sáng", { time: "08:00" }),
      i(3, "cung", "Cúng tiễn ông bà (mùng 4 hoặc 5)"),
    ],
    nam: [
      i(-5, "nau", "Gói bánh tét nhân chuối hoặc đậu"),
      i(-4, "nau", "Muối dưa cải, củ kiệu; kho thịt nước dừa"),
      i(
        -3,
        "mua",
        "Mua mai vàng, vạn thọ; chuẩn bị mâm ngũ quả “cầu dừa đủ xoài”",
      ),
      i(-1, "cung", "Cúng rước ông bà chiều 30", { time: "16:00" }),
      i(0, "nau", "Cúng mặn: thịt kho, canh khổ qua, dưa giá", {
        wholeClan: true,
      }),
      i(1, "cung", "Cúng mùng 2 hoặc 3, rồi đi chúc Tết"),
    ],
  },
};

const GIO: OccasionTemplate = {
  kind: "gio",
  label: KIND_LABEL.gio,
  regional: false,
  items: [
    i(-14, "khac", "Báo giỗ, chốt người về và số mâm"),
    i(-10, "khac", "Phân công: người nấu, người đi chợ, người đón khách"),
    i(-7, "cung", "Dọn dẹp, lau bàn thờ, bày di ảnh, đồ thờ"),
    i(
      -3,
      "mua",
      "Đi chợ: thịt, cá, rau, gạo nếp, hoa, trái cây, hương, vàng mã",
    ),
    i(-1, "nau", "Sơ chế, nấu món chuẩn bị trước (giò, xôi, chè)"),
    i(-1, "cung", "Cúng tiền (hôm trước giỗ)", { note: "Một số nhà làm." }),
    i(0, "nau", "Nấu cỗ, bày mâm cúng", { time: "07:00" }),
    i(0, "cung", "Lễ cúng chính, cả họ dâng hương", {
      time: "11:00",
      wholeClan: true,
    }),
    i(0, "khac", "Dọn dẹp, chia lộc, tiễn khách, ghi sổ người về"),
    i(1, "khac", "Cảm ơn, chia lại phần cho người ở xa"),
  ],
};

const THANH_MINH: OccasionTemplate = {
  kind: "thanh_minh",
  label: KIND_LABEL.thanh_minh,
  regional: false,
  items: [
    i(-7, "khac", "Chốt ngày giờ đi, báo cả họ, chốt người đi"),
    i(-5, "mua", "Mua dụng cụ: dao phát cỏ, găng tay, bao rác, nước, khăn"),
    i(-3, "mua", "Mua lễ: hương, hoa, trái cây, rượu, nước, vàng mã, xôi, gà"),
    i(-1, "khac", "Chuẩn bị xe cộ, phân đường đi, kiểm tra thời tiết"),
    i(0, "don_dep", "Dọn cỏ, sửa mộ, lau bia, thắp hương", {
      time: "07:00",
      wholeClan: true,
    }),
    i(0, "cung", "Khấn, chụp ảnh nhóm, ghi tình trạng mộ cần sửa"),
    i(1, "khac", "Tổng kết, ghi những mộ cần sửa vào mục Mộ phần"),
  ],
};

const VU_LAN: OccasionTemplate = {
  kind: "vu_lan",
  label: KIND_LABEL.vu_lan,
  regional: false,
  items: [
    i(-3, "mua", "Chuẩn bị mâm cỗ chay hoặc mặn, hoa, hương, trái cây"),
    i(-1, "mua", "Mua hoa hồng cài áo", { note: "Cho người còn mẹ, còn cha." }),
    i(0, "cung", "Cúng gia tiên, đi chùa (nếu có)"),
    i(0, "cung", "Cúng cô hồn chiều tối (miền Bắc)", {
      time: "17:30",
      note: "Cháo, bánh kẹo, tiền vàng.",
    }),
    i(0, "tham", "Gọi, thăm cha mẹ, ông bà"),
  ],
};

const TRUNG_THU: OccasionTemplate = {
  kind: "trung_thu",
  label: KIND_LABEL.trung_thu,
  regional: false,
  items: [
    i(-5, "mua", "Mua bánh, đèn, đồ chơi cho các cháu"),
    i(-1, "mua", "Mua trái cây, hoa quả bày mâm cỗ"),
    i(0, "cung", "Cúng ông bà, đặt mâm cỗ", { time: "18:00" }),
    i(0, "khac", "Phá cỗ, rước đèn cùng các cháu", {
      time: "19:30",
      wholeClan: true,
    }),
  ],
};

const NOEL: OccasionTemplate = {
  kind: "noel",
  label: KIND_LABEL.noel,
  regional: false,
  items: [
    i(-14, "khac", "Chốt kế hoạch gặp mặt, ai tham gia, ở đâu"),
    i(-10, "khac", "Bốc thăm tặng quà (Secret Santa) nếu cả nhà thích"),
    i(-7, "don_dep", "Trang trí nhà, dựng cây thông"),
    i(-3, "mua", "Mua quà, thiệp, bánh kẹo cho các cháu"),
    i(-1, "nau", "Chuẩn bị món cho bữa tối đêm Giáng sinh"),
    i(0, "khac", "Bữa tối sum họp, tặng quà, chụp ảnh gia đình", {
      time: "18:30",
      wholeClan: true,
    }),
    i(1, "don_dep", "Dọn dẹp, gửi ảnh cho người ở xa"),
  ],
};

const TUY_CHINH: OccasionTemplate = {
  kind: "tuy_chinh",
  label: KIND_LABEL.tuy_chinh,
  regional: false,
  items: [],
};

export const OCCASION_TEMPLATES: Record<OccasionKind, OccasionTemplate> = {
  tet: TET,
  gio: GIO,
  thanh_minh: THANH_MINH,
  vu_lan: VU_LAN,
  trung_thu: TRUNG_THU,
  noel: NOEL,
  tuy_chinh: TUY_CHINH,
};
export const OCCASION_KINDS = Object.keys(OCCASION_TEMPLATES) as OccasionKind[];

/** Danh sách việc của mẫu cho một miền (đã sắp theo mốc rồi giờ). */
export function templateItems(
  kind: OccasionKind,
  region?: Region | null,
): TemplateItem[] {
  const tpl = OCCASION_TEMPLATES[kind];
  const extra = tpl.regional && region ? (tpl.regionItems?.[region] ?? []) : [];
  return [...tpl.items, ...extra].sort(
    (a, b) =>
      a.offset - b.offset ||
      (a.time ?? "00:00").localeCompare(b.time ?? "00:00"),
  );
}

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Ngày chính gợi ý (dương lịch, yyyy-mm-dd) cho dịp trong năm dương `year`; null = để người dùng tự chọn.
 * Tết: mùng 1 tháng Giêng; Vu Lan: 15/7 âm; Trung thu: 15/8 âm; Noel: 25/12; Thanh minh: 5/4 (xấp xỉ).
 */
export function defaultAnchor(kind: OccasionKind, year: number): string | null {
  const lunar = (m: number, d: number) =>
    lunarToSolarString({ year, month: m, day: d, isLeap: false });
  switch (kind) {
    case "tet":
      return lunar(1, 1);
    case "vu_lan":
      return lunar(7, 15);
    case "trung_thu":
      return lunar(8, 15);
    case "noel":
      return `${year}-12-25`;
    case "thanh_minh":
      return `${year}-04-05`;
    default:
      return null;
  }
}

export function defaultTitle(kind: OccasionKind, year: number): string {
  switch (kind) {
    case "tet":
      return `Tết ${year}`;
    case "gio":
      return `Giỗ ${year}`;
    case "thanh_minh":
      return `Thanh minh ${year}`;
    case "vu_lan":
      return `Rằm tháng 7 ${year}`;
    case "trung_thu":
      return `Trung thu ${year}`;
    case "noel":
      return `Noel ${year}`;
    default:
      return `Lịch ${year}`;
  }
}

/** Cộng `days` ngày vào yyyy-mm-dd (theo giờ địa phương, không lệch múi giờ). */
export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d + days);
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}

const WEEKDAY = [
  "Chủ nhật",
  "Thứ Hai",
  "Thứ Ba",
  "Thứ Tư",
  "Thứ Năm",
  "Thứ Sáu",
  "Thứ Bảy",
];

/** Nhãn ngắn của một "ngày" trong lịch, vd Tết: "23 Chạp", "Giao thừa", "Mùng 1"; dịp khác: "T-3 · 2/12". */
export function dayChip(
  kind: OccasionKind,
  anchor: string,
  offset: number,
): string {
  if (kind === "tet") {
    if (offset >= 0) return `Mùng ${offset + 1}`;
    if (offset === -1) return "Giao thừa";
    const l = solarStringToLunar(addDays(anchor, offset));
    if (l && l.month === 12) return `${l.day} Chạp`;
  }
  const d = addDays(anchor, offset);
  const [, m, dd] = d.split("-").map(Number);
  const rel =
    offset === 0 ? "Ngày chính" : offset < 0 ? `T${offset}` : `T+${offset}`;
  return `${rel} · ${dd}/${m}`;
}

/** Tiêu đề nhóm ngày: "Mùng 1 · Thứ Bảy 6/2". */
export function dayHeading(
  kind: OccasionKind,
  anchor: string,
  offset: number,
): string {
  const d = addDays(anchor, offset);
  const [y, m, dd] = d.split("-").map(Number);
  const wd = WEEKDAY[new Date(y, m - 1, dd).getDay()];
  const base = `${wd} ${dd}/${m}`;
  if (kind === "tet") {
    const chip = dayChip(kind, anchor, offset);
    // Nhãn tương đối ("T-30 · 7/1") đã chứa ngày dương: chỉ hiện thứ + ngày, tránh lặp.
    return /^T[-+]/.test(chip) ? base : `${chip} · ${base}`;
  }
  return base;
}
