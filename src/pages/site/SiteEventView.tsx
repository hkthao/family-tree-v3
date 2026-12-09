import { t } from "@lingui/core/macro";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { Link } from "react-router-dom";

import { EventDetailBody } from "@/components/EventDetailBody";
import { IconUser } from "@/components/icons";
import { kindLabel } from "@/components/UpcomingEventRow";
import { eventDateLines } from "@/lib/eventDetail";
import { fetchSiteEvents } from "@/lib/queries/site-parts";
import { shareUpcoming } from "@/lib/shareUpcoming";
import { sitePagePath } from "@/lib/siteSections";
import type { UpcomingEvent } from "@/lib/upcomingEvents";

import { useSite } from "./siteContext";

/** Sự kiện sắp tới (giỗ tính từ cây + sự kiện chung) và ghi chú theo mã sự kiện — dùng chung cho danh sách, ngăn kéo và trang riêng. */
export function useSiteEvents() {
  const { access, data } = useSite();
  const events = useQuery({
    queryKey: ["site", access.token ?? access.clanId, "events"],
    queryFn: () => fetchSiteEvents(access),
    retry: false,
  });
  const upcoming = useMemo(() => shareUpcoming({ ...data, events: events.data?.items ?? [] }, 400), [data, events.data]);
  const notes = useMemo(() => new Map((events.data?.items ?? []).map((e) => [e.id, e.notes])), [events.data]);
  return { upcoming, notes, isLoading: events.isLoading, error: events.error as Error | null };
}

/** Nội dung chi tiết một sự kiện / ngày giỗ trên trang dòng họ (chỉ xem). */
export function SiteEventView({ ev, notes }: { ev: UpcomingEvent; notes?: string | null }) {
  const { base } = useSite();
  return (
    <EventDetailBody
      kicker={kindLabel(ev.kind)}
      title={ev.title}
      dateLines={eventDateLines(ev)}
      notes={notes ?? null}
      links={
        ev.kind === "anniversary" && ev.personId ? (
          <Link to={sitePagePath(base, "person", ev.personId)} className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline">
            <IconUser className="h-4 w-4" /> {t`Xem hồ sơ người được giỗ`}
          </Link>
        ) : null
      }
    />
  );
}
