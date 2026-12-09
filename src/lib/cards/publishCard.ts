import type { Json } from "@/lib/database.types";
import { supabase } from "@/lib/supabase";

const BUCKET = "card-shares";

/** Token url-safe 32 ký tự (giống share-links). */
export function makeShareToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export interface PublishKhoeInput {
  token: string;
  clanId: string;
  personId?: string | null;
  blob: Blob;
  /** Ảnh xem trước 1200×630 (JPEG) cho Zalo / Facebook; có thì og-khoe dùng thay ảnh thiệp gốc. */
  ogBlob?: Blob | null;
  title: string;
  subtitle?: string | null;
  /** Số ngày sống của link (tối đa 90 = 3 tháng). */
  ttlDays: number;
  /** Thiết kế đã dùng (JSON) để mở lại và sửa thiệp; chỉ thiệp chúc gửi một người cần. */
  design?: unknown;
  /** Thiệp chúc gửi một người: ghi người nhận / người gửi / lời chúc để trang nhận thiệp hiển thị. */
  greeting?: {
    toPersonId?: string | null;
    toName: string;
    fromName: string;
    message: string;
  };
}

/**
 * Lưu ảnh thiệp "khoe" vào bucket công khai + tạo/cập nhật row
 * card_shares để trang /khoe/:token hiển thị. Upsert theo token nên
 * chia sẻ lại (đổi mẫu/hạn) sẽ ghi đè đúng ảnh đó.
 */
export async function publishKhoeCard(input: PublishKhoeInput): Promise<{ id: string | null }> {
  const { data: auth } = await supabase.auth.getUser();
  const uid = auth.user?.id;
  if (!uid) throw new Error("Cần đăng nhập để tạo link khoe.");

  const path = `${input.clanId}/${input.token}.png`;
  const up = await supabase.storage
    .from(BUCKET)
    .upload(path, input.blob, { contentType: "image/png", upsert: true });
  if (up.error) throw new Error(up.error.message);

  // Ảnh OG là phần phụ: lỗi tải lên thì thiệp vẫn lưu (og-khoe rơi về ảnh thiệp gốc), không làm hỏng chia sẻ.
  let ogPath: string | null = null;
  if (input.ogBlob) {
    const p = `${input.clanId}/${input.token}-og.jpg`;
    const o = await supabase.storage.from(BUCKET).upload(p, input.ogBlob, { contentType: "image/jpeg", upsert: true });
    if (!o.error) ogPath = p;
  }

  const expiresAt = new Date(
    Date.now() + input.ttlDays * 86_400_000,
  ).toISOString();
  const { data: row, error } = await supabase.from("card_shares").upsert(
    {
      token: input.token,
      clan_id: input.clanId,
      person_id: input.personId ?? null,
      created_by: uid,
      image_path: path,
      og_image_path: ogPath,
      title: input.title,
      subtitle: input.subtitle ?? null,
      expires_at: expiresAt,
      ...(input.design !== undefined ? { design: input.design as Json } : {}),
      ...(input.greeting
        ? {
            kind: "greeting",
            to_person_id: input.greeting.toPersonId ?? null,
            to_name: input.greeting.toName,
            from_name: input.greeting.fromName,
            message: input.greeting.message,
          }
        : {}),
    },
    { onConflict: "token" },
  ).select("id").maybeSingle();
  if (error) throw new Error(error.message);
  return { id: (row as { id?: string } | null)?.id ?? null };
}

/** URL công khai của ảnh thẻ trong bucket card-shares. */
export function getPublicCardUrl(path: string): string {
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}
