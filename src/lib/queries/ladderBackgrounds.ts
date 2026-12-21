import { t } from "@lingui/core/macro";
import imageCompression from "browser-image-compression";

import type { Database, Json } from "@/lib/database.types";
import { supabase } from "@/lib/supabase";
import {
  LADDER_BACKGROUND_SIZE,
  type LadderKind,
  type StepPoints,
} from "@/lib/ladder/themeLayout";

type Table = Database["public"]["Tables"]["ladder_backgrounds"];
export type LadderBackground = Table["Row"];
export const LADDER_BACKGROUNDS_KEY = ["ladder-backgrounds"] as const;
const bucket = () => supabase.storage.from("ladder-backgrounds");
const MAX_BYTES = 2 * 1024 * 1024;

export function ladderImageUrl(path: string) {
  return path.startsWith("/bac-thang/nen/")
    ? path
    : bucket().getPublicUrl(path).data.publicUrl;
}

export async function listLadderBackgrounds(publicOnly: boolean) {
  const query = supabase.from("ladder_backgrounds").select("*");
  if (publicOnly) query.eq("visible", true);
  const { data, error } = await query.order("sort").order("id");
  if (error) throw error;
  return data;
}

export async function prepareLadderImage(
  file: File,
  kind: LadderKind,
): Promise<File> {
  const [width, height] = LADDER_BACKGROUND_SIZE[kind];
  const bitmap = await createImageBitmap(file);
  const ratioError = Math.abs(
    (bitmap.width * height) / (bitmap.height * width) - 1,
  );
  bitmap.close();
  if (ratioError > 0.01) {
    throw new Error(t`Chọn ảnh có cùng tỉ lệ với khổ ${width} × ${height}.`);
  }
  const webp = await imageCompression(file, {
    fileType: "image/webp",
    maxWidthOrHeight: Math.max(width, height),
    maxSizeMB: 1.9,
    useWebWorker: true,
  });
  if (webp.type !== "image/webp" || webp.size > MAX_BYTES) {
    throw new Error(t`Không thể nén ảnh thành WebP dưới 2 MB.`);
  }
  return webp;
}

export async function uploadLadderImage(
  id: string,
  kind: LadderKind,
  file: File,
) {
  const path = `${id}/${kind}-${crypto.randomUUID()}.webp`;
  const { error } = await bucket().upload(path, file, {
    contentType: "image/webp",
  });
  if (error) throw error;
  return path;
}

export function ladderPointsToJson(value: StepPoints | null): Json {
  return value
    ? {
        size: [...value.size],
        points: value.points.map((point) => [...point]),
        ...(value.adultH === undefined ? {} : { adultH: value.adultH }),
      }
    : null;
}

export async function saveLadderBackground(
  row: Table["Insert"],
  original?: LadderBackground,
) {
  const table = supabase.from("ladder_backgrounds");
  const query = original
    ? table
        .update(row)
        .eq("id", original.id)
        .eq("updated_at", original.updated_at)
    : table.insert(row);
  const { data, error } = await query.select().maybeSingle();
  if (error) throw error;
  if (!data)
    throw new Error(t`Hình nền vừa thay đổi. Hãy mở lại hình và thử lại.`);
}

export async function deleteLadderBackground(row: LadderBackground) {
  const { data, error } = await supabase
    .from("ladder_backgrounds")
    .delete()
    .eq("id", row.id)
    .eq("updated_at", row.updated_at)
    .select("id")
    .maybeSingle();
  if (error) throw error;
  if (!data)
    throw new Error(t`Hình nền vừa thay đổi. Hãy mở lại hình và thử lại.`);
}
