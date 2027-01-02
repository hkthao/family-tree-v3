import { t } from "@lingui/core/macro";
import { Link } from "react-router-dom";

import type { UpcomingEvent } from "@/lib/upcomingEvents";

/**
 * Một hàng sự kiện GỌN (ô ngày bên trái; tên ở trên, đếm ngược + loại ở dòng phụ) — dùng trong thẻ "Hôm nay" ở
 * Tổng quan. Nhãn dài được phép xuống dòng trên màn hẹp.
 */
export function UpcomingCompactRow({
  event,
  clanId,
}: {
  event: UpcomingEvent;
  clanId: string;
}) {
  const dt = new Date(event.date + "T00:00:00");
  const day = dt.getDate();
  const month = dt.getMonth() + 1;
  const countdown =
    event.daysUntil === 0
      ? t`Hôm nay`
      : event.daysUntil === 1
        ? t`Ngày mai`
        : t`Còn ${event.daysUntil} ngày`;

  const kindLabel =
    event.kind === "birthday"
      ? t`Sinh nhật`
      : event.kind === "anniversary"
        ? t`Ngày giỗ`
        : t`Sự kiện`;

  const inner = (
    <>
      <div className="flex min-h-9 w-7 shrink-0 flex-col items-center justify-center self-start rounded-md bg-soft text-primary">
        <span className="text-base font-bold leading-none tabular-nums">{day}</span>
        <span className="mt-0.5 text-[11px] leading-none">{t`Th${month}`}</span>
      </div>
      <div className="min-w-0 flex-1">
        <p>{event.title}</p>
        <p className="text-[13px] text-muted-foreground">
          {countdown}
          <span className="sr-only">{` · ${kindLabel}`}</span>
          {event.subtitle ? ` · ${event.subtitle}` : ""}
        </p>
      </div>
    </>
  );

  return (
    <li>
      {event.personId ? (
        <Link
          to={`/clans/${clanId}/people/${event.personId}`}
          className="overview-event overview-row"
        >
          {inner}
        </Link>
      ) : (
        <div className="overview-row">{inner}</div>
      )}
    </li>
  );
}
