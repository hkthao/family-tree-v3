import { useMemo } from "react";
import { t } from "@lingui/core/macro";

import { AddEventButton } from "@/components/calendar/AddEventButton";
import { FoldCard } from "@/components/FoldCard";
import { UpcomingEventList } from "@/components/UpcomingEventList";
import type { AnniversaryCandidate, EventRow } from "@/lib/queries/events";
import type { PersonForTree } from "@/lib/queries/tree";
import { computeClanUpcoming } from "@/lib/upcomingEvents";

/** Ngày giỗ trong 30 ngày tới, ở tab Lịch. */
export function UpcomingMemorialsCard({ clanId, persons, events, anniversaries, addTo, onOpenEvent }: {
  clanId: string;
  /** Ba nguồn dữ liệu là `undefined` khi còn đang tải. */
  persons: PersonForTree[] | undefined;
  events: EventRow[] | undefined;
  anniversaries: AnniversaryCandidate[] | undefined;
  /** Đường dẫn thêm sự kiện; bỏ trống khi không có quyền sửa. */
  addTo?: string;
  onOpenEvent: (id: string) => void;
}) {
  const memorials = useMemo(() => {
    if (!persons || !events || !anniversaries) return undefined;
    const ids = new Set(events.filter((e) => e.event_type === "memorial").map((e) => e.id));
    return computeClanUpcoming({ today: new Date(), daysAhead: 30, persons, events, anniversaries })
      .filter((e) => e.daysUntil < 30 && (e.kind === "anniversary" || (e.eventId && ids.has(e.eventId))))
      .slice(0, 6);
  }, [persons, events, anniversaries]);

  return (
    <FoldCard
      title={t`Giỗ sắp tới`}
      subtitle={t`Xem những ngày giỗ trong 30 ngày tới.`}
      bodyClassName=""
      footer={addTo && (
        <AddEventButton to={addTo} />
      )}
    >
      {!memorials ? (
        <p className="px-4 py-3 text-sm text-muted-foreground">{t`Đang tải…`}</p>
      ) : memorials.length ? (
        <UpcomingEventList events={memorials} clanId={clanId} onOpenEvent={onOpenEvent} />
      ) : (
        <p className="px-4 py-3 text-sm text-muted-foreground">{t`Không có ngày giỗ trong 30 ngày tới.`}</p>
      )}
    </FoldCard>
  );
}
