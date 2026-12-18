import { SITE_ORIGIN } from "@/lib/pageTitle";

/**
 * Ảnh dòng họ lịch sử là link ngoài (Wikimedia Commons, Pexels…). Một số là ảnh GỐC rất nặng (vài MB, có tệp ~10 MB) nên mở trang
 * chi tiết di sản / mộ phần tải rất chậm; lại thêm máy chủ Wikimedia không gửi Cache-Control, trình duyệt phải hỏi lại mỗi lần.
 * Hàm này đổi link tệp gốc Wikimedia sang bản thumbnail ngang `width` px (cùng tệp, nhẹ hơn 10–50 lần). Link khác giữ nguyên.
 */
const OWN_PRESETS = `${SITE_ORIGIN}/avatar-mau/`;

const WIKI_ORIGINAL = /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/([0-9a-f])\/([0-9a-f]{2})\/([^/?#]+\.(?:jpe?g|png|webp))$/i;

export function shrinkExternalImage(url: string | null | undefined, width = 960): string | null {
  if (!url) return null;
  if (url.startsWith(OWN_PRESETS)) return url.slice(SITE_ORIGIN.length);
  const m = WIKI_ORIGINAL.exec(url);
  if (!m) return url;
  return `https://upload.wikimedia.org/wikipedia/commons/thumb/${m[1]}/${m[2]}/${m[3]}/${width}px-${m[3]}`;
}
