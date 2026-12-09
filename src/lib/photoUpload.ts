import imageCompression from "browser-image-compression";

import { shrinkExternalImage } from "@/lib/imageUrl";
import { supabase } from "@/lib/supabase";

/**
 * Person-photo upload pipeline.
 *
 * Storage layout: `person-photos/{clan_id}/{person_id}.jpg` — a single
 * file per person, always JPEG, always overwrite. That gives us
 * automatic dedupe (no orphaned files when a user re-uploads) and a
 * stable `photo_path` we can cache.
 *
 * Compression targets: ≤ 512×512, ≤ 80 KB, quality 0.8. At ~80 KB per
 * photo a 1 GB project bucket fits ~12 000 avatars — enough for tens
 * of clans.
 */

const BUCKET = "person-photos";
const MAX_DIMENSION = 512;
const TARGET_BYTES = 80 * 1024;

export interface UploadResult {
  /** Storage path (also written to persons.photo_path). */
  path: string;
  /** Compressed file size in bytes — useful for the success toast. */
  bytes: number;
}

/**
 * Compress an image (resize + JPEG re-encode) and upload to the
 * person's storage slot. Returns the persisted storage path on
 * success.
 *
 * Caller is responsible for updating `persons.photo_path = result.path`
 * — done separately so the storage upload + DB write can be wrapped in
 * a single mutation.
 *
 * `onProgress` is called with two phases so the UI can show a smooth
 * 0–100 bar across both compress + upload: `phase` is "compress" while
 * browser-image-compression runs (it reports its own 0–100), then
 * "upload" once we hand the bytes to Supabase storage.
 */
export interface UploadProgress {
  phase: "compress" | "upload";
  /** 0–100. During the upload phase Supabase doesn't stream progress, so
   *  this just toggles 0 → 100 on start/finish. */
  percent: number;
}

export async function uploadPersonPhoto(
  clanId: string,
  personId: string,
  file: File,
  onProgress?: (p: UploadProgress) => void,
): Promise<UploadResult> {
  if (!file.type.startsWith("image/")) {
    throw new Error("File phải là ảnh (JPG / PNG / WebP / HEIC)");
  }

  onProgress?.({ phase: "compress", percent: 0 });
  const compressed = await imageCompression(file, {
    maxSizeMB: TARGET_BYTES / 1024 / 1024,
    maxWidthOrHeight: MAX_DIMENSION,
    useWebWorker: true,
    initialQuality: 0.8,
    fileType: "image/jpeg",
    onProgress: (percent: number) => {
      onProgress?.({ phase: "compress", percent });
    },
  });

  onProgress?.({ phase: "upload", percent: 0 });
  const path = `${clanId}/${personId}.jpg`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, compressed, {
      cacheControl: "3600",
      upsert: true,
      contentType: "image/jpeg",
    });
  if (error) throw new Error(`upload: ${error.message}`);
  onProgress?.({ phase: "upload", percent: 100 });

  return { path, bytes: compressed.size };
}

/**
 * Upload one photo of a resting place (mộ / tro cốt). Reuses the same
 * private `person-photos` bucket — storage RLS only checks
 * `foldername[1] = clan_id`, so a path that still starts with the clan
 * id is governed by the same member-read / editor-write policies.
 *
 * Path: `{clanId}/graves/{restingPlaceId}/{uuid}.jpg`. Unlike avatars a
 * resting place can have many photos (toàn cảnh, bia, khu), so each gets
 * a unique name instead of overwriting. Allows a larger size than
 * avatars since these are documentary shots.
 *
 * Returns the storage path — caller inserts it into resting_place_photos.
 */
export async function uploadRestingPlacePhoto(
  clanId: string,
  restingPlaceId: string,
  file: File,
  onProgress?: (p: UploadProgress) => void,
): Promise<UploadResult> {
  if (!file.type.startsWith("image/")) {
    throw new Error("File phải là ảnh (JPG / PNG / WebP / HEIC)");
  }
  onProgress?.({ phase: "compress", percent: 0 });
  const compressed = await imageCompression(file, {
    maxSizeMB: 0.25,
    maxWidthOrHeight: 1280,
    useWebWorker: true,
    initialQuality: 0.8,
    fileType: "image/jpeg",
    onProgress: (percent: number) => onProgress?.({ phase: "compress", percent }),
  });
  onProgress?.({ phase: "upload", percent: 0 });
  const path = `${clanId}/graves/${restingPlaceId}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, compressed, {
      cacheControl: "3600",
      upsert: false,
      contentType: "image/jpeg",
    });
  if (error) throw new Error(`upload: ${error.message}`);
  onProgress?.({ phase: "upload", percent: 100 });
  return { path, bytes: compressed.size };
}

/**
 * Upload one mosaic tile (mảnh ảnh ghép). Cắt vuông giữa ảnh rồi nén rất
 * nhỏ — mảnh chỉ hiển thị cỡ ô lưới nên 360×360 / ≤35 KB là đủ nét, tiết
 * kiệm storage VPS. Path `{clanId}/mosaic/{userId}/{uuid}.jpg`: đoạn thứ 3 là
 * user id để policy storage cho thành viên (kể cả viewer) tự up/xoá ảnh mình.
 */
export async function uploadMosaicPhoto(
  clanId: string,
  userId: string,
  file: File,
  onProgress?: (p: UploadProgress) => void,
): Promise<UploadResult> {
  if (!file.type.startsWith("image/")) {
    throw new Error("File phải là ảnh (JPG / PNG / WebP / HEIC)");
  }
  onProgress?.({ phase: "compress", percent: 0 });
  const squared = await cropSquare(file, 480);
  const compressed = await imageCompression(squared, {
    maxSizeMB: 0.035,
    maxWidthOrHeight: 360,
    useWebWorker: true,
    initialQuality: 0.8,
    fileType: "image/jpeg",
    onProgress: (percent: number) => onProgress?.({ phase: "compress", percent }),
  });
  onProgress?.({ phase: "upload", percent: 0 });
  const path = `${clanId}/mosaic/${userId}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, compressed, {
      cacheControl: "3600",
      upsert: false,
      contentType: "image/jpeg",
    });
  if (error) throw new Error(`upload: ${error.message}`);
  onProgress?.({ phase: "upload", percent: 100 });
  return { path, bytes: compressed.size };
}

/** Cắt vuông chính giữa ảnh (cover) về `size` px; trả JPEG. */
async function cropSquare(file: File, size: number): Promise<File> {
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height);
  const out = Math.min(size, side);
  const canvas = document.createElement("canvas");
  canvas.width = out;
  canvas.height = out;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Trình duyệt không hỗ trợ xử lý ảnh");
  ctx.drawImage(
    bmp,
    (bmp.width - side) / 2,
    (bmp.height - side) / 2,
    side,
    side,
    0,
    0,
    out,
    out,
  );
  bmp.close();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.9));
  if (!blob) throw new Error("Không xử lý được ảnh");
  return new File([blob], "tile.jpg", { type: "image/jpeg" });
}

/**
 * Upload one photo of a heritage item (di sản: từ đường, sắc phong…).
 * Same private `person-photos` bucket, path
 * `{clanId}/heritage/{itemId}/{uuid}.jpg`. Tight compression (≤250 KB /
 * 1280px) — VPS storage is limited, and these are mostly documentary
 * shots (hoành phi, gia phả cũ) that stay legible at this size.
 *
 * Returns the storage path + byte size — caller inserts into heritage_media.
 */
export async function uploadHeritagePhoto(
  clanId: string,
  itemId: string,
  file: File,
  onProgress?: (p: UploadProgress) => void,
): Promise<UploadResult> {
  if (!file.type.startsWith("image/")) {
    throw new Error("File phải là ảnh (JPG / PNG / WebP / HEIC)");
  }
  onProgress?.({ phase: "compress", percent: 0 });
  const compressed = await imageCompression(file, {
    maxSizeMB: 0.25,
    maxWidthOrHeight: 1280,
    useWebWorker: true,
    initialQuality: 0.8,
    fileType: "image/jpeg",
    onProgress: (percent: number) => onProgress?.({ phase: "compress", percent }),
  });
  onProgress?.({ phase: "upload", percent: 0 });
  const path = `${clanId}/heritage/${itemId}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, compressed, {
      cacheControl: "3600",
      upsert: false,
      contentType: "image/jpeg",
    });
  if (error) throw new Error(`upload: ${error.message}`);
  onProgress?.({ phase: "upload", percent: 100 });
  return { path, bytes: compressed.size };
}

/**
 * Upload a recorded audio clip (kể chuyện di sản) to the heritage item.
 * Same bucket, path `{clanId}/heritage/{itemId}/{uuid}.{ext}` where ext
 * follows the recorded MIME (webm for Opus, m4a for Safari). The blob is
 * already compressed client-side (see audioRecord.ts) — we just store it.
 */
export async function uploadHeritageAudio(
  clanId: string,
  itemId: string,
  blob: Blob,
  ext: string,
  onProgress?: (p: UploadProgress) => void,
): Promise<UploadResult> {
  onProgress?.({ phase: "upload", percent: 0 });
  const path = `${clanId}/heritage/${itemId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, blob, {
      cacheControl: "3600",
      upsert: false,
      contentType: blob.type || "audio/webm",
    });
  if (error) throw new Error(`upload: ${error.message}`);
  onProgress?.({ phase: "upload", percent: 100 });
  return { path, bytes: blob.size };
}

/**
 * Nén ảnh đóng góp (ảnh cũ người thân góp): ≤ 200 KB / 1280px — ổ cứng server
 * self-host có hạn; vẫn đủ nét để nhận mặt người trong ảnh cũ. Ảnh cần nét hơn
 * thì người góp dán link (Google Photos / Drive) thay vì tải lên. Dùng chung cho thành viên (tải
 * thẳng lên storage) và khách (gửi qua edge function community-submit).
 */
export async function compressMemoryPhoto(
  file: File,
  onProgress?: (p: UploadProgress) => void,
): Promise<File> {
  if (!file.type.startsWith("image/")) {
    throw new Error("File phải là ảnh (JPG / PNG / WebP / HEIC)");
  }
  onProgress?.({ phase: "compress", percent: 0 });
  return imageCompression(file, {
    maxSizeMB: 0.2,
    maxWidthOrHeight: 1280,
    useWebWorker: true,
    initialQuality: 0.8,
    fileType: "image/jpeg",
    onProgress: (percent: number) => onProgress?.({ phase: "compress", percent }),
  });
}

/**
 * Tải ảnh / ghi âm ký ức của THÀNH VIÊN. Path `{clanId}/memories/{userId}/{uuid}.{ext}`:
 * đoạn thứ 3 là user id để policy storage cho mọi thành viên (kể cả viewer) tự up/xoá
 * tệp của mình — giống mảnh ảnh ghép. Ảnh phải nén trước bằng compressMemoryPhoto.
 */
export async function uploadMemoryMedia(
  clanId: string,
  userId: string,
  blob: Blob,
  ext: string,
  onProgress?: (p: UploadProgress) => void,
): Promise<UploadResult> {
  onProgress?.({ phase: "upload", percent: 0 });
  const path = `${clanId}/memories/${userId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, blob, {
      cacheControl: "3600",
      upsert: false,
      contentType: blob.type || "application/octet-stream",
    });
  if (error) throw new Error(`upload: ${error.message}`);
  onProgress?.({ phase: "upload", percent: 100 });
  return { path, bytes: blob.size };
}

/**
 * Hạn URL ký mặc định = 7 ngày. URL ký càng dài thì cùng 1 URL được tái
 * dùng càng lâu → trình duyệt cache ảnh suốt thời gian đó, giảm số lần ký
 * lại + tải lại từ storage (giảm tải server). Bảo mật không đổi: muốn có
 * path để ký, caller vốn đã phải là thành viên dòng họ (RLS).
 */
export const PHOTO_URL_TTL_SEC = 604_800;
/** staleTime React Query nên đặt cho query ký ảnh (dưới hạn URL ký). */
export const PHOTO_URL_STALE_MS = 6 * 24 * 60 * 60 * 1000;

/**
 * Ảnh là link ngoài (vd ảnh Wikimedia Commons của dòng họ lịch sử): photo_path
 * / path bắt đầu bằng https:// → dùng thẳng, không ký, không xoá trong bucket.
 */
export function isExternalPhoto(path: string | null | undefined): path is string {
  return !!path && path.startsWith("https://");
}

/**
 * Build a signed URL for displaying the photo. The bucket is private
 * (only clan members can SELECT), so plain public URLs return 401.
 * Signed URLs carry a token that bypasses the auth header requirement,
 * which `<img>` tags can't supply.
 *
 * Returns null if `photoPath` is empty/null so callers can fall back
 * to the gendered illustration.
 */
export async function getSignedPhotoUrl(
  photoPath: string | null | undefined,
  expiresInSec = PHOTO_URL_TTL_SEC,
): Promise<string | null> {
  if (!photoPath) return null;
  if (isExternalPhoto(photoPath)) return shrinkExternalImage(photoPath);
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(photoPath, expiresInSec);
  if (error) return null;
  return data?.signedUrl ?? null;
}

/**
 * Batched signed-URL fetch for a page of photos. One round-trip for
 * the whole list — cheaper than N parallel `createSignedUrl` calls
 * when listing 50-100 persons at once. Returns a Map keyed by the
 * original photo_path; paths that failed to sign are absent.
 */
export async function getSignedPhotoUrlMap(
  photoPaths: string[],
  expiresInSec = PHOTO_URL_TTL_SEC,
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const unique = [...new Set(photoPaths.filter(Boolean))];
  for (const p of unique) if (isExternalPhoto(p)) out.set(p, shrinkExternalImage(p) ?? p);
  const cleaned = unique.filter((p) => !isExternalPhoto(p));
  if (cleaned.length === 0) return out;
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrls(cleaned, expiresInSec);
  if (error || !data) return out;
  for (const entry of data) {
    if (entry.signedUrl && entry.path) out.set(entry.path, entry.signedUrl);
  }
  return out;
}

/**
 * Delete a person's photo from storage. Used by the editor's "Xoá ảnh"
 * action. Idempotent: missing object returns success.
 */
export async function deletePersonPhoto(
  photoPath: string,
): Promise<void> {
  if (isExternalPhoto(photoPath)) return;
  const { error } = await supabase.storage.from(BUCKET).remove([photoPath]);
  if (error) throw new Error(`delete: ${error.message}`);
}
