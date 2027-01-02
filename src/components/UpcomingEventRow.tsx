import { type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";

import { IconArrowRight, IconCalendar, IconChevronRight, IconSparkles } from "@/components/icons";
import { RowMenu, type RowAction } from "@/components/ui/row-menu";
import { RowLeading } from "@/components/ui/row-leading";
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
  /** Compact editorial rows used by the Events page. */
  eventPageStyle?: boolean;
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
  eventPageStyle,
}: Props) {
  const navigate = useNavigate();
  const open = onOpenDetail ? () => onOpenDetail(event)
    : event.eventId && onOpenEvent ? () => onOpenEvent(event.eventId!)
    : event.restingPlaceId ? () => navigate(`/clans/${clanId}/graves/${event.restingPlaceId}`)
    : event.personId ? () => navigate(`/clans/${clanId}/people/${event.personId}`)
    : undefined;
  const actions: RowAction[] = [];
  if (!readOnly) {
    if (open) actions.push({ label: t`Xem chi tiết`, icon: <IconArrowRight />, onSelect: open });
    if (onCreateCard) actions.push({ label: t`Tạo thiệp`, icon: <IconSparkles />, onSelect: () => onCreateCard(event) });
    if (variant === "card" && !eventPageStyle) {
      actions.push({ label: t`Xem ngày →`, icon: <IconCalendar />, onSelect: () => navigate(`/clans/${clanId}/xem-ngay?date=${event.date}`) });
    }
  }
  const menu = actions.length > 0 && <RowMenu label={t`Thao tác sự kiện`} actions={actions} />;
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

  if (eventPageStyle) {
    const isoParts = event.date.split("-");
    const dateLabel = isoParts.length === 3 ? `${isoParts[2]}/${isoParts[1]}/${isoParts[0]}` : event.date;
    return (
      <div className="flex min-h-[76px] items-center gap-2 px-3 py-2.5">
        {wrap(
          <>
            <RowLeading multiline className="w-[50px] shrink-0 rounded-xl bg-primary/10 py-1 text-center text-primary">
              <div className="text-2xl font-semibold leading-7">{day}</div>
              <div className="text-xs">Th{String(month).padStart(2, "0")}</div>
            </RowLeading>
            <div className="min-w-0 flex-1 py-0.5 text-left">
              <p className="line-clamp-2 text-[17px] font-medium leading-snug">{event.title}</p>
              <p className="truncate text-sm text-muted-foreground">{[dateLabel, kindLabel(event.kind), event.subtitle, canChi && formatCanChiShort(canChi)].filter(Boolean).join(" · ")}</p>
              <p className={`text-sm ${countdownClass(event.daysUntil)}`}>{countdown}</p>
            </div>
          </>,
          "flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left",
        )}
        {menu}
      </div>
    );
  }

  // ── Card dọc (chế độ lưới) ──────────────────────────────────────
  if (variant === "card") {
    return (
      <div className="flex h-full flex-col gap-2 p-4 rounded-xl border bg-card shadow-sm hover:border-primary transition-colors">
        {wrap(
          <>
            <div className="flex items-start justify-between gap-2">
              <div className="flex-shrink-0 w-12 text-center rounded-md bg-primary/15 text-primary py-1">
                <div className="text-xs uppercase tracking-wide text-primary">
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
              <p className="truncate text-sm text-muted-foreground">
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
        {menu && <div className="self-end">{menu}</div>}
      </div>
    );
  }

  // ── Dòng kiểu danh sách Apple: cả dòng bấm được, không khung riêng; đường kẻ do danh sách vẽ. ──
  const pressable = !readOnly && !!((event.eventId && onOpenEvent) || event.restingPlaceId || event.personId);
  const row = wrap(
    <>
      <RowLeading multiline className="w-11 shrink-0 text-center">
        <span className={`block font-semibold leading-none tabular-nums ${emphasised ? "text-3xl text-primary" : "text-2xl"}`}>{day}</span>
        <span className="mt-0.5 block text-xs text-muted-foreground">Th {month}</span>
      </RowLeading>
      {/* Điện thoại: "Còn N ngày" nằm dưới dòng phụ để chữ được trọn bề ngang. */}
      <span className="flex min-w-0 flex-1 flex-col items-start sm:flex-row sm:items-center sm:gap-3">
      <span className="min-w-0 self-stretch sm:flex-1 sm:self-center">
        <span className="line-clamp-2 break-words text-[17px] font-medium leading-snug">{event.title}</span>
        <span className="block truncate text-sm text-muted-foreground">
          {[event.subtitle || kindLabel(event.kind), canChi && formatCanChiShort(canChi)].filter(Boolean).join(" · ")}
        </span>
      </span>
      {!emphasised && <span className={`shrink-0 whitespace-nowrap text-sm ${countdownClass(event.daysUntil)}`}>{countdown}</span>}
      </span>
      {(pressable || onOpenDetail) && !onCreateCard && <IconChevronRight className="size-4 shrink-0 text-muted-foreground" />}
    </>,
    `flex min-h-16 w-full min-w-0 items-center gap-3 px-4 py-2 text-left ${pressable || onOpenDetail ? "hover:bg-hover" : ""}`,
  );
  return onCreateCard && !readOnly ? <div className="flex items-center pr-2">{row}{menu}</div> : row;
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
