import { supabase } from "@/lib/supabase";
import { isExternalPhoto } from "@/lib/photoUpload";

/**
 * Tải một ảnh thành Blob để nhúng vào PDF. Ảnh trong bucket (URL đã ký) và site có CORS tải thẳng được; ảnh link ngoài của
 * site không gửi CORS (cổng thông tin, báo…) thì trình duyệt chặn → nhờ Edge Function `image-proxy` tải hộ (cần đăng nhập).
 * Trả null khi cả hai cách đều không được (nơi gọi bỏ ảnh, dùng ảnh mặc định) — một ảnh hỏng không làm hỏng cả bản xuất.
 */
/**
 * @react-pdf chỉ đọc JPG / PNG: ảnh WebP, AVIF, GIF… (hay gặp ở ảnh báo chí, Wikimedia) làm thẻ trắng trơn. Đổi sang JPG
 * và thu nhỏ ảnh quá lớn cho nhẹ file; không đổi được thì giữ nguyên.
 */
async function toPdfImage(b: Blob): Promise<Blob> {
  const ok = b.type === "image/jpeg" || b.type === "image/png";
  try {
    const bmp = await createImageBitmap(b);
    const MAX = 1600;
    const scale = Math.min(1, MAX / Math.max(bmp.width, bmp.height));
    if (ok && scale === 1) {
      bmp.close();
      return b;
    }
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bmp.width * scale));
    canvas.height = Math.max(1, Math.round(bmp.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return b;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    const out = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
    return out ?? b;
  } catch {
    return b;
  }
}

export async function fetchImageBlob(url: string, external = isExternalPhoto(url)): Promise<Blob | null> {
  try {
    const res = await fetch(url);
    if (res.ok) {
      const b = await res.blob();
      if (b.type.startsWith("image/")) return toPdfImage(b);
    }
  } catch {
    /* CORS / mạng — thử qua proxy bên dưới nếu là ảnh link ngoài */
  }
  if (!external) return null;
  try {
    const { data, error } = await supabase.functions.invoke("image-proxy", { body: { url } });
    if (error || !data) return null;
    return data instanceof Blob && data.type.startsWith("image/") ? toPdfImage(data) : null;
  } catch {
    return null;
  }
}
