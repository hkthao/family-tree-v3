import { t } from "@lingui/core/macro";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { HERITAGE_CATEGORY_LABEL } from "@/lib/queries/heritage";
import { fetchSiteHeritage } from "@/lib/queries/site-parts";
import { sitePagePath } from "@/lib/siteSections";
import { cn } from "@/lib/utils";

import { coverFallbackClass } from "./postUi";
import { useSite } from "./siteContext";

const MAX = 6;
/** Gộp xuống dòng / ký hiệu Markdown để mô tả luôn gọn trong 2 dòng. */
const oneLine = (v: string) => v.replace(/[#*_`>]+/g, "").replace(/\s+/g, " ").trim();

/** Cột "Di sản khác" cạnh trang chi tiết: bấm chuyển thẳng sang mục khác, không phải quay về danh sách. */
export function SiteHeritageOthers({ currentId }: { currentId: string }) {
  const { base, access } = useSite();
  const { data } = useQuery({
    queryKey: ["site", access.token ?? access.clanId, "heritage", "", "", 1, 30],
    queryFn: () => fetchSiteHeritage(access, { page: 1, per: 30 }),
    retry: false,
  });
  const all = (data?.items ?? []).filter((h) => h.id !== currentId);
  const items = all.slice(0, MAX);
  if (items.length === 0) return null;
  return (
    <aside aria-label={t`Di sản khác`} className="w-full min-w-0 flex-[1_1_18rem] lg:max-w-xs">
      <h2 className="clan-name mb-3 text-lg font-bold">{t`Di sản khác`}</h2>
      <ul className="space-y-2.5">
        {items.map((h) => (
          <li key={h.id}>
            <Link to={sitePagePath(base, "heritage", h.id)} className="flex min-w-0 items-stretch gap-3 overflow-hidden rounded-xl border bg-card p-2.5 transition-colors hover:border-primary">
              {/* Khung ảnh cao bằng phần chữ: ảnh phủ kín khung (absolute) nên không làm thẻ cao thêm. */}
              <div aria-hidden="true" className={cn("relative min-h-20 w-20 shrink-0 self-stretch overflow-hidden rounded-lg", !h.photo_url && "bg-gradient-to-br " + coverFallbackClass(h.id))}>
                {h.photo_url && <img src={h.photo_url} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="line-clamp-2 min-h-[2.75em] break-words text-sm font-semibold leading-snug">{h.title}</div>
                {h.summary && <p className="mt-0.5 line-clamp-2 max-h-8 overflow-hidden [overflow-wrap:anywhere] text-xs leading-4 text-muted-foreground">{oneLine(h.summary)}</p>}
                <p className="mt-1 truncate text-[11px] text-muted-foreground/80">
                  {[
                    HERITAGE_CATEGORY_LABEL[h.category as keyof typeof HERITAGE_CATEGORY_LABEL] ?? h.category,
                    h.location_name,
                    h.built_year ? t`Năm ${h.built_year}` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
      <Link to={sitePagePath(base, "heritage")} className="mt-3 inline-block text-sm font-medium text-primary hover:underline">
        {all.length > MAX ? t`Xem tất cả di sản →` : t`Về danh sách di sản →`}
      </Link>
    </aside>
  );
}
