/**
 * Cách gọi mở rộng cho một từ xưng hô: Hán–Việt (gia phả, văn tế), khẩu ngữ, tiếng Hoa gốc Triều
 * Châu (Tiều) và Khmer Nam Bộ (hai cái sau là phiên âm tham khảo).
 *
 * Chỉ ghi từ đã kiểm được; vai nào chưa chắc thì để trống, đừng đoán. Nguồn:
 * - Hán–Việt đời dưới theo Nhĩ Nhã (tử, tôn, tằng, huyền, lai, côn, nhưng, vân, nhĩ tôn).
 * - Tiều: nghiencuulichsu.com (vài tiếng Tiều đã Việt hoá), nongnghiephaingoai.com (Đỗ Chiêu Đức).
 * - Khmer: Tạp chí Ngôn ngữ số 6/2022, "Từ ngữ thân tộc tiếng Khmer Nam Bộ".
 */
import type { KinshipKind } from "@/lib/kinship";
import { splitTerm } from "@/lib/kinshipRegion";
import { roleOfTerm, type KinRoleId } from "@/lib/kinshipRoles";

export interface ExtendedTerms {
  hanViet?: string;
  khauNgu?: string;
  tieu?: string;
  khmer?: string;
}

type Table = Partial<Record<KinRoleId, ExtendedTerms>>;

/** Đúng cho mọi kiểu quan hệ. */
const COMMON: Table = {
  cha: {
    hanViet: "phụ, thân phụ",
    khauNgu: "tía, thầy",
    tieu: "a pa",
    khmer: "puk",
  },
  me: {
    hanViet: "mẫu, thân mẫu",
    khauNgu: "u, bu, bầm",
    tieu: "a má",
    khmer: "mae",
  },
  anh: { tieu: "hia", khmer: "bong" },
  chi: { tieu: "chế", khmer: "bong" },
  em_trai: { tieu: "tỉ", khmer: "p'oun" },
  em_gai: { tieu: "mùi", khmer: "p'oun" },
  bac: { hanViet: "bá phụ", khmer: "thôm" },
  chu: { hanViet: "thúc phụ", tieu: "a chệc", khmer: "pu" },
  co: { hanViet: "cô mẫu", khauNgu: "o", tieu: "a cô" },
  cau: {
    hanViet: "cữu phụ",
    tieu: "a củ",
    khmer: "thôm (anh của mẹ), pu (em của mẹ)",
  },
  di: { hanViet: "di mẫu", tieu: "a ý" },
  bac_gai: { hanViet: "bá mẫu" },
  thim: { hanViet: "thúc mẫu", khmer: "ming" },
  mo: { hanViet: "cữu mẫu" },
  ong_chu: { khmer: "ta pu" },
  chi_dau: { khmer: "bong thlay" },
  anh_re: { khmer: "bong thlay" },
  em_dau: { khmer: "p'oun thlay" },
  em_re: { khmer: "p'oun thlay" },
  con_dau: { khmer: "koon prasa" },
  con_re: { khmer: "koon prasa" },
};

/** Chỉ đúng khi là trực hệ: cùng từ "cụ ông", "cháu" ở bàng hệ lại có tên Hán–Việt khác. */
const DIRECT: Table = {
  ong_noi: { hanViet: "tổ phụ", tieu: "a coon", khmer: "ta" },
  ba_noi: {
    hanViet: "tổ mẫu",
    tieu: "a mắ (mắt bỏ t)",
    khmer: "yay",
  },
  ong_ngoai: { hanViet: "ngoại tổ phụ", khmer: "ta" },
  ba_ngoai: { hanViet: "ngoại tổ mẫu", khmer: "yay" },
  cu_ong: { hanViet: "tằng tổ phụ", khmer: "ta tuot" },
  cu_ba: { hanViet: "tằng tổ mẫu", khmer: "yay tuot" },
  ky_ong: { hanViet: "cao tổ phụ", khmer: "ta luot" },
  ky_ba: { hanViet: "cao tổ mẫu", khmer: "yay luot" },
  con_trai: { hanViet: "tử", khmer: "koon" },
  con_gai: { hanViet: "nữ", khmer: "koon" },
  chau_trai: { hanViet: "tôn", khmer: "chau" },
  chau_gai: { hanViet: "tôn nữ", khmer: "chau" },
  chat_trai: { hanViet: "tằng tôn", khmer: "chau tuot" },
  chat_gai: { hanViet: "tằng tôn nữ", khmer: "chau tuot" },
  chut_trai: { hanViet: "huyền tôn", khmer: "chau luot" },
  chut_gai: { hanViet: "huyền tôn nữ", khmer: "chau luot" },
  chit_trai: { hanViet: "lai tôn" },
  chit_gai: { hanViet: "lai tôn nữ" },
};

/** Con của anh chị em ruột. */
const NEPHEW: Table = {
  chau_trai: { hanViet: "điệt", khmer: "kmuôi" },
  chau_gai: { hanViet: "điệt nữ", khmer: "kmuôi" },
};

/** Đời 6–9 dưới mình chưa có tên thuần Việt thống nhất, nhưng có tên Hán–Việt. */
const FAR_DESCENDANTS: Record<string, string> = {
  "cháu đời thứ 6": "côn tôn",
  "cháu đời thứ 7": "nhưng tôn",
  "cháu đời thứ 8": "vân tôn",
  "cháu đời thứ 9": "nhĩ tôn",
};

export function extendedTerms(label: string, kind: KinshipKind): ExtendedTerms {
  if (kind === "direct_descendant" && FAR_DESCENDANTS[label])
    return { hanViet: FAR_DESCENDANTS[label] };
  const { suffix } = splitTerm(label);
  // "cha chồng", "anh vợ"… có tên riêng, không suy từ từ gốc.
  if (/ (chồng|vợ)/.test(suffix)) return {};
  const id = roleOfTerm(label);
  if (!id) return {};
  const found: ExtendedTerms = {
    ...COMMON[id],
    ...(kind === "direct_descendant" ? DIRECT[id] : undefined),
    ...(kind === "uncle_aunt" ? NEPHEW[id] : undefined),
  };
  // Anh em họ, chú bác họ gọi bằng tên Hán–Việt khác (đường, biểu…): không ghi.
  if (suffix.includes(" họ")) delete found.hanViet;
  return found;
}
