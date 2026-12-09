import { t } from "@lingui/core/macro";
import { Link, useParams } from "react-router-dom";

import { IconArrowLeft } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { usePageTitle } from "@/hooks/usePageTitle";
import { SitePartError } from "@/lib/queries/site-parts";
import { sitePagePath } from "@/lib/siteSections";

import { SiteCrumbs } from "./SiteListParts";
import { SiteHeritageOthers } from "./SiteHeritageOthers";
import { SiteHeritageView, useSiteHeritage } from "./SiteHeritageView";
import { useSite } from "./siteContext";

/** Trang riêng một mục di sản (link chia sẻ được): cùng bài viết với ngăn kéo và app quản trị. */
export default function SiteHeritageItem() {
  const { itemId = "" } = useParams<{ itemId: string }>();
  const { base } = useSite();
  const { data: h, isLoading, error } = useSiteHeritage(itemId);
  usePageTitle(h?.title ?? null, h?.summary ?? null);

  if (isLoading) return <p className="py-16 text-center text-muted-foreground">{t`Đang tải…`}</p>;
  if (error || !h) {
    const gone = error instanceof SitePartError && error.status === 404;
    return (
      <div className="container max-w-2xl py-16 text-center">
        <p className="mb-4 text-muted-foreground">
          {gone ? t`Mục di sản này không còn.` : ((error as Error | null)?.message ?? t`Không tải được mục di sản.`)}
        </p>
        <Button asChild size="sm" variant="outline" className="px-3 text-sm">
          <Link to={sitePagePath(base, "heritage")}>
            <IconArrowLeft className="mr-1.5 h-4 w-4" />
            {t`Về Di sản`}
          </Link>
        </Button>
      </div>
    );
  }
  return (
    <div className="container max-w-6xl py-8 md:py-10">
      <SiteCrumbs items={[{ label: t`Di sản`, to: sitePagePath(base, "heritage") }, { label: h.title }]} />
      <div className="mt-4 flex flex-wrap items-start gap-x-10 gap-y-8">
        <div className="min-w-0 max-w-3xl flex-[1_1_36rem]">
          <SiteHeritageView h={h} />
        </div>
        <SiteHeritageOthers currentId={itemId} />
      </div>
    </div>
  );
}
