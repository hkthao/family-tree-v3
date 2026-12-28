import { t } from "@lingui/core/macro";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { HeritageArticle } from "@/components/HeritageArticle";
import { ArticleSection } from "@/components/Article";
import { ImageLightbox } from "@/components/ImageLightbox";
import { HERITAGE_CATEGORY_LABEL, videoEmbedUrl } from "@/lib/queries/heritage";
import { fetchSiteHeritageItem, type SiteHeritageDetail } from "@/lib/queries/site-parts";

import { personMetaLine } from "@/lib/personMeta";

import { useSite } from "./siteContext";

export function useSiteHeritage(id: string) {
  const { access } = useSite();
  return useQuery({
    queryKey: ["site", access.token ?? access.clanId, "heritage_item", id],
    queryFn: () => fetchSiteHeritageItem(access, id),
    enabled: !!id,
    retry: false,
  });
}

/** Chi tiết một mục di sản trên trang dòng họ (chỉ xem, không toạ độ / địa chỉ). Dùng chung cho trang riêng và ngăn kéo. */
export function SiteHeritageView({ h }: { h: SiteHeritageDetail }) {
  const { data } = useSite();
  const off = data.generation_offset ?? 0;
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const images = h.photo_urls.map((src) => ({ src, caption: null }));
  const media = (
    <>
      {h.audios.length > 0 && (
        <ArticleSection title={t`Ghi âm kể chuyện`}>
          <div className="space-y-2">
            {h.audios.map((a, i) => (
              <audio key={i} controls preload="none" src={a.url} className="w-full" />
            ))}
          </div>
        </ArticleSection>
      )}
      {h.videos.length > 0 && (
        <ArticleSection title={t`Video`}>
          <div className="space-y-3">
            {h.videos.map((v, i) => {
              const embed = videoEmbedUrl(v.url);
              return embed ? (
                <iframe key={i} src={embed} title={t`Video`} loading="lazy" allowFullScreen className="aspect-video w-full rounded-lg border" />
              ) : (
                <video key={i} controls preload="none" src={v.url} className="w-full rounded-lg border" />
              );
            })}
          </div>
        </ArticleSection>
      )}
      {h.photo_urls.length > 1 && (
        <ArticleSection title={t`Hình ảnh`} aside={String(h.photo_urls.length)}>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {h.photo_urls.map((u, i) => (
              <button key={i} type="button" onClick={() => setLightboxIdx(i)} aria-label={t`Xem ảnh lớn`} className="aspect-square cursor-zoom-in overflow-hidden rounded-md bg-muted">
                <img src={u} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        </ArticleSection>
      )}
    </>
  );
  return (
    <>
      <HeritageArticle
        data={{
          category: (h.category in HERITAGE_CATEGORY_LABEL ? h.category : "custom") as keyof typeof HERITAGE_CATEGORY_LABEL,
          title: h.title,
          summary: h.summary,
          body: h.body,
          sections: h.sections ?? [],
          location_name: h.location_name,
          built_year: h.built_year,
          updated_at: h.updated_at,
          people: h.people.map((p, i) => ({ key: String(i), full_name: p.full_name, gender: p.gender, role_note: p.role_note, meta: p.is_living ? null : personMetaLine({ is_root: p.is_root, generation: p.generation, is_living: false }, off) })),
        }}
        slots={{
          infoFirst: true,
          cover: h.photo_urls[0] ? { src: h.photo_urls[0], onOpen: () => setLightboxIdx(0) } : undefined,
          media,
        }}
      />
      {lightboxIdx !== null && images.length > 0 && (
        <ImageLightbox images={images} index={lightboxIdx} onIndexChange={setLightboxIdx} onClose={() => setLightboxIdx(null)} />
      )}
    </>
  );
}
