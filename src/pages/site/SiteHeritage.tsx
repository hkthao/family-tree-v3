import { t } from "@lingui/core/macro";
import { Link } from "react-router-dom";

import { Reveal } from "@/components/site/Reveal";
import { HERITAGE_CATEGORY_LABEL } from "@/lib/queries/heritage";
import { fetchSiteHeritage } from "@/lib/queries/site-parts";
import { sitePagePath } from "@/lib/siteSections";
import { cn } from "@/lib/utils";

import { coverFallbackClass } from "./postUi";
import { FilterChips, ListState, SitePageHead, SitePager, SiteCrumbs, SiteSearchInput } from "./SiteListParts";
import { useSite } from "./siteContext";
import { useSiteList } from "./useSiteList";

const CATEGORIES = ["place", "custom", "story", "artifact"] as const;

/** Di sản dòng họ: lọc theo loại, phân trang, thẻ trỏ tới trang chi tiết. */
export default function SiteHeritage() {
  const { base } = useSite();
  const list = useSiteList("heritage", { per: 12, filterParam: "category", allowed: CATEGORIES, searchParam: "q", fetcher: fetchSiteHeritage });
  const { data, isLoading, error } = list.query;
  return (
    <div className="container max-w-6xl py-8 md:py-10">
      <SiteCrumbs items={[{ label: t`Di sản dòng họ` }]} />
      <SitePageHead title={t`Di sản dòng họ`} intro={t`Từ đường, tục lệ, giai thoại và kỷ vật được lưu giữ qua các đời.`} />
      <SiteSearchInput value={list.search} onSearch={list.setSearch} label={t`Tìm di sản`} placeholder={t`Tìm theo tên, tóm tắt hoặc nơi chốn…`} />
      <FilterChips
        label={t`Lọc di sản`}
        value={list.filter}
        onChange={list.setFilter}
        options={[{ value: "", label: t`Tất cả` }, ...CATEGORIES.map((c) => ({ value: c, label: HERITAGE_CATEGORY_LABEL[c] }))]}
      />
      <ListState loading={isLoading} error={error as Error | null} empty={!data?.items.length} emptyText={list.search ? t`Không tìm thấy di sản nào khớp.` : t`Chưa có mục di sản nào.`}>
        <Reveal className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {data?.items.map((h, index) => {
            const featured = index === 0 && list.page === 1 && !list.filter;
            const image = h.photo_url ? <img src={h.photo_url} alt="" loading="lazy" className="h-full w-full object-cover" /> : <div aria-hidden="true" className={cn("h-full w-full bg-gradient-to-br", coverFallbackClass(h.id))} />;
            return <Link key={h.id} to={sitePagePath(base, "heritage", h.id)} className={cn("flex min-w-0 items-stretch overflow-hidden rounded-2xl border bg-card transition-colors hover:border-primary", featured ? "lg:col-span-3 lg:min-h-64 lg:flex-row" : "lg:flex-col")}>
              <div className={cn("aspect-square w-24 shrink-0 overflow-hidden sm:w-28 lg:aspect-[16/10] lg:w-full", featured && "lg:aspect-auto lg:w-2/5")}>{image}</div>
              <div className={cn("flex min-w-0 flex-1 flex-col gap-1.5 p-4 sm:p-5", featured && "lg:justify-center lg:p-8")}>
                {featured && <span className="text-xs font-semibold uppercase tracking-wider text-accent">{t`Di sản nổi bật`}</span>}
                <h3 className={cn("clan-name line-clamp-2 break-words text-lg font-semibold leading-snug", featured && "lg:text-2xl")}>{h.title}</h3>
                <p className="line-clamp-2 overflow-hidden [overflow-wrap:anywhere] text-sm text-muted-foreground">{h.summary}</p>
                {/* Thông tin phụ ở chân thẻ (như ngày đăng ở Bảng tin): loại · nơi chốn · năm. */}
                <div className="mt-auto border-t pt-2.5 text-xs text-muted-foreground">
                  <span className="line-clamp-2 break-words">
                    {[
                      HERITAGE_CATEGORY_LABEL[h.category as keyof typeof HERITAGE_CATEGORY_LABEL] ?? h.category,
                      h.location_name,
                      h.built_year ? t`Năm ${h.built_year}` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </div>
              </div>
            </Link>;
          })}
        </Reveal>
        <SitePager page={list.page} pages={list.pages} onPage={list.setPage} />
      </ListState>
    </div>
  );
}
