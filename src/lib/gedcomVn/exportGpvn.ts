import { writeGpvn, type GedcomVnTree } from "gedcom-vn";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { supabase as defaultClient } from "@/lib/supabase";
import { getClanBookData, type ClanBookData } from "@/lib/queries/clan-book";
import type { ClanDetail } from "@/lib/queries/clan-detail";

import { applyProvenance, fetchProvenance, type Provenance } from "./provenance";
import { clanBookToTree } from "./toTree";
import { uidOf } from "./toTree";
import { buildExtension, type EventRow, type ExtensionWarning, type HeritageRow, type RestingPlaceRow } from "./toExtension";

type Client = SupabaseClient<Database>;
const MAX_ROWS = 9999;

async function fetchLayer2(clanId: string, client: Client) {
  const [rq, eq, hq] = await Promise.all([
    client.from("resting_places")
      .select("id, external_key, kind, name, location_name, location_detail, address, latitude, longitude, orientation, status, built_year, material, notes, cemetery:cemeteries(name, address, latitude, longitude, notes), resting_place_occupants(person_id, note), resting_place_relocations(from_label, moved_on, note)")
      .eq("clan_id", clanId).is("deleted_at", null).order("created_at").range(0, MAX_ROWS),
    client.from("events")
      .select("id, external_key, title, event_type, date_solar, lunar_year, lunar_month, lunar_day, lunar_is_leap, is_yearly, related_person_id, resting_place_id, notes")
      .eq("clan_id", clanId).order("created_at").range(0, MAX_ROWS),
    client.from("heritage_items")
      .select("id, external_key, category, status, title, summary, body, sections, built_year, location_name, address, latitude, longitude, sort, heritage_people(person_id, role_note), heritage_media!heritage_media_item_id_fkey(kind, path, external_url, caption, sort, duration_sec)")
      .eq("clan_id", clanId).is("deleted_at", null).order("created_at").range(0, MAX_ROWS),
  ]);
  for (const r of [rq, eq, hq]) if (r.error) throw new Error(r.error.message);
  return {
    restingPlaces: (rq.data ?? []) as unknown as RestingPlaceRow[],
    events: (eq.data ?? []) as unknown as EventRow[],
    heritage: (hq.data ?? []) as unknown as HeritageRow[],
  };
}

export interface GpvnExportOptions { hideLiving?: boolean; assumeDeceasedIfBornBefore?: number; provenance?: Provenance }
export interface GpvnExport { bytes: Uint8Array; tree: GedcomVnTree; warnings: { code: string; message: string }[] }

/** Hàm thuần (không DB): dữ liệu đã tải → bytes gói .gpvn. */
export async function buildGpvn(
  clan: Pick<ClanDetail, "name" | "description">,
  book: ClanBookData,
  layer2: Awaited<ReturnType<typeof fetchLayer2>>,
  opts: GpvnExportOptions = {},
  now = new Date(),
): Promise<GpvnExport> {
  const { tree: base, warnings: w1 } = clanBookToTree(clan, book);
  const tree = opts.provenance ? applyProvenance(base, book, opts.provenance) : base;
  const personUid = new Map(book.persons.map((p) => [p.id, uidOf(p)]));
  const { extension, warnings: w2 }: { extension: ReturnType<typeof buildExtension>["extension"]; warnings: ExtensionWarning[] } =
    buildExtension(layer2, personUid);
  const bytes = await writeGpvn({
    tree, extension, now,
    generator: { name: "Dong Ho Viet" },
    redactLiving: opts.hideLiving ? { assumeDeceasedIfBornBefore: opts.assumeDeceasedIfBornBefore } : false,
  });
  return { bytes, tree, warnings: [...w1, ...w2] };
}

export async function downloadClanGpvn(clan: ClanDetail, opts: GpvnExportOptions = {}, client: Client = defaultClient) {
  const [book, layer2, provenance] = await Promise.all([
    getClanBookData(clan.id, client),
    fetchLayer2(clan.id, client),
    fetchProvenance(clan.id, client),
  ]);
  const { bytes, warnings } = await buildGpvn(clan, book, layer2, { ...opts, provenance });
  const safe = clan.name.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").replace(/[^a-zA-Z0-9-_]/g, "_");
  const filename = `gia-pha_${safe}_${new Date().toISOString().slice(0, 10)}${opts.hideLiving ? "_an-nguoi-song" : ""}.gpvn`;
  const blob = new Blob([bytes as BlobPart], { type: "application/zip" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
  return { filename, bytes: blob.size, warnings };
}

export { fetchLayer2 };
