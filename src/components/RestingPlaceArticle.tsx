import { t } from "@lingui/core/macro";
import { lazy, Suspense, useState, type ReactNode } from "react";

import {
  Article,
  ArticleFactBox,
  ArticleFigure,
  ArticleHeader,
  ArticleList,
  ArticleProse,
  ArticleSection,
} from "@/components/Article";
import { IconGrave, IconMapPin } from "@/components/icons";
import { DetailHeaderCard } from "@/components/DetailHeaderCard";
import { ExpandableDescription } from "@/components/ExpandableDescription";
import { ImageLightbox } from "@/components/ImageLightbox";
import { PersonAvatar } from "@/components/PersonAvatar";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/formatDate";
import { normalizePostMarkdown } from "@/lib/postMarkdown";
import { RESTING_PLACE_KIND_LABEL, RESTING_PLACE_STATUS_LABEL } from "@/lib/queries/restingPlaces";

const MarkdownView = lazy(() => import("@/components/markdown/MarkdownView"));

export interface RestingPlaceArticleOccupant {
  key: string;
  full_name: string;
  gender: "M" | "F";
  note: string | null;
  /** Dòng phụ dưới tên: "Thuỷ tổ • Đời 1 • đã mất". */
  meta?: string | null;
  /** Để trang quản trị bọc liên kết sang hồ sơ người; trang chia sẻ không cần. */
  personId?: string;
}
export interface RestingPlaceArticleRelocation {
  id: string;
  from_label: string | null;
  moved_on: string | null;
  note: string | null;
}
export interface RestingPlaceArticlePhoto {
  id: string;
  /** URL đã ký; null = chưa tải xong. */
  src: string | null;
  caption: string | null;
}

/** Dữ liệu hiển thị chung: trang quản trị và trang chia sẻ đều quy về dạng này. Trang chia sẻ để trống các trường riêng tư. */
export interface RestingPlaceArticleData {
  kind: keyof typeof RESTING_PLACE_KIND_LABEL;
  name: string | null;
  location_name: string | null;
  location_detail?: string | null;
  address?: string | null;
  orientation?: string | null;
  status: keyof typeof RESTING_PLACE_STATUS_LABEL;
  built_year?: number | null;
  material?: string | null;
  notes?: string | null;
  updated_at?: string | null;
  cemetery?: ReactNode;
  directionsUrl?: string | null;
  occupants: RestingPlaceArticleOccupant[];
  relocations: RestingPlaceArticleRelocation[];
  photos: RestingPlaceArticlePhoto[];
}

export interface RestingPlaceArticleSlots {
  /** App detail layout can render the shared aligned info rows; public views keep the article fact box. */
  detailRows?: ReactNode;
  headerActions?: ReactNode;
  expandableDescription?: boolean;
  /** Bọc nội dung một người an nghỉ (vd liên kết sang hồ sơ). Mặc định: không bọc. */
  wrapOccupant?: (o: RestingPlaceArticleOccupant, content: ReactNode) => ReactNode;
  occupantsEmptyText?: string;
  /** Nút phụ cạnh mỗi lần cải táng (vd xoá). */
  relocationExtra?: (r: RestingPlaceArticleRelocation) => ReactNode;
  /** Biểu mẫu thêm lần cải táng… Có nội dung thì mục Lịch sử cải táng luôn hiện. */
  relocationFooter?: ReactNode;
  relocationsEmptyText?: string;
  /** Các mục chỉ trang quản trị có (vd nhắc tảo mộ), chèn trước mục Hình ảnh. */
  afterSections?: ReactNode;
  /** Nút phụ trên mỗi ảnh (vd xoá). */
  photoExtra?: (p: RestingPlaceArticlePhoto) => ReactNode;
  /** Chân mục Hình ảnh (vd nút Thêm ảnh). Có nội dung thì mục Hình ảnh luôn hiện. */
  photosFooter?: ReactNode;
  /** Chữ nhỏ cạnh tiêu đề mục Hình ảnh (vd "3/12"). */
  photosAside?: string;
  /** Các nút trong cột "Thông tin" ngoài Chỉ đường. */
  hideDirections?: boolean;
}

export function restingPlaceTitle(d: Pick<RestingPlaceArticleData, "name" | "location_name" | "kind">) {
  return d.name || d.location_name || RESTING_PLACE_KIND_LABEL[d.kind];
}

/**
 * Trang xem chi tiết một nơi an nghỉ (dạng bài báo). Dùng chung cho app quản trị (có thao tác sửa qua `slots`)
 * và trang chia sẻ công khai (chỉ xem).
 */
export function RestingPlaceArticle({ data, slots = {} }: { data: RestingPlaceArticleData; slots?: RestingPlaceArticleSlots }) {
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const title = restingPlaceTitle(data);
  const names = data.occupants.map((o) => o.full_name);
  const updated = data.updated_at ? formatDate(data.updated_at) : "";

  const images = data.photos.flatMap((p) => (p.src ? [{ src: p.src, caption: p.caption }] : []));
  const openAt = (src: string) => setLightboxIdx(Math.max(0, images.findIndex((im) => im.src === src)));
  const cover = data.photos.find((p) => p.src);

  const showRelocations = data.relocations.length > 0 || !!slots.relocationFooter;
  const showPhotos = data.photos.length > 1 || !!slots.photosFooter;

  return (
    <>
      <Article>
        {slots.expandableDescription ? (
          <DetailHeaderCard actions={slots.headerActions}>
            <ArticleHeader
          kicker={RESTING_PLACE_KIND_LABEL[data.kind]}
          title={title}
          deck={names.length > 0 ? t`Nơi an nghỉ của ${names.join(", ")}.` : undefined}
          meta={[
            data.location_name !== title ? data.location_name : null,
            RESTING_PLACE_STATUS_LABEL[data.status],
            updated ? t`Cập nhật ${updated}` : null,
          ]}
        />
          </DetailHeaderCard>
        ) : (
          <ArticleHeader
          kicker={RESTING_PLACE_KIND_LABEL[data.kind]}
          title={title}
          deck={names.length > 0 ? t`Nơi an nghỉ của ${names.join(", ")}.` : undefined}
          meta={[
            data.location_name !== title ? data.location_name : null,
            RESTING_PLACE_STATUS_LABEL[data.status],
            updated ? t`Cập nhật ${updated}` : null,
          ]}
        />
        )}

        {cover?.src && (
          <ArticleFigure
            src={cover.src}
            alt={cover.caption ?? title}
            caption={cover.caption}
            onOpen={() => openAt(cover.src as string)}
            openLabel={t`Xem ảnh lớn`}
          />
        )}

        {data.notes && (
          <ArticleSection>
            <div className="site-prose break-words">
              <Suspense fallback={<ArticleProse>…</ArticleProse>}>
                {slots.expandableDescription ? <ExpandableDescription><MarkdownView source={normalizePostMarkdown(data.notes)} /></ExpandableDescription> : <MarkdownView source={normalizePostMarkdown(data.notes)} />}
              </Suspense>
            </div>
          </ArticleSection>
        )}

        {slots.detailRows ? <section className="space-y-2"><h2 className="px-4 font-sans text-base font-bold">{t`Thông tin`}</h2>{slots.detailRows}</section> : <ArticleFactBox
          title={t`Thông tin`}
          rows={[
            { label: t`Hình thức`, value: RESTING_PLACE_KIND_LABEL[data.kind] },
            { label: t`Cơ sở`, value: data.cemetery },
            { label: t`Nơi`, value: data.location_name },
            { label: t`Vị trí chi tiết`, value: data.location_detail },
            { label: t`Địa chỉ`, value: data.address },
            { label: t`Hướng`, value: data.orientation },
            { label: t`Trạng thái`, value: RESTING_PLACE_STATUS_LABEL[data.status] },
            { label: t`Năm xây`, value: data.built_year ? String(data.built_year) : null },
            { label: t`Vật liệu`, value: data.material },
          ]}
          footer={
            data.directionsUrl && !slots.hideDirections ? (
              <Button size="sm" variant="outline" asChild>
                <a href={data.directionsUrl} target="_blank" rel="noopener noreferrer">
                  <IconMapPin className="mr-1 h-4 w-4" /> {t`Chỉ đường`}
                </a>
              </Button>
            ) : undefined
          }
        />}

        <ArticleSection title={t`Người an nghỉ`} aside={String(data.occupants.length)}>
          {data.occupants.length === 0 ? (
            <p className="font-sans text-sm text-muted-foreground">{slots.occupantsEmptyText ?? t`Chưa có thông tin người an nghỉ.`}</p>
          ) : (
            <ArticleList>
              {data.occupants.map((o) => {
                const inner = (
                  <>
                    <PersonAvatar gender={o.gender} photoUrl={null} size={36} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{o.full_name}</p>
                      {o.meta && <p className="truncate text-sm text-muted-foreground">{o.meta}</p>}
                      {o.note && <p className="truncate text-sm text-muted-foreground">{o.note}</p>}
                    </div>
                  </>
                );
                return <li key={o.key}>{slots.wrapOccupant ? slots.wrapOccupant(o, inner) : <div className="flex items-center gap-3 py-2.5">{inner}</div>}</li>;
              })}
            </ArticleList>
          )}
        </ArticleSection>

        {showRelocations && (
          <ArticleSection title={t`Lịch sử cải táng`}>
            <div className="space-y-3 font-sans">
              {data.relocations.length === 0 && (
                <p className="text-sm text-muted-foreground">{slots.relocationsEmptyText ?? t`Chưa ghi lần cải táng nào (bốc mộ / sang cát).`}</p>
              )}
              {data.relocations.length > 0 && (
                <ol className="space-y-2 border-l pl-4">
                  {data.relocations.map((r) => (
                    <li key={r.id} className="relative">
                      <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-primary" />
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-base">
                            {r.moved_on && <span className="font-medium">{r.moved_on}</span>}
                            {r.from_label && <span> · {t`cải táng từ`} {r.from_label}</span>}
                          </p>
                          {r.note && <p className="text-sm text-muted-foreground">{r.note}</p>}
                        </div>
                        {slots.relocationExtra?.(r)}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
              {slots.relocationFooter}
            </div>
          </ArticleSection>
        )}

        {slots.afterSections}

        {showPhotos && (
          <ArticleSection title={t`Hình ảnh`} aside={slots.photosAside ?? (data.photos.length > 0 ? String(data.photos.length) : undefined)}>
            {data.photos.length === 0 ? (
              <p className="font-sans text-sm text-muted-foreground">{t`Chưa có ảnh.`}</p>
            ) : (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {data.photos.map((ph) => (
                  <div key={ph.id} className="relative aspect-square overflow-hidden rounded-md bg-muted">
                    {ph.src ? (
                      <button type="button" className="block h-full w-full cursor-zoom-in" onClick={() => openAt(ph.src as string)} aria-label={t`Xem ảnh lớn`}>
                        <img src={ph.src} alt={ph.caption ?? ""} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                      </button>
                    ) : (
                      <div className="grid h-full w-full place-items-center">
                        <IconGrave className="h-5 w-5 text-muted-foreground" />
                      </div>
                    )}
                    {slots.photoExtra?.(ph)}
                  </div>
                ))}
              </div>
            )}
            {slots.photosFooter}
          </ArticleSection>
        )}
      </Article>

      {lightboxIdx !== null && images.length > 0 && (
        <ImageLightbox images={images} index={lightboxIdx} onIndexChange={setLightboxIdx} onClose={() => setLightboxIdx(null)} />
      )}
    </>
  );
}
