import { t } from "@lingui/core/macro";
import { Link, useParams } from "react-router-dom";

import { IconArrowLeft } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { usePageTitle } from "@/hooks/usePageTitle";
import { findEventByRef } from "@/lib/eventDetail";
import { sitePagePath } from "@/lib/siteSections";

import { SiteCrumbs } from "./SiteListParts";
import { SiteEventView, useSiteEvents } from "./SiteEventView";
import { useSite } from "./siteContext";

/** Trang riêng của một sự kiện / ngày giỗ (link chia sẻ được): /su-kien/<loại>~<id>. */
export default function SiteEventItem() {
  const { ref = "" } = useParams<{ ref: string }>();
  const { base } = useSite();
  const { upcoming, notes, isLoading, error } = useSiteEvents();
  const ev = findEventByRef(upcoming, ref);
  usePageTitle(ev?.title ?? null, null);

  if (isLoading) return <p className="py-16 text-center text-muted-foreground">{t`Đang tải…`}</p>;
  if (!ev) {
    return (
      <div className="container max-w-2xl py-16 text-center">
        <p className="mb-4 text-muted-foreground">{error?.message ?? t`Sự kiện này không còn hoặc chưa tới kỳ.`}</p>
        <Button asChild size="sm" variant="outline" className="px-3 text-sm">
          <Link to={sitePagePath(base, "events")}>
            <IconArrowLeft className="mr-1.5 h-4 w-4" />
            {t`Về Sự kiện & giỗ`}
          </Link>
        </Button>
      </div>
    );
  }
  return (
    <div className="container max-w-6xl py-8 md:py-10">
      <SiteCrumbs items={[{ label: t`Sự kiện & giỗ`, to: sitePagePath(base, "events") }, { label: ev.title }]} />
      <div className="mt-6 max-w-2xl rounded-2xl border bg-card p-6">
        <SiteEventView ev={ev} notes={ev.eventId ? notes.get(ev.eventId) : null} />
      </div>
    </div>
  );
}
