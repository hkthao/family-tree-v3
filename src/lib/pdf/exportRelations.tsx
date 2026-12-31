import { pdf } from "@react-pdf/renderer";

import { RelationsPdf, type RelationsFanOptions } from "@/lib/pdf/RelationsPdf";
import type { ClanDetail } from "@/lib/queries/clan-detail";
import { getOrCreateShareLink } from "@/lib/queries/share-links";
import { makeCoverQrForLink } from "@/lib/pdf/coverQr";
import { fetchPhotoDataUris } from "@/lib/pdf/exportClanBook";
import { supabase } from "@/lib/supabase";
import type { RelationsReport } from "@/lib/relations";

const slug = (s: string): string =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^a-zA-Z0-9-_]+/g, "_")
    .replace(/^_+|_+$/g, "");

/** Dựng PDF "Tra cứu quan hệ" thành Blob (tách khỏi bước tải về để nơi khác dùng lại). */
export async function buildRelationsPdf(
  clan: ClanDetail,
  report: RelationsReport,
  fan?: RelationsFanOptions | null,
): Promise<{ blob: Blob; filename: string }> {
  // QR trang bìa → link gia phả công khai, như bìa Sổ. Lỗi (không tạo được link) thì bỏ QR.
  let coverQrDataUri: string | undefined;
  let shareToken: string | undefined;
  try {
    const link = await getOrCreateShareLink(clan.id, { kind: "tree" });
    shareToken = link.token;
    coverQrDataUri = await makeCoverQrForLink(window.location.origin, link);
  } catch {
    /* không có QR */
  }
  // Ảnh thẻ: chỉ tải của những người có mặt trong báo cáo; lỗi thì dùng ảnh mặc định, không chặn xuất PDF.
  let photos = new Map<string, string>();
  try {
    const ids = [...new Set(
      [report.focal, ...report.line, report.mother, ...report.spouses, ...report.siblings, ...report.fatherSiblings, ...report.motherSiblings, ...report.rows.map((r) => r.person)]
        .flatMap((p) => (p ? [p.id] : [])),
    )];
    // Chia lô để địa chỉ truy vấn không quá dài.
    const persons: { id: string; photo_path: string | null }[] = [];
    for (let i = 0; i < ids.length; i += 100) {
      const { data } = await supabase.from("persons").select("id, photo_path").in("id", ids.slice(i, i + 100));
      persons.push(...(data ?? []));
    }
    photos = await fetchPhotoDataUris(persons);
  } catch { /* không có ảnh */ }
  const blob = await pdf(
    <RelationsPdf
      clan={clan}
      report={report}
      genOffset={clan.generation_offset ?? 0}
      generatedAt={new Date()}
      coverQrDataUri={coverQrDataUri}
      photos={photos}
      shareToken={shareToken}
      shareOrigin={window.location.origin}
      fan={fan}
    />,
  ).toBlob();
  const today = new Date().toISOString().slice(0, 10);
  return {
    blob,
    filename: `quan-he_${slug(report.focal.full_name)}_${today}.pdf`,
  };
}

/** Dựng rồi tải về. Trả tên file để hiện trong thông báo. */
export async function downloadRelationsPdf(
  clan: ClanDetail,
  report: RelationsReport,
  fan?: RelationsFanOptions | null,
): Promise<{ filename: string; bytes: number }> {
  const { blob, filename } = await buildRelationsPdf(clan, report, fan);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return { filename, bytes: blob.size };
}
