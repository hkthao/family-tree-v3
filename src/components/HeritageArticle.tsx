import { t } from "@lingui/core/macro";
import { lazy, Suspense, type ReactNode } from "react";

import {
  Article,
  ArticleFactBox,
  ArticleFigure,
  ArticleHeader,
  ArticleList,
  ArticleSection,
  ArticleToc,
} from "@/components/Article";
import { IconMapPin } from "@/components/icons";
import { DetailHeaderCard } from "@/components/DetailHeaderCard";
import { ExpandableDescription } from "@/components/ExpandableDescription";
import { PersonAvatar } from "@/components/PersonAvatar";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/formatDate";
import { normalizePostMarkdown } from "@/lib/postMarkdown";
import { HERITAGE_CATEGORY_LABEL } from "@/lib/queries/heritage";

const MarkdownView = lazy(() => import("@/components/markdown/MarkdownView"));

/** Nội dung di sản là Markdown (AI/MCP và trang dòng họ đều ghi ## tiêu đề, danh sách). */
export function HeritageMarkdown({ source }: { source: string }) {
  return (
    <Suspense fallback={<p className="text-muted-foreground">…</p>}>
      <div className="site-prose break-words">
        <MarkdownView source={normalizePostMarkdown(source)} />
      </div>
    </Suspense>
  );
}

export interface HeritageArticlePerson {
  key: string;
  full_name: string;
  gender: "M" | "F";
  role_note: string | null;
  /** Dòng phụ dưới tên: "Thuỷ tổ • Đời 1 • đã mất". */
  meta?: string | null;
  /** Để trang quản trị bọc liên kết sang hồ sơ người. */
  personId?: string;
}

export interface HeritageArticleData {
  category: keyof typeof HERITAGE_CATEGORY_LABEL;
  title: string;
  summary: string | null;
  body: string | null;
  sections: { heading?: string | null; body: string }[];
  location_name: string | null;
  /** Trang chia sẻ công khai để trống. */
  address?: string | null;
  built_year: number | null;
  updated_at?: string | null;
  directionsUrl?: string | null;
  people: HeritageArticlePerson[];
}

export interface HeritageArticleSlots {
  /** App detail layout can render the shared aligned info rows; public views keep the article fact box. */
  detailRows?: ReactNode;
  headerActions?: ReactNode;
  expandableDescription?: boolean;
  /** Ảnh lớn đầu bài; `onOpen` mở bộ xem ảnh của nơi dùng. */
  cover?: { src: string; caption?: string | null; onOpen?: () => void };
  wrapPerson?: (p: HeritageArticlePerson, content: ReactNode) => ReactNode;
  /** Ảnh / ghi âm / video cuối bài (trang quản trị: có công cụ thêm/xoá; trang chia sẻ: chỉ xem). */
  media?: ReactNode;
  /** Trang công khai đặt hộp thông tin ngay dưới phần mở đầu bài. */
  infoFirst?: boolean;
}

const secId = (i: number) => `hsec-${i}`;

/**
 * Bài chi tiết một mục di sản (dạng bài báo). Dùng chung cho app quản trị và trang dòng họ công khai;
 * phần khác biệt (ảnh/ghi âm/video, liên kết sang hồ sơ người) truyền qua `slots`.
 */
export function HeritageArticle({ data, slots = {} }: { data: HeritageArticleData; slots?: HeritageArticleSlots }) {
  const sections = data.sections ?? [];
  const updated = data.updated_at ? formatDate(data.updated_at) : "";
  return (
    <Article>
      {slots.expandableDescription ? (
          <DetailHeaderCard actions={slots.headerActions}>
            <ArticleHeader
        kicker={HERITAGE_CATEGORY_LABEL[data.category]}
        title={data.title}
        deck={data.summary}
        meta={[
          // Mục "nơi" đã có hộp Thông tin (nơi, năm lập) — dòng thông tin không lặp lại.
          data.category === "place" ? null : data.location_name,
          data.category !== "place" && data.built_year ? t`Lập năm ${data.built_year}` : null,
          updated ? t`Cập nhật ${updated}` : null,
        ]}
      />
          </DetailHeaderCard>
        ) : (
          <ArticleHeader
        kicker={HERITAGE_CATEGORY_LABEL[data.category]}
        title={data.title}
        deck={data.summary}
        meta={[
          // Mục "nơi" đã có hộp Thông tin (nơi, năm lập) — dòng thông tin không lặp lại.
          data.category === "place" ? null : data.location_name,
          data.category !== "place" && data.built_year ? t`Lập năm ${data.built_year}` : null,
          updated ? t`Cập nhật ${updated}` : null,
        ]}
      />
        )}

      {slots.infoFirst && data.category === "place" && <ArticleFactBox
        title={t`Thông tin`}
        rows={[
          { label: t`Ở đâu`, value: data.location_name },
          { label: t`Địa chỉ`, value: data.address },
          { label: t`Lập / xây năm`, value: data.built_year ? String(data.built_year) : null },
        ]}
        footer={data.directionsUrl ? <Button size="sm" variant="outline" asChild><a href={data.directionsUrl} target="_blank" rel="noopener noreferrer"><IconMapPin className="mr-1 h-4 w-4" />{t`Chỉ đường`}</a></Button> : undefined}
      />}

      {slots.cover && (
        <ArticleFigure
          src={slots.cover.src}
          alt={slots.cover.caption ?? data.title}
          caption={slots.cover.caption}
          onOpen={slots.cover.onOpen}
          openLabel={t`Xem ảnh lớn`}
        />
      )}

      {sections.length >= 3 && (
        <ArticleToc label={t`Trong bài này`} items={sections.map((s, i) => ({ id: secId(i), title: s.heading || t`Đoạn ${i + 1}` }))} />
      )}

      {/* Kiểu cũ: 1 ô body (khi chưa chia đoạn). Kiểu mới: nhiều đoạn, hiện đầy đủ. */}
      {sections.length === 0 && data.body && (
        <ArticleSection>
          {slots.expandableDescription ? <ExpandableDescription><HeritageMarkdown source={data.body} /></ExpandableDescription> : <HeritageMarkdown source={data.body} />}
        </ArticleSection>
      )}
      {sections.map((s, i) => (
        <ArticleSection key={i} id={secId(i)} title={s.heading || (sections.length > 1 ? t`Đoạn ${i + 1}` : undefined)}>
          {slots.expandableDescription && i === 0 ? <ExpandableDescription><HeritageMarkdown source={s.body} /></ExpandableDescription> : <HeritageMarkdown source={s.body} />}
        </ArticleSection>
      ))}

      {(data.category === "place" && !slots.infoFirst || slots.detailRows) && (
        slots.detailRows ? <section className="space-y-2"><h2 className="px-4 font-sans text-base font-bold">{t`Thông tin`}</h2>{slots.detailRows}</section> : <ArticleFactBox
          title={t`Thông tin`}
          rows={[
            { label: t`Ở đâu`, value: data.location_name },
            { label: t`Địa chỉ`, value: data.address },
            { label: t`Lập / xây năm`, value: data.built_year ? String(data.built_year) : null },
          ]}
          footer={
            data.directionsUrl ? (
              <Button size="sm" variant="outline" asChild>
                <a href={data.directionsUrl} target="_blank" rel="noopener noreferrer">
                  <IconMapPin className="mr-1 h-4 w-4" /> {t`Chỉ đường`}
                </a>
              </Button>
            ) : undefined
          }
        />
      )}

      {data.people.length > 0 && (
        <ArticleSection title={t`Người liên quan`} aside={String(data.people.length)}>
          <ArticleList>
            {data.people.map((p) => {
              const inner = (
                <>
                  <PersonAvatar gender={p.gender} photoUrl={null} size={36} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{p.full_name}</p>
                    {p.meta && <p className="truncate text-sm text-muted-foreground">{p.meta}</p>}
                    {p.role_note && <p className="truncate text-sm text-muted-foreground">{p.role_note}</p>}
                  </div>
                </>
              );
              return <li key={p.key}>{slots.wrapPerson ? slots.wrapPerson(p, inner) : <div className="flex items-center gap-3 py-2.5">{inner}</div>}</li>;
            })}
          </ArticleList>
        </ArticleSection>
      )}

      {slots.media}
    </Article>
  );
}
