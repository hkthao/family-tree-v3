/** Từ xưng hô theo miền — tách khỏi lib/kinship.ts (file đó có bản sao cho edge function). */
export type KinshipRegion = "bac" | "trung" | "nam";

/**
 * Chỉ đổi những từ khác biệt phổ biến (cha/mẹ, và "o" cho cô ở miền Trung); mọi từ còn lại dùng chung.
 * Khớp NGUYÊN nhãn, nên "cùng cha", "cùng mẹ" trong anh chị em không bị đổi.
 */
const REGION_TERMS: Record<KinshipRegion, Record<string, string>> = {
  bac: { cha: "bố" },
  trung: { cha: "ba", mẹ: "mạ", cô: "o" },
  nam: { cha: "ba", mẹ: "má" },
};

export const regionalTerm = (label: string, region: KinshipRegion): string =>
  REGION_TERMS[region][label] ?? label;
