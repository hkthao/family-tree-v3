import { Button } from "@/components/ui/button";
import type { UpcomingEvent } from "@/lib/upcomingEvents";
import { describeDay } from "@/lib/almanac";
import { festivalsOn } from "@/lib/festivals";
import { Link } from "react-router-dom";

import { t } from "@lingui/core/macro";

export function MobileDaySummary({
  iso,
  dayEvents,
  onClose,
}: {
  iso: string;
  dayEvents: UpcomingEvent[];
  onClose: () => void;
}) {
  const info = describeDay(iso);
  if (!info) return null;
  const festivals = festivalsOn(iso);
  return (
    <div className="space-y-2.5">
      <p className="text-base font-semibold leading-snug">
        {info.aus.good ? t`Ngày tốt (Hoàng đạo)` : t`Ngày xấu (Hắc đạo)`}
      </p>
      <p className="!mt-0.5 text-sm text-muted-foreground">
        {info.lunar.day}/{info.lunar.month} · {t`Ngày ${info.canChi.day}`} · {t`Năm ${info.canChi.year}`}
      </p>
      <div className="space-y-2">
        {festivals.length || dayEvents.length ? (
          <>
            {festivals.map((festival) => (
              <p key={festival.key} className="rounded-lg border bg-card px-3 py-2.5 font-medium">
                {festival.name}
              </p>
            ))}
            {dayEvents.map((event) => (
              <p key={event.key} className="rounded-lg border bg-card px-3 py-2.5 font-medium">
                {event.title}
              </p>
            ))}
          </>
        ) : (
          <p className="text-sm text-muted-foreground">{t`Chưa có lễ hoặc sự kiện trong ngày này.`}</p>
        )}
      </div>
      <div className="flex flex-wrap gap-2 pt-1">
      <Button type="button" variant="outline" className="min-h-11 flex-1 whitespace-nowrap" onClick={onClose}>
        {t`Xem chi tiết ngày`}
      </Button>
      <Link
        className="inline-flex min-h-11 flex-1 items-center justify-center whitespace-nowrap rounded-full bg-primary px-4 font-semibold text-primary-foreground"
        to={`?muc=su-kien&add=1&date=${iso}`}
      >
        {t`Thêm sự kiện`}
      </Link>
      </div>
    </div>
  );
}
