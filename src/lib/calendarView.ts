/**
 * Phần tính toán thuần cho giao diện lịch (thẻ "Tờ lịch ngày", lưới tháng, đổi ngày): con giáp của ngày, giờ can chi,
 * màu theo thứ, câu ca dao / tục ngữ trong ngày, nhãn lễ ngắn cho ô lịch, đổi âm → dương có kiểm tra.
 */
import { describeDay, type DayInfo } from "@/lib/almanac";
import {
  getCanChiForSolarDate,
  lunarToSolarString,
  solarStringToLunar,
} from "@/lib/lunarDate";

export const CHI_NAMES = [
  "Tý", "Sửu", "Dần", "Mão", "Thìn", "Tỵ",
  "Ngọ", "Mùi", "Thân", "Dậu", "Tuất", "Hợi",
] as const;
export const CAN_NAMES = [
  "Giáp", "Ất", "Bính", "Đinh", "Mậu", "Kỷ", "Canh", "Tân", "Nhâm", "Quý",
] as const;
const ANIMALS = [
  "Chuột", "Trâu", "Hổ", "Mèo", "Rồng", "Rắn",
  "Ngựa", "Dê", "Khỉ", "Gà", "Chó", "Heo",
];

/** "Tân Dậu" → { chi: "Dậu", animal: "Gà" }. */
export function chiOfCanChi(canChi: string): { chi: string; animal: string } | null {
  const chi = canChi.trim().split(/\s+/).pop() ?? "";
  const i = CHI_NAMES.indexOf(chi as (typeof CHI_NAMES)[number]);
  return i < 0 ? null : { chi, animal: ANIMALS[i] };
}

/** Giờ can chi của một giờ trong ngày (0–23) theo can của ngày: "Quý Tỵ". Giờ Tý 23h–1h. */
export function hourCanChi(dayCanChi: string, hour: number): { name: string; chi: string } | null {
  const can = CAN_NAMES.indexOf(dayCanChi.trim().split(/\s+/)[0] as (typeof CAN_NAMES)[number]);
  if (can < 0 || !Number.isFinite(hour)) return null;
  const chiIdx = Math.floor((((Math.floor(hour) % 24) + 24) % 24 + 1) / 2) % 12;
  return {
    name: `${CAN_NAMES[(can * 2 + chiIdx) % 10]} ${CHI_NAMES[chiIdx]}`,
    chi: CHI_NAMES[chiIdx],
  };
}

/** Giờ đó (theo tên chi) có phải giờ hoàng đạo của ngày không. */
export function isGoodHourChi(info: Pick<DayInfo, "aus">, chi: string): boolean {
  return info.aus.goodHours.some((h) => h.split(" (")[0] === chi);
}

/** Màu chữ số ngày theo thứ (0 = Chủ nhật): Chủ nhật đỏ, Thứ bảy xanh lam, các thứ khác mỗi thứ một sắc. */
export const WEEKDAY_TONE: Record<number, { text: string; chip: string }> = {
  0: { text: "text-red-600 dark:text-red-400", chip: "bg-red-600 text-white" },
  1: { text: "text-amber-700 dark:text-amber-400", chip: "bg-amber-700 text-white" },
  2: { text: "text-emerald-700 dark:text-emerald-400", chip: "bg-emerald-700 text-white" },
  3: { text: "text-teal-700 dark:text-teal-400", chip: "bg-teal-700 text-white" },
  4: { text: "text-purple-700 dark:text-purple-400", chip: "bg-purple-700 text-white" },
  5: { text: "text-orange-700 dark:text-orange-400", chip: "bg-orange-700 text-white" },
  6: { text: "text-blue-700 dark:text-blue-400", chip: "bg-blue-700 text-white" },
};

export interface DayQuote {
  text: string;
  kind: "Ca dao" | "Tục ngữ";
}

/** Ca dao, tục ngữ dân gian (không có tác giả); mỗi ngày một câu, lặp lại theo vòng. */
export const QUOTES: DayQuote[] = [
  { kind: "Ca dao", text: "Bầu ơi thương lấy bí cùng,\nTuy rằng khác giống nhưng chung một giàn." },
  { kind: "Ca dao", text: "Công cha như núi Thái Sơn,\nNghĩa mẹ như nước trong nguồn chảy ra." },
  { kind: "Ca dao", text: "Anh em như thể tay chân,\nRách lành đùm bọc, dở hay đỡ đần." },
  { kind: "Ca dao", text: "Một cây làm chẳng nên non,\nBa cây chụm lại nên hòn núi cao." },
  { kind: "Ca dao", text: "Lời nói chẳng mất tiền mua,\nLựa lời mà nói cho vừa lòng nhau." },
  { kind: "Ca dao", text: "Dù ai đi ngược về xuôi,\nNhớ ngày giỗ Tổ mùng mười tháng Ba." },
  { kind: "Tục ngữ", text: "Uống nước nhớ nguồn." },
  { kind: "Tục ngữ", text: "Ăn quả nhớ kẻ trồng cây." },
  { kind: "Tục ngữ", text: "Lá lành đùm lá rách." },
  { kind: "Tục ngữ", text: "Thương người như thể thương thân." },
  { kind: "Tục ngữ", text: "Gần mực thì đen, gần đèn thì sáng." },
  { kind: "Tục ngữ", text: "Có công mài sắt, có ngày nên kim." },
  { kind: "Tục ngữ", text: "Học ăn, học nói, học gói, học mở." },
  { kind: "Tục ngữ", text: "Một điều nhịn, chín điều lành." },
  { kind: "Tục ngữ", text: "Đói cho sạch, rách cho thơm." },
  { kind: "Tục ngữ", text: "Tốt gỗ hơn tốt nước sơn." },
  { kind: "Tục ngữ", text: "Tre già măng mọc." },
  { kind: "Tục ngữ", text: "Chị ngã em nâng." },
  { kind: "Tục ngữ", text: "Con hơn cha là nhà có phúc." },
  { kind: "Tục ngữ", text: "Một giọt máu đào hơn ao nước lã." },
  { kind: "Tục ngữ", text: "Máu chảy ruột mềm." },
  { kind: "Tục ngữ", text: "Ăn cây nào rào cây nấy." },
  { kind: "Tục ngữ", text: "Có chí thì nên." },
  { kind: "Tục ngữ", text: "Thất bại là mẹ thành công." },
  { kind: "Tục ngữ", text: "Kiến tha lâu cũng đầy tổ." },
  { kind: "Tục ngữ", text: "Nước chảy đá mòn." },
  { kind: "Tục ngữ", text: "Người sống đống vàng." },
  { kind: "Tục ngữ", text: "Còn người còn của." },
  { kind: "Tục ngữ", text: "Ở hiền gặp lành." },
  { kind: "Tục ngữ", text: "Gieo gió gặt bão." },
  { kind: "Tục ngữ", text: "Chung lưng đấu cật." },
  { kind: "Tục ngữ", text: "Môi hở răng lạnh." },
  { kind: "Tục ngữ", text: "Lời chào cao hơn mâm cỗ." },
  { kind: "Tục ngữ", text: "Muốn biết phải hỏi, muốn giỏi phải học." },
  { kind: "Tục ngữ", text: "Tiên học lễ, hậu học văn." },
  { kind: "Tục ngữ", text: "Đi một ngày đàng, học một sàng khôn." },
  { kind: "Tục ngữ", text: "Giấy rách phải giữ lấy lề." },
  { kind: "Tục ngữ", text: "Chim có tổ, người có tông." },
  { kind: "Tục ngữ", text: "Cây có cội, nước có nguồn." },
  { kind: "Tục ngữ", text: "Không thầy đố mày làm nên." },
  { kind: "Ca dao", text: "Thuận vợ thuận chồng,\nTát biển Đông cũng cạn." },
];

/** Số ngày kể từ 1970-01-01 của một ngày yyyy-mm-dd (theo UTC, không lệch giờ địa phương). */
export function dayNumber(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

/** Câu của ngày: cùng ngày thì luôn cùng câu, ngày liền nhau là hai câu khác nhau. */
export function quoteOfDay(iso: string): DayQuote {
  const n = dayNumber(iso);
  return QUOTES[((n % QUOTES.length) + QUOTES.length) % QUOTES.length];
}

/** Nhãn lễ rất ngắn cho ô lịch (ô chỉ rộng ~45px). Lễ không có trong bảng thì rút từ tên. */
const FESTIVAL_SHORT: Record<string, string> = {
  "giao-thua": "Giao Thừa",
  "tet-mung-1": "M.1 Tết",
  "tet-mung-2": "M.2 Tết",
  "tet-mung-3": "M.3 Tết",
  "nguyen-tieu": "Rằm 15/1",
  "han-thuc": "Hàn Thực",
  "gio-to-hung-vuong": "Giỗ Tổ",
  "phat-dan": "Phật Đản",
  "doan-ngo": "Đoan Ngọ",
  "vu-lan": "Vu Lan",
  "trung-thu": "Trung Thu",
  "trung-cuu": "Trùng Cửu",
  "trung-thap": "Trùng Thập",
  "ong-cong-ong-tao": "Ông Táo",
  "tet-duong-lich": "Tết DL",
  "giai-phong": "30/4",
  "quoc-te-lao-dong": "1/5",
  "quoc-khanh": "Quốc khánh",
};
export function festivalShort(key: string, name: string): string {
  return FESTIVAL_SHORT[key] ?? name.split("·").pop()!.trim();
}

/** Năm can chi của năm âm lịch chứa giữa năm dương `y` ("Đinh Mùi"), để ghi cạnh ô chọn năm. */
export function yearCanChi(y: number): string {
  return getCanChiForSolarDate(`${y}-06-15`)?.year ?? "";
}

/**
 * Âm → dương có kiểm tra: ngày âm không có thật (vd 30 của tháng thiếu, tháng nhuận không tồn tại) bị từ chối thay vì
 * lặng lẽ ra một ngày khác. Quy ngược lại ngày dương rồi so với đầu vào.
 */
export function lunarToSolarChecked(input: {
  day: number;
  month: number;
  year: number;
  isLeap: boolean;
}): string | null {
  if (
    !Number.isInteger(input.day) || !Number.isInteger(input.month) || !Number.isInteger(input.year) ||
    input.day < 1 || input.day > 30 || input.month < 1 || input.month > 12 ||
    input.year < 1900 || input.year > 2100
  ) {
    return null;
  }
  let iso: string | null = null;
  try {
    iso = lunarToSolarString(input);
  } catch {
    return null;
  }
  if (!iso) return null;
  const back = solarStringToLunar(iso);
  if (
    !back || back.day !== input.day || back.month !== input.month ||
    back.year !== input.year || back.isLeap !== input.isLeap
  ) {
    return null;
  }
  return iso;
}

export { describeDay };
