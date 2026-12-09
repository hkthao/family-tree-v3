import { useQuery } from "@tanstack/react-query";

import { RestingPlaceArticle } from "@/components/RestingPlaceArticle";
import { fetchSiteGrave, type SiteGraveDetail } from "@/lib/queries/site-parts";

import { personMetaLine } from "@/lib/personMeta";

import { useSite } from "./siteContext";

export function useSiteGrave(id: string) {
  const { access } = useSite();
  return useQuery({
    queryKey: ["site", access.token ?? access.clanId, "grave", id],
    queryFn: () => fetchSiteGrave(access, id),
    enabled: !!id,
    retry: false,
  });
}

/** Nội dung chi tiết một nơi an nghỉ trên trang dòng họ (chỉ xem, không toạ độ / địa chỉ). Dùng chung cho trang riêng và ngăn kéo. */
export function SiteGraveView({ g }: { g: SiteGraveDetail }) {
  const { data } = useSite();
  const off = data.generation_offset ?? 0;
  return (
    <RestingPlaceArticle
      data={{
        kind: g.kind,
        name: g.name,
        location_name: g.location_name,
        status: g.status,
        built_year: g.built_year,
        material: g.material,
        orientation: g.orientation,
        notes: g.notes,
        updated_at: g.updated_at,
        cemetery: g.cemetery_name,
        occupants: g.occupants.map((o) => ({ key: o.id, full_name: o.full_name, gender: o.gender, note: o.note, meta: personMetaLine({ ...o, is_living: false }, off) })),
        relocations: g.relocations,
        photos: g.photos.map((p) => ({ id: p.id, src: p.url, caption: p.caption })),
      }}
    />
  );
}
