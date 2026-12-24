// Chữ trả về của get_kinship: cùng nguồn từ ngữ với màn Xưng hô trong app (ba miền + cách gọi mở rộng).
import type { KinshipResult } from "@/lib/kinship";
import { extendedTerms, type ExtendedTerms } from "@/lib/kinshipExtended";
import { regionalTerm } from "@/lib/kinshipRegion";

const EXTENDED: [keyof ExtendedTerms, string][] = [
  ["hanViet", "Hán–Việt"],
  ["khauNgu", "khẩu ngữ"],
  ["tieu", "tiếng Tiều"],
  ["khmer", "tiếng Khmer"],
];

export function kinshipText(aName: string, bName: string, r: KinshipResult): string {
  const lines: string[] = [];
  const said = r.kind !== "same" && r.kind !== "unrelated";
  for (const [from, to, term] of [
    [aName, bName, r.aCallsB],
    [bName, aName, r.bCallsA],
  ]) {
    lines.push(`${from} gọi ${to} là: ${term}`);
    if (!said) continue;
    const [bac, trung, nam] = (["bac", "trung", "nam"] as const).map((g) => regionalTerm(term, g));
    if (bac !== trung || bac !== nam) lines.push(`  Miền Bắc: ${bac} · Miền Trung: ${trung} · Miền Nam: ${nam}`);
    const x = extendedTerms(term, r.kind);
    const more = EXTENDED.filter(([k]) => x[k]).map(([k, label]) => `${label}: ${x[k]}`);
    if (more.length) lines.push(`  Cách gọi khác: ${more.join("; ")}`);
  }
  lines.push(`Giải thích: ${r.reason}`);
  if (lines.some((l) => /tiếng (Tiều|Khmer):/.test(l)))
    lines.push("Tiếng Tiều và Khmer là phiên âm tham khảo, mỗi nhà có thể gọi khác.");
  return lines.join("\n");
}
