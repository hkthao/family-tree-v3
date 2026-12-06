/**
 * Dựng `extension.json` (lớp 2 GEDCOM-VN: mộ phần, sự kiện, di sản) từ các dòng DB.
 * Hàm thuần. Không đưa mã hành chính (province_code/ward_code) vào chuẩn — chỉ tên địa danh.
 */
import type { EventExt, ExtensionData, HeritageExt, RestingPlaceExt } from "gedcom-vn";

import { uidOf } from "./toTree";

type Keyed = { id: string; external_key?: string | null };

export interface RestingPlaceRow extends Keyed {
  kind: RestingPlaceExt["kind"];
  name: string | null; location_name: string | null; location_detail: string | null; address: string | null;
  latitude: number | null; longitude: number | null; orientation: string | null;
  status: RestingPlaceExt["status"] | null; built_year: number | null; material: string | null; notes: string | null;
  cemetery: { name: string; address: string | null; latitude: number | null; longitude: number | null; notes: string | null } | null;
  resting_place_occupants: { person_id: string; note: string | null }[];
  resting_place_relocations: { from_label: string | null; moved_on: string | null; note: string | null }[];
}
export interface EventRow extends Keyed {
  title: string; event_type: string; date_solar: string | null;
  lunar_year: number | null; lunar_month: number | null; lunar_day: number | null; lunar_is_leap: boolean | null;
  is_yearly: boolean | null; related_person_id: string | null; resting_place_id: string | null; notes: string | null;
}
export interface HeritageRow extends Keyed {
  category: HeritageExt["category"]; status: HeritageExt["status"] | null; title: string;
  summary: string | null; body: string | null; sections: unknown; built_year: number | null;
  location_name: string | null; address: string | null; latitude: number | null; longitude: number | null; sort: number | null;
  heritage_people: { person_id: string; role_note: string | null }[];
  heritage_media: { kind: "photo" | "audio" | "video"; path: string | null; external_url: string | null; caption: string | null; sort: number | null; duration_sec: number | null }[];
}

export interface ExtensionWarning { code: "dropped-yearly" | "unknown-person" | "local-media-skipped"; message: string }

const EVENT_TYPES = new Set(["custom", "reunion", "memorial", "tomb_visit"]);
const isHttp = (u: string | null): u is string => !!u && /^https?:\/\/[^\s]+$/.test(u) && u.length <= 2048;
const clean = <T extends object>(o: T): T =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined && v !== "")) as T;

export function buildExtension(
  input: { restingPlaces: RestingPlaceRow[]; events: EventRow[]; heritage: HeritageRow[] },
  personUid: ReadonlyMap<string, string>,
): { extension: Omit<ExtensionData, "gedcomVn">; warnings: ExtensionWarning[] } {
  const warnings: ExtensionWarning[] = [];
  const placeUidById = new Map(input.restingPlaces.map((r) => [r.id, uidOf(r)]));

  const restingPlaces: RestingPlaceExt[] = input.restingPlaces.map((r) => {
    const occupants = r.resting_place_occupants
      .filter((o) => personUid.has(o.person_id))
      .map((o) => clean({ personUid: personUid.get(o.person_id)!, note: o.note ?? undefined }));
    const relocations = r.resting_place_relocations.map((x) =>
      clean({ fromLabel: x.from_label ?? undefined, movedOn: x.moved_on ?? undefined, note: x.note ?? undefined }),
    );
    return clean({
      uid: uidOf(r), kind: r.kind,
      name: r.name ?? undefined, locationName: r.location_name ?? undefined, locationDetail: r.location_detail ?? undefined,
      address: r.address ?? undefined, latitude: r.latitude ?? undefined, longitude: r.longitude ?? undefined,
      orientation: r.orientation ?? undefined, status: r.status ?? undefined, builtYear: r.built_year ?? undefined,
      material: r.material ?? undefined, notes: r.notes ?? undefined,
      cemetery: r.cemetery ? clean({ name: r.cemetery.name, address: r.cemetery.address ?? undefined, latitude: r.cemetery.latitude ?? undefined, longitude: r.cemetery.longitude ?? undefined, notes: r.cemetery.notes ?? undefined }) : undefined,
      occupants: occupants.length ? occupants : undefined,
      relocations: relocations.length ? relocations : undefined,
    }) as RestingPlaceExt;
  });

  const events: EventExt[] = input.events.map((e) => {
    const lunar = clean({
      year: e.lunar_year ?? undefined, month: e.lunar_month ?? undefined, day: e.lunar_day ?? undefined,
      leap: e.lunar_month && e.lunar_is_leap ? true : undefined,
    });
    let isYearly = !!e.is_yearly;
    if (isYearly && !(lunar.month && lunar.day)) {
      isYearly = false;
      warnings.push({ code: "dropped-yearly", message: `Sự kiện "${e.title}" lặp hằng năm nhưng thiếu tháng/ngày âm lịch: xuất như sự kiện một lần.` });
    }
    return clean({
      uid: uidOf(e), type: (EVENT_TYPES.has(e.event_type) ? e.event_type : "custom") as EventExt["type"], title: e.title,
      solarDate: e.date_solar ?? undefined,
      lunar: Object.keys(lunar).length ? lunar : undefined,
      isYearly: isYearly || undefined,
      relatedPersonUid: e.related_person_id ? personUid.get(e.related_person_id) : undefined,
      restingPlaceUid: e.resting_place_id ? placeUidById.get(e.resting_place_id) : undefined,
      notes: e.notes ?? undefined,
    }) as EventExt;
  });

  let skippedLocal = 0;
  const heritage: HeritageExt[] = input.heritage.map((h) => {
    const sections = Array.isArray(h.sections)
      ? (h.sections as { heading?: unknown; body?: unknown }[])
          .filter((s) => typeof s.heading === "string" && typeof s.body === "string")
          .map((s) => ({ heading: s.heading as string, body: s.body as string }))
      : [];
    const media: NonNullable<HeritageExt["media"]> = [];
    for (const m of h.heritage_media) {
      if (isHttp(m.external_url)) {
        media.push(clean({ kind: m.kind, externalUrl: m.external_url, caption: m.caption ?? undefined, durationSec: m.duration_sec ?? undefined, sort: m.sort ?? undefined }) as NonNullable<HeritageExt["media"]>[number]);
      } else if (m.path) skippedLocal++;
    }
    const people = h.heritage_people.filter((p) => personUid.has(p.person_id))
      .map((p) => clean({ personUid: personUid.get(p.person_id)!, roleNote: p.role_note ?? undefined }));
    return clean({
      uid: uidOf(h), category: h.category, status: h.status ?? undefined, title: h.title,
      summary: h.summary ?? undefined, body: h.body ?? undefined, sections: sections.length ? sections : undefined,
      builtYear: h.built_year ?? undefined, locationName: h.location_name ?? undefined, address: h.address ?? undefined,
      latitude: h.latitude ?? undefined, longitude: h.longitude ?? undefined, sort: h.sort ?? undefined,
      people: people.length ? people : undefined, media: media.length ? media : undefined,
    }) as HeritageExt;
  });
  if (skippedLocal) warnings.push({ code: "local-media-skipped", message: `${skippedLocal} tệp ảnh/âm thanh lưu trên máy chủ chưa được đóng vào gói (bản này chỉ mang liên kết ngoài).` });

  return { extension: { restingPlaces, events, heritage }, warnings };
}
