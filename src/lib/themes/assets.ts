import imageCompression from "browser-image-compression";

import { supabase } from "@/lib/supabase";

/**
 * Hình của chủ đề (admin hệ thống): nén WebP ≤ 500 KB trong trình duyệt, tải lên bucket `theme-assets`, ghi bảng
 * `theme_assets` và đặt vào ô của chủ đề — cùng quy tắc với công cụ MCP `admin_set_theme_asset`.
 */
export const THEME_ASSET_KINDS = [
  "background",
  "hero",
  "corner",
  "footer",
  "divider",
] as const;
export type ThemeAssetKind = (typeof THEME_ASSET_KINDS)[number];

const MAX_EDGE: Record<ThemeAssetKind, number> = {
  background: 1600,
  hero: 1600,
  corner: 600,
  footer: 1600,
  divider: 1200,
};
const MAX_BYTES = 500 * 1024;

export interface ThemeAssetRow {
  id: string;
  kind: ThemeAssetKind;
  path: string;
  width: number | null;
  height: number | null;
  bytes: number | null;
  credit: string | null;
  license: string | null;
  alt: string | null;
}

export const themeAssetUrl = (path: string) =>
  supabase.storage.from("theme-assets").getPublicUrl(path).data.publicUrl;

export async function listThemeAssets(
  themeId: string,
): Promise<ThemeAssetRow[]> {
  const { data, error } = await supabase
    .from("theme_assets" as never)
    .select("id, kind, path, width, height, bytes, credit, license, alt")
    .eq("theme_id", themeId)
    .order("kind")
    .order("sort");
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as ThemeAssetRow[];
}

/** Tải ảnh từ liên kết. Nhiều trang không cho trình duyệt đọc ảnh (CORS) — khi đó báo rõ để chọn tệp thay thế. */
export async function fetchImageFile(url: string): Promise<File> {
  let u: URL;
  try {
    u = new URL(url.trim());
  } catch {
    throw new Error("Liên kết không hợp lệ.");
  }
  if (u.protocol !== "https:")
    throw new Error("Liên kết phải bắt đầu bằng https.");
  let res: Response;
  try {
    res = await fetch(u.toString());
  } catch {
    throw new Error(
      "Trang này không cho tải ảnh trực tiếp. Hãy tải ảnh về máy rồi chọn tệp.",
    );
  }
  if (!res.ok) throw new Error(`Không tải được ảnh (${res.status}).`);
  const blob = await res.blob();
  if (!blob.type.startsWith("image/"))
    throw new Error(
      "Liên kết này không trả về ảnh. Dùng liên kết trực tiếp tới tệp ảnh.",
    );
  return new File([blob], "image", { type: blob.type });
}

async function sha(blob: Blob): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
  return Array.from(new Uint8Array(buf))
    .slice(0, 8)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function dimensions(
  blob: Blob,
): Promise<{ width: number; height: number }> {
  const bmp = await createImageBitmap(blob);
  const out = { width: bmp.width, height: bmp.height };
  bmp.close();
  return out;
}

export async function addThemeAsset(args: {
  themeId: string;
  kind: ThemeAssetKind;
  file: File;
  credit?: string;
  license?: string;
  alt?: string;
}): Promise<void> {
  const { themeId, kind, file } = args;
  if (!file.type.startsWith("image/"))
    throw new Error("Tệp phải là ảnh (JPG / PNG / WebP).");
  const webp = await imageCompression(file, {
    maxSizeMB: MAX_BYTES / 1024 / 1024 - 0.02,
    maxWidthOrHeight: MAX_EDGE[kind],
    fileType: "image/webp",
    useWebWorker: true,
    initialQuality: 0.82,
  });
  if (webp.size > MAX_BYTES)
    throw new Error(
      "Ảnh vẫn lớn hơn 500 KB sau khi nén; dùng ảnh nhỏ hoặc đơn giản hơn.",
    );
  const { width, height } = await dimensions(webp);
  const path = `${themeId}/${kind}-${await sha(webp)}.webp`;
  const up = await supabase.storage.from("theme-assets").upload(path, webp, {
    upsert: true,
    contentType: "image/webp",
    cacheControl: "31536000",
  });
  if (up.error) throw new Error(up.error.message);

  const { data: asset, error } = await supabase
    .from("theme_assets" as never)
    .insert({
      theme_id: themeId,
      kind,
      path,
      width,
      height,
      bytes: webp.size,
      credit: args.credit?.trim() || null,
      license: args.license?.trim() || null,
      alt: args.alt?.trim() || null,
    } as never)
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  await mutateSlots(themeId, (slots) => {
    const id = (asset as unknown as { id: string }).id;
    if (kind === "background")
      slots.backgrounds = [
        ...((slots.backgrounds as unknown[]) ?? []),
        { asset_id: id },
      ];
    else slots[kind] = { asset_id: id };
  });
}

export async function removeThemeAsset(
  themeId: string,
  asset: ThemeAssetRow,
): Promise<void> {
  await mutateSlots(themeId, (slots) => {
    if (Array.isArray(slots.backgrounds))
      slots.backgrounds = (slots.backgrounds as { asset_id?: string }[]).filter(
        (b) => b.asset_id !== asset.id,
      );
    const cur = slots[asset.kind] as { asset_id?: string } | undefined;
    if (cur?.asset_id === asset.id) delete slots[asset.kind];
  });
  const { error } = await supabase
    .from("theme_assets" as never)
    .delete()
    .eq("id", asset.id);
  if (error) throw new Error(error.message);
  await supabase.storage.from("theme-assets").remove([asset.path]);
}

async function mutateSlots(
  themeId: string,
  fn: (slots: Record<string, unknown>) => void,
) {
  const { data, error } = await supabase
    .from("themes" as never)
    .select("slots")
    .eq("id", themeId)
    .single();
  if (error) throw new Error(error.message);
  const slots = {
    ...((data as unknown as { slots: Record<string, unknown> }).slots ?? {}),
  };
  fn(slots);
  const { error: e2 } = await supabase
    .from("themes" as never)
    .update({ slots } as never)
    .eq("id", themeId);
  if (e2) throw new Error(e2.message);
}
