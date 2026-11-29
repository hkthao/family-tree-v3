import { supabase } from "@/lib/supabase";
import { isExternalPhoto } from "@/lib/photoUpload";

/**
 * Tải một ảnh thành Blob để nhúng vào PDF. Ảnh trong bucket (URL đã ký) và site có CORS tải thẳng được; ảnh link ngoài của
 * site không gửi CORS (cổng thông tin, báo…) thì trình duyệt chặn → nhờ Edge Function `image-proxy` tải hộ (cần đăng nhập).
 * Trả null khi cả hai cách đều không được (nơi gọi bỏ ảnh, dùng ảnh mặc định) — một ảnh hỏng không làm hỏng cả bản xuất.
 */
export async function fetchImageBlob(url: string, external = isExternalPhoto(url)): Promise<Blob | null> {
  try {
    const res = await fetch(url);
    if (res.ok) {
      const b = await res.blob();
      if (b.type.startsWith("image/")) return b;
    }
  } catch {
    /* CORS / mạng — thử qua proxy bên dưới nếu là ảnh link ngoài */
  }
  if (!external) return null;
  try {
    const { data, error } = await supabase.functions.invoke("image-proxy", { body: { url } });
    if (error || !data) return null;
    return data instanceof Blob ? data : null;
  } catch {
    return null;
  }
}
