/** Từ xưng hô theo miền — tách khỏi lib/kinship.ts (file đó có bản sao cho edge function). */
export type KinshipRegion = "bac" | "trung" | "nam";

/**
 * Chỉ đổi những từ khác biệt phổ biến (cha/mẹ, "o" cho cô ở miền Trung, cố / sơ thay cho cụ / kỵ
 * ở miền Trung và Nam); mọi từ còn lại dùng chung. Khớp nguyên phần chính (xem splitTerm),
 * nên "cùng cha", "cùng mẹ" trong anh chị em không bị đổi.
 */
const SOUTHERN: Record<string, string> = {
  "cụ ông": "ông cố",
  "cụ bà": "bà cố",
  "kỵ ông": "ông sơ",
  "kỵ bà": "bà sơ",
};

const REGION_TERMS: Record<KinshipRegion, Record<string, string>> = {
  bac: { cha: "bố" },
  trung: { ...SOUTHERN, cha: "ba", mẹ: "mạ", cô: "o", "bà cô": "bà o" },
  nam: { ...SOUTHERN, cha: "ba", mẹ: "má" },
};

/** Tách đuôi bổ nghĩa ("họ", "ruột", "chồng"…) khỏi từ xưng hô: "anh ruột vợ" → "anh" + " ruột vợ". */
export function splitTerm(label: string): { base: string; suffix: string } {
  let base = label;
  for (;;) {
    const m = /^(.+?) (ruột|cùng cha|cùng mẹ|họ|chồng|vợ)$/.exec(base);
    if (!m) return { base, suffix: label.slice(base.length) };
    base = m[1];
  }
}

export function regionalTerm(label: string, region: KinshipRegion): string {
  const { base, suffix } = splitTerm(label);
  const term = REGION_TERMS[region][base];
  return term ? term + suffix : label;
}

/**
 * Một dòng gọn cho chỗ hẹp (tooltip): từ chung, kèm cách nói miền nào khác nó.
 * `names` là tên miền đã dịch.
 */
export function termWithRegions(
  label: string,
  names: Record<KinshipRegion, string>,
): string {
  const byTerm = new Map<string, string[]>();
  for (const region of ["bac", "trung", "nam"] as const) {
    const term = regionalTerm(label, region);
    if (term !== label)
      byTerm.set(term, [...(byTerm.get(term) ?? []), names[region]]);
  }
  if (!byTerm.size) return label;
  const variants = [...byTerm].map(([term, at]) => `${at.join(", ")}: ${term}`);
  return `${label} (${variants.join("; ")})`;
}
