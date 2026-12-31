import { makeQrDataUrl } from "@/lib/cards/exportCard";
import { shareLinkUrl } from "@/lib/shareUrls";
import { getOrCreateShareLink } from "@/lib/queries/share-links";
import type { ShareLinkRef } from "@/lib/shareUrls";

/**
 * QR trang bìa → link gia phả công khai (ai cũng xem được, không cần đăng nhập). Lỗi (vd không tạo được link) thì
 * trả undefined, sổ không có QR.
 */
export async function makeCoverQr(clanId: string, origin: string): Promise<string | undefined> {
  try {
    const link = await getOrCreateShareLink(clanId, { kind: "tree" });
    return await makeCoverQrForLink(origin, link);
  } catch {
    return undefined;
  }
}

export async function makeCoverQrForLink(origin: string, link: ShareLinkRef): Promise<string | undefined> {
  try {
    return (await makeQrDataUrl(shareLinkUrl(origin, link), "#00000000")) ?? undefined;
  } catch {
    return undefined;
  }
}
