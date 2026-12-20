/**
 * "Vai chuẩn": computeKinship tính vai một lần và trả ra từ chuẩn; ở đây quy từ đó về một mã vai cố định
 * để sau này đổi từ hiển thị hay gắn thêm tên Hán–Việt mà không phải tính lại.
 */
import { splitTerm } from "@/lib/kinshipRegion";

export type KinRoleGroup = "tren" | "ngang" | "duoi" | "bang_he" | "hon_nhan";

/** [mã vai, từ chuẩn, nhóm]. Mã là tên cố định của vai, đừng đổi. */
export const KIN_ROLES = [
  ["cha", "cha", "tren"],
  ["me", "mẹ", "tren"],
  ["ong_noi", "ông nội", "tren"],
  ["ba_noi", "bà nội", "tren"],
  ["ong_ngoai", "ông ngoại", "tren"],
  ["ba_ngoai", "bà ngoại", "tren"],
  ["cu_ong", "cụ ông", "tren"],
  ["cu_ba", "cụ bà", "tren"],
  ["ky_ong", "kỵ ông", "tren"],
  ["ky_ba", "kỵ bà", "tren"],
  ["anh", "anh", "ngang"],
  ["chi", "chị", "ngang"],
  ["em_trai", "em trai", "ngang"],
  ["em_gai", "em gái", "ngang"],
  ["con_trai", "con trai", "duoi"],
  ["con_gai", "con gái", "duoi"],
  ["chau_trai", "cháu trai", "duoi"],
  ["chau_gai", "cháu gái", "duoi"],
  ["chat_trai", "chắt trai", "duoi"],
  ["chat_gai", "chắt gái", "duoi"],
  ["chut_trai", "chút trai", "duoi"],
  ["chut_gai", "chút gái", "duoi"],
  ["chit_trai", "chít trai", "duoi"],
  ["chit_gai", "chít gái", "duoi"],
  ["bac", "bác", "bang_he"],
  ["chu", "chú", "bang_he"],
  ["co", "cô", "bang_he"],
  ["cau", "cậu", "bang_he"],
  ["di", "dì", "bang_he"],
  ["ong_bac", "ông bác", "bang_he"],
  ["ong_chu", "ông chú", "bang_he"],
  ["ba_co", "bà cô", "bang_he"],
  ["ong_cau", "ông cậu", "bang_he"],
  ["ba_di", "bà dì", "bang_he"],
  ["vo", "vợ", "hon_nhan"],
  ["chong", "chồng", "hon_nhan"],
  ["bac_gai", "bác gái", "hon_nhan"],
  ["thim", "thím", "hon_nhan"],
  ["mo", "mợ", "hon_nhan"],
  ["duong", "dượng", "hon_nhan"],
  ["ba_bac", "bà bác", "hon_nhan"],
  ["ba_thim", "bà thím", "hon_nhan"],
  ["ba_mo", "bà mợ", "hon_nhan"],
  ["ong_duong", "ông dượng", "hon_nhan"],
  ["me_ke", "mẹ kế", "hon_nhan"],
  ["con_dau", "con dâu", "hon_nhan"],
  ["con_re", "con rể", "hon_nhan"],
  ["chau_dau", "cháu dâu", "hon_nhan"],
  ["chau_re", "cháu rể", "hon_nhan"],
  ["chi_dau", "chị dâu", "hon_nhan"],
  ["anh_re", "anh rể", "hon_nhan"],
  ["em_dau", "em dâu", "hon_nhan"],
  ["em_re", "em rể", "hon_nhan"],
] as const satisfies readonly (readonly [string, string, KinRoleGroup])[];

export type KinRoleId = (typeof KIN_ROLES)[number][0];

const ID_BY_TERM = new Map<string, KinRoleId>(
  KIN_ROLES.map(([id, term]) => [term, id]),
);

/** Mã vai của một từ xưng hô (bỏ đuôi "họ", "ruột", "chồng"…). null: vai không tùy chỉnh. */
export function roleOfTerm(label: string): KinRoleId | null {
  return ID_BY_TERM.get(splitTerm(label).base) ?? null;
}
