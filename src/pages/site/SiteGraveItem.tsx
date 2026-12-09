import { t } from "@lingui/core/macro";
import { Link, useParams } from "react-router-dom";

import { IconArrowLeft } from "@/components/icons";
import { restingPlaceTitle } from "@/components/RestingPlaceArticle";
import { Button } from "@/components/ui/button";
import { usePageTitle } from "@/hooks/usePageTitle";
import { SitePartError } from "@/lib/queries/site-parts";
import { sitePagePath } from "@/lib/siteSections";

import { SiteCrumbs } from "./SiteListParts";
import { useSite } from "./siteContext";
import { SiteGravesOthers } from "./SiteGravesOthers";
import { SiteGraveView, useSiteGrave } from "./SiteGraveView";

/** Chi tiết một nơi an nghỉ trên trang dòng họ: cùng component với app quản trị, chỉ xem, không toạ độ / địa chỉ. */
export default function SiteGraveItem() {
  const { restingPlaceId = "" } = useParams<{ restingPlaceId: string }>();
  const { base } = useSite();
  const { data: g, isLoading, error } = useSiteGrave(restingPlaceId);
  usePageTitle(g ? restingPlaceTitle(g) : null, null);

  if (isLoading) return <p className="py-16 text-center text-muted-foreground">{t`Đang tải…`}</p>;
  if (error || !g) {
    const gone = error instanceof SitePartError && error.status === 404;
    return (
      <div className="container max-w-2xl py-16 text-center">
        <p className="mb-4 text-muted-foreground">
          {gone ? t`Nơi an nghỉ này không còn.` : ((error as Error | null)?.message ?? t`Không tải được nơi an nghỉ.`)}
        </p>
        <Button asChild size="sm" variant="outline" className="px-3 text-sm">
          <Link to={sitePagePath(base, "graves")}>
            <IconArrowLeft className="mr-1.5 h-4 w-4" />
            {t`Về Mộ phần & tro cốt`}
          </Link>
        </Button>
      </div>
    );
  }
  return (
    <div className="container max-w-6xl py-8 md:py-10">
      <SiteCrumbs items={[{ label: t`Mộ phần & tro cốt`, to: sitePagePath(base, "graves") }, { label: restingPlaceTitle(g) }]} />
      <div className="mt-4 flex flex-wrap items-start gap-x-10 gap-y-8">
        <div className="min-w-0 max-w-3xl flex-[1_1_36rem]">
          <SiteGraveView g={g} />
        </div>
        <SiteGravesOthers currentId={restingPlaceId} />
      </div>
    </div>
  );
}
