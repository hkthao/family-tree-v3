import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import { IconSparkles } from "@/components/icons";
import { formatCanChiShort, getCanChiForSolarDate } from "@/lib/lunarDate";
import type { UpcomingEvent } from "@/lib/upcomingEvents";

import { t } from "@lingui/core/macro";
interface Props {
  event: UpcomingEvent;
  clanId: string;
  /**
   * When true, render at full prominence (used for "Hôm nay" rows on
   * the Today page). Bumps the calendar tile, adds a subtle accent
   * border, and removes the countdown badge (always "Hôm nay").
   */
  emphasised?: boolean;
  /**
   * "row" (default) = ngang, cho danh sách 1 cột. "card" = dọc, đều
   * chiều cao, cho chế độ xem lưới nhiều cột.
   */
  variant?: "row" | "card";
  /**
   * Khi sự kiện là của dòng họ (custom / tảo mộ, có eventId) → bấm sẽ
   * MỞ CHI TIẾT SỰ KIỆN thay vì nhảy sang trang người liên quan.
   */
  onOpenEvent?: (eventId: string) => void;
  /** Bấm "Thiệp" để tạo nhanh thiệp chia sẻ cho sự kiện này (lan toả). */
  onCreateCard?: (ev: UpcomingEvent) => void;
  /**
   * Chế độ chỉ xem (trang chia sẻ công khai): không link sang người/mộ, không nút Thiệp,
   * không "Xem ngày →" — vì người xem không ở trong app của dòng họ.
   */
  readOnly?: boolean;
  /** Bấm cả dòng để xem chi tiết (hoạt động cả ở chế độ chỉ xem — trang dòng họ công khai mở ngăn kéo). */
  onOpenDetail?: (ev: UpcomingEvent) => void;
}

/** Lớp màu cho nhãn "Còn N ngày" theo độ gấp. */
function countdownClass(daysUntil: number): string {
  return daysUntil <= 1
    ? "text-primary font-semibold"
    : daysUntil <= 7
      ? "text-accent font-medium"
      : "text-muted-foreground";
}

/**
 * One upcoming event row — used by the Events page and the Today
 * page. Calendar tile (Th/day) on the left, title + kind + cần chi
 * in the middle, countdown badge on the right. Clicking navigates
 * to the person's detail page when the event is tied to one.
 */
export function UpcomingEventRow({
  event,
  clanId,
  emphasised,
  variant = "row",
  onOpenEvent,
  onCreateCard,
  readOnly,
  onOpenDetail,
}: Props) {
  const renderThiep = (full?: boolean) =>
    onCreateCard && !readOnly ? (
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onCreateCard(event);
        }}
        className={`inline-flex items-center justify-center gap-1 rounded-md border border-primary/40 bg-primary/10 px-2.5 py-1.5 text-sm font-medium text-primary hover:bg-primary/20 whitespace-nowrap ${full ? "w-full" : ""}`}
        title={t`Tạo thiệp chia sẻ`}
      >
        <IconSparkles className="h-4 w-4" />
        {t`Thiệp`}
      </button>
    ) : null;
  const dt = new Date(event.date + "T00:00:00");
  const day = dt.getDate();
  const month = dt.getMonth() + 1;
  const countdown =
    event.daysUntil === 0
      ? t`Hôm nay`
      : event.daysUntil === 1
        ? t`Ngày mai`
        : t`Còn ${event.daysUntil} ngày`;
  const canChi = getCanChiForSolarDate(event.date);

  const wrap = (node: ReactNode, className = "block h-full") => {
    if (onOpenDetail)
      return (
        <button type="button" onClick={() => onOpenDetail(event)} className={className}>
          {node}
        </button>
      );
    if (readOnly) return <div className={className}>{node}</div>;
    // Sự kiện của dòng họ (có eventId) → mở chi tiết sự kiện.
    if (event.eventId && onOpenEvent)
      return (
        <button
          type="button"
          onClick={() => onOpenEvent(event.eventId!)}
          className={className}
        >
          {node}
        </button>
      );
    if (event.restingPlaceId)
      return (
        <Link
          to={`/clans/${clanId}/graves/${event.restingPlaceId}`}
          className={className}
        >
          {node}
        </Link>
      );
    if (event.personId)
      return (
        <Link
          to={`/clans/${clanId}/people/${event.personId}`}
          className={className}
        >
          {node}
        </Link>
      );
    return <div className={className}>{node}</div>;
  };

  // ── Card dọc (chế độ lưới) ──────────────────────────────────────
  if (variant === "card") {
    return (
      <div className="flex h-full flex-col gap-2 p-4 rounded-xl border bg-card shadow-sm hover:border-primary transition-colors">
        {wrap(
          <>
            <div className="flex items-start justify-between gap-2">
              <div className="flex-shrink-0 w-12 text-center rounded-md bg-primary/15 text-primary py-1">
                <div className="text-[10px] uppercase tracking-wide text-primary/80">
                  Th {month}
                </div>
                <div className="text-2xl font-semibold leading-none">{day}</div>
              </div>
              <span
                className={`text-xs whitespace-nowrap ${countdownClass(event.daysUntil)}`}
              >
                {countdown}
              </span>
            </div>
            <p className="text-sm sm:text-base font-semibold leading-snug line-clamp-2">
              {event.title}
            </p>
            <div>
              <p className="text-sm text-muted-foreground">
                {kindLabel(event.kind)}
                {event.subtitle ? ` • ${event.subtitle}` : ""}
              </p>
              {canChi && (
                <p className="hidden sm:block text-xs text-muted-foreground/80 truncate">
                  {formatCanChiShort(canChi)}
                </p>
              )}
            </div>
          </>,
          "flex flex-1 flex-col gap-2 text-left",
        )}
        {renderThiep(true)}
        {!readOnly && (
          <Link
            to={`/clans/${clanId}/xem-ngay?date=${event.date}`}
            className="text-xs text-primary hover:underline"
            title={t`Xem ngày tốt/xấu, giờ hoàng đạo của ngày này`}
          >
            {t`Xem ngày →`}
          </Link>
        )}
      </div>
    );
  }

  // Phần bấm được (ngày + tiêu đề) — nằm trái trong thẻ.
  const clickable = wrap(
    <>
      <div
        className={`flex-shrink-0 text-center rounded-md ${
          emphasised ? "w-16 py-1 bg-primary/10" : "w-14"
        }`}
      >
        <div className="text-xs text-muted-foreground">Th {month}</div>
        <div
          className={`font-semibold leading-none ${
            emphasised ? "text-3xl text-primary mt-0.5" : "text-2xl"
          }`}
        >
          {day}
        </div>
      </div>
      <div className="min-w-0">
        <p
          className={`font-semibold line-clamp-2 ${emphasised ? "text-lg" : "text-base"}`}
        >
          {event.title}
        </p>
        <p className="text-sm text-muted-foreground">
          {kindLabel(event.kind)}
          {event.subtitle ? ` • ${event.subtitle}` : ""}
        </p>
        {canChi && (
          <p className="text-xs text-muted-foreground/80 truncate">
            {formatCanChiShort(canChi)}
          </p>
        )}
      </div>
    </>,
    "flex items-center gap-3 sm:gap-4 min-w-0 flex-1 text-left",
  );

  // Cụm phải trong thẻ: "Còn N ngày" + nút Thiệp.
  return (
    <div
      className={`flex items-center justify-between gap-3 p-3 sm:p-4 rounded-md border bg-card hover:border-primary transition-colors ${
        emphasised ? "border-primary/40 shadow-sm bg-primary/5" : ""
      }`}
    >
      {clickable}
      <div className="flex flex-col items-end gap-1.5 shrink-0">
        {!emphasised && (
          <span
            className={`text-sm whitespace-nowrap ${countdownClass(event.daysUntil)}`}
          >
            {countdown}
          </span>
        )}
        {renderThiep()}
        {!readOnly && (
          <Link
            to={`/clans/${clanId}/xem-ngay?date=${event.date}`}
            className="text-xs text-primary hover:underline whitespace-nowrap"
            title={t`Xem ngày tốt/xấu, giờ hoàng đạo của ngày này`}
          >
            {t`Xem ngày →`}
          </Link>
        )}
      </div>
    </div>
  );
}

export function kindLabel(k: UpcomingEvent["kind"]): string {
  switch (k) {
    case "birthday":
      return t`Sinh nhật`;
    case "anniversary":
      return t`Ngày giỗ`;
    case "tomb_visit":
      return t`Tảo mộ / Chạp họ`;
    case "custom":
      return t`Sự kiện`;
    case "festival":
      return t`Lễ, tết`;
  }
}
