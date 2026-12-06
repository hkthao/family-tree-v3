import { redactLiving, serializeGedcom, type GedcomVnTree, type Profile } from "gedcom-vn";

import { getClanBookData, type ClanBookData } from "@/lib/queries/clan-book";
import type { ClanDetail } from "@/lib/queries/clan-detail";

import { applyProvenance, fetchProvenance, type Provenance } from "./provenance";
import { clanBookToTree, type ToTreeWarning } from "./toTree";

export interface GedcomVnExportOptions {
  /** "7.0" (mặc định) hoặc "5.5.1" cho phần mềm cũ. */
  profile?: Profile;
  /** Ẩn người còn sống (SPEC §15). Nên bật khi gửi cho người ngoài dòng họ. */
  hideLiving?: boolean;
  /** Với hideLiving: coi người sinh trước năm này mà thiếu ngày mất là đã mất. */
  assumeDeceasedIfBornBefore?: number;
  /** Nguồn, trích dẫn, chức tước, trị vì (xem provenance.ts). Không truyền thì tệp không có các phần này. */
  provenance?: Provenance;
}

export interface GedcomVnExport {
  text: string;
  tree: GedcomVnTree;
  warnings: ToTreeWarning[];
}

/** Hàm thuần: dữ liệu đã tải → văn bản .ged. Tách riêng để test không cần DB. */
export function buildGedcomVn(
  clan: Pick<ClanDetail, "name" | "description">,
  data: ClanBookData,
  opts: GedcomVnExportOptions = {},
): GedcomVnExport {
  const base = clanBookToTree(clan, data);
  const warnings = base.warnings;
  const full = opts.provenance ? applyProvenance(base.tree, data, opts.provenance) : base.tree;
  const tree = opts.hideLiving
    ? redactLiving(full, { assumeDeceasedIfBornBefore: opts.assumeDeceasedIfBornBefore })
    : full;
  const text = serializeGedcom(tree, {
    profile: opts.profile ?? "7.0",
    generator: { name: "Dong Ho Viet" },
  });
  return { text, tree, warnings };
}

function safeFileName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^a-zA-Z0-9-_]/g, "_");
}

/** Tải dữ liệu dòng họ, dựng GEDCOM-VN và kích hoạt tải xuống ở trình duyệt. */
export async function downloadClanGedcomVn(
  clan: ClanDetail,
  opts: GedcomVnExportOptions = {},
): Promise<{ filename: string; bytes: number; warnings: ToTreeWarning[] }> {
  const [data, provenance] = await Promise.all([getClanBookData(clan.id), fetchProvenance(clan.id)]);
  const { text, warnings } = buildGedcomVn(clan, data, { ...opts, provenance });
  const today = new Date().toISOString().slice(0, 10);
  const filename = `gia-pha_${safeFileName(clan.name)}_${today}${opts.hideLiving ? "_an-nguoi-song" : ""}.ged`;
  const blob = new Blob([text], { type: "application/x-gedcom;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return { filename, bytes: blob.size, warnings };
}
