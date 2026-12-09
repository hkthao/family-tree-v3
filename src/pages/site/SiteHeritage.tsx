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
        <Reveal className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {data?.items.map((h) => (
            <Link key={h.id} to={sitePagePath(base, "heritage", h.id)} className="flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-card transition-colors hover:border-primary">
              {h.photo_url ? (
                <img src={h.photo_url} alt="" loading="lazy" className="h-36 w-full object-cover" />
              ) : (
                <div aria-hidden="true" className={cn("h-36 w-full bg-gradient-to-br", coverFallbackClass(h.id))} />
              )}
              <div className="flex flex-1 flex-col gap-1.5 p-5">
                <h3 className="clan-name line-clamp-2 min-h-[2.7em] break-words text-lg font-semibold leading-snug">{h.title}</h3>
                <p className="line-clamp-2 min-h-[2.5em] overflow-hidden [overflow-wrap:anywhere] text-sm text-muted-foreground">{h.summary}</p>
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
            </Link>
          ))}
        </Reveal>
        <SitePager page={list.page} pages={list.pages} onPage={list.setPage} />
      </ListState>
    </div>
  );
}
