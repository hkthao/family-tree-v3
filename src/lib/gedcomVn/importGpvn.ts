import { readGpvn, type ExtensionData } from "gedcom-vn";

import type { Json } from "@/lib/database.types";
import { supabase } from "@/lib/supabase";

import { importGedcomVn, withExisting, type ImportMode, type ImportPreview, type ImportResult } from "./importClan";

export interface GpvnPreview extends ImportPreview {
  extension: ExtensionData | null;
  extCounts: { restingPlaces: number; events: number; heritage: number };
}

export interface Layer2Result {
  resting_places_created: number;
  resting_places_skipped: number;
  events_created: number;
  events_skipped: number;
  events_invalid: number;
  heritage_created: number;
  heritage_skipped: number;
  person_refs_missing: number;
  local_media_ignored: number;
}

/** Đọc gói .gpvn (kiểm CRC/SHA-256, đường dẫn, tham chiếu liên tệp) và đếm cái đã có trong dòng họ. */
export async function previewGpvn(clanId: string, bytes: Uint8Array): Promise<GpvnPreview> {
  let pkg;
  try {
    pkg = await readGpvn(bytes);
  } catch (e) {
    throw new Error(`Không đọc được gói .gpvn: ${(e as Error).message}`);
  }
  const errors = [
    ...pkg.issues.filter((i) => i.severity === "error").map((i) => i.message),
    ...pkg.validation.issues
      .filter((i) => i.severity === "error" && i.code !== "missing-uid" && i.code !== "bad-uid")
      .map((i) => `Dòng ${i.line ?? "?"}: ${i.message}`),
    ...pkg.extensionIssues.filter((i) => i.severity === "error").map((i) => `${i.at}: ${i.message}`),
  ];
  const base = await withExisting(clanId, { tree: pkg.tree, errors, warnings: pkg.treeIssues });
  const ext = pkg.extension;
  return {
    ...base,
    extension: ext,
    extCounts: {
      restingPlaces: ext?.restingPlaces?.length ?? 0,
      events: ext?.events?.length ?? 0,
      heritage: ext?.heritage?.length ?? 0,
    },
  };
}

/** Nhập cây trước (để có người), rồi mộ phần/sự kiện/di sản. Hai bước, mỗi bước là một giao dịch. */
export async function importGpvn(
  clanId: string,
  preview: Pick<GpvnPreview, "tree" | "extension">,
  mode: ImportMode = "skip",
): Promise<{ tree: ImportResult; layer2: Layer2Result | null }> {
  const tree = await importGedcomVn(clanId, preview.tree, mode);
  if (!preview.extension) return { tree, layer2: null };
  const { data, error } = await supabase.rpc("import_gedcom_vn_layer2", {
    target_clan: clanId,
    payload: preview.extension as unknown as Json,
  });
  if (error) throw new Error(`Đã nhập cây nhưng bước mộ phần/sự kiện/di sản lỗi: ${error.message}`);
  return { tree, layer2: data as unknown as Layer2Result };
}
