import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { IconArrowLeft, IconArrowRight, IconCalendar, IconChevronRight } from "@/components/icons";
import { SIDE_COLUMN_DIVIDERS, SIDE_COLUMN_LINK, SideColumnRowContent } from "@/components/SideColumn";
import { CARD_TEXT_ACTION } from "@/components/SectionCard";
import { DESKTOP_QUERY, useMediaQuery } from "@/hooks/useMediaQuery";
import { weekdayName } from "@/lib/formatDate";
import { describeDay } from "@/lib/almanac";
import { backgroundSuppressed } from "@/lib/background";
import {
  chiOfCanChi,
  hourCanChi,
  isGoodHourChi,
  quoteOfDay,
  WEEKDAY_TONE,
} from "@/lib/calendarView";
import { festivalsOn } from "@/lib/festivals";
import { getTheme, subscribeTheme, type Theme } from "@/lib/theme";
import { useActiveBackground, useThemeImages } from "@/lib/themes/runtime";
import type { UpcomingEvent } from "@/lib/upcomingEvents";
import { cn } from "@/lib/utils";

import { t } from "@lingui/core/macro";

function isDark(th: Theme): boolean {
  return (
    th === "dark" ||
    (th === "system" &&
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches)
  );
}

/** Giờ hiện tại (cập nhật mỗi phút) — chỉ dùng khi thẻ đang ở ngày hôm nay. */
function useNow(active: boolean): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, [active]);
  return now;
}

export function DayCard({
  iso,
  todayIso,
  onPrev,
  onNext,
  onToday,
  dayEvents,
  showSummary = true,
  detailHref,
}: {
  iso: string;
  todayIso: string;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  dayEvents?: UpcomingEvent[];
  /** Tắt khi phần chi tiết bên cạnh đã hiển thị thông tin và sự kiện. */
  showSummary?: boolean;
  detailHref?: string;
}) {
  const info = describeDay(iso);
  const isToday = iso === todayIso;
  const now = useNow(isToday);

  const [theme, setLocalTheme] = useState<Theme>(() => getTheme());
  useEffect(() => subscribeTheme(setLocalTheme), []);
  const dark = isDark(theme);
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const { hero } = useThemeImages();
  const { background } = useActiveBackground(dark);
  const picture = backgroundSuppressed()
    ? null
    : (hero ?? background?.url(dark, desktop) ?? null);

  if (!info) return null;
  const tone = WEEKDAY_TONE[info.weekday];
  const animal = chiOfCanChi(info.canChi.day);
  const festival = showSummary ? festivalsOn(iso)[0] : undefined;
  const quote = quoteOfDay(iso);
  const hour = isToday ? hourCanChi(info.canChi.day, now.getHours()) : null;
  const hourGood = hour ? isGoodHourChi(info, hour.chi) : null;
  const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

  const goodHoursText = info.aus.goodHours
    .map((h) => h.split(" (")[0])
    .join(", ");

  const zodiacTone = info.aus.good
    ? "border-emerald-600/40 text-emerald-700 dark:text-emerald-400"
    : "border-amber-600/40 text-amber-700 dark:text-amber-400";
  const hourTone = hourGood
    ? "text-emerald-600 dark:text-emerald-400"
    : "text-amber-600 dark:text-amber-400";

  return (
    <section className="mx-auto w-full min-w-0 overflow-hidden bg-card">
      <div className="relative isolate flex flex-col overflow-hidden">
        {picture ? (
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10 bg-cover bg-center"
            style={{ backgroundImage: `url(${picture})` }}
          />
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10 bg-gradient-to-b from-primary/15 to-primary/5"
          />
        )}
        {/* Lớp phủ bằng màu nền của thẻ: số ngày và chữ luôn đọc được trên mọi tranh. */}
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 backdrop-blur-[1px] bg-card/90"
        />

        {/* Góc trên: năm + tháng dương như tiêu đề tờ lịch; bên phải là nút về hôm nay và con giáp của ngày. */}
        <div className="grid h-12 grid-cols-2 items-center px-3 pt-1">
          <p className="text-left text-xs font-extrabold uppercase tracking-wide text-primary">
            {t`Tháng ${info.solar.month} · ${info.solar.year}`}
          </p>
          {!isToday ? (
            <button type="button" onClick={onToday} className={cn(CARD_TEXT_ACTION, "-mr-2 justify-self-end font-extrabold uppercase tracking-wide text-xs")}>
              {t`Về hôm nay`}
            </button>
          ) : (
            <p className="text-right text-xs font-extrabold uppercase tracking-wide text-primary">
              {animal ? `${animal.chi} (${animal.animal})` : null}
            </p>
          )}
        </div>

        {/* Số dương cực to ở giữa, hai mũi tên đối xứng hai bên. */}
        <div className="grid flex-1 grid-cols-[2.25rem_minmax(0,1fr)_2.25rem] items-center gap-1 px-2">
          <button
            type="button"
            onClick={onPrev}
            aria-label={t`Ngày trước`}
            className="inline-flex items-center justify-center justify-self-start rounded-full border bg-card/90 hover:bg-hover h-11 w-11"
          >
            <IconArrowLeft className="h-4 w-4" />
          </button>
          {/* Khung cố định: số một hay hai chữ số đều không làm đổi chiều cao / bề rộng tờ lịch. */}
          <div className="relative h-32 min-w-0">
            <span
              className="absolute inset-0 flex items-center justify-center whitespace-nowrap font-black leading-none tabular-nums text-red-600 dark:text-red-500 [--day-fs:7rem]"
              style={{
                fontSize: "var(--day-fs)",
                textShadow:
                  "2px 2px 0 rgba(212,160,23,.85), -1px -1px 0 rgba(212,160,23,.85), 2px -1px 0 rgba(212,160,23,.85), -1px 2px 0 rgba(212,160,23,.85)",
              }}
            >
              {info.solar.day}
            </span>
          </div>
          <button
            type="button"
            onClick={onNext}
            aria-label={t`Ngày sau`}
            className="inline-flex items-center justify-center justify-self-end rounded-full border bg-card/90 hover:bg-hover h-11 w-11"
          >
            <IconArrowRight className="h-4 w-4" />
          </button>
        </div>

        {festival && (
          <div className="order-last flex justify-center px-3 pb-3">
            <span className="max-w-full break-words rounded-md bg-primary px-3 py-1 text-center text-xs font-bold uppercase tracking-wide text-primary-foreground">
              {festival.name}
            </span>
          </div>
        )}

        <blockquote className="relative pb-3 pt-1 text-center px-3">
          <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">
            “{quote.text}”
          </p>
          <footer className="mt-0.5 text-xs text-muted-foreground">
            — {quote.kind}
          </footer>
        </blockquote>
      </div>

      <div className={cn("grid items-center border-y bg-primary/10 py-1.5 text-center text-xs font-bold uppercase tracking-wide", showSummary && "grid-cols-2 divide-x")}>
        <div className="px-1">
          <span className={`inline-block max-w-full break-words rounded-sm px-3 py-1 ${tone.chip}`}>
            {weekdayName(info.weekday)}
          </span>
        </div>
        {showSummary && (
          <span className="px-1 text-muted-foreground">
            {info.tietKhi ? t`Tiết ${info.tietKhi}` : info.napAm}
          </span>
        )}
      </div>
      <div className="bg-muted/30 text-center text-xs">
        <div className={cn("grid", (showSummary || hour) && "grid-cols-2 divide-x")}>
          <div className="flex flex-col items-center justify-center gap-1 px-1 py-3">
            <p className="text-4xl font-black leading-none tabular-nums text-primary">{info.lunar.day}</p>
            <p className="font-medium text-muted-foreground">
              {info.lunar.leap
                ? t`Tháng ${info.lunar.month} nhuận âm lịch`
                : t`Tháng ${info.lunar.month} âm lịch`}
            </p>
          </div>
          {(showSummary || hour) && (
            <div className="flex min-h-24 flex-col items-center justify-center gap-1 px-2 py-3 leading-snug">
              {showSummary && (
                <span className={`whitespace-nowrap rounded border px-2 py-0.5 font-bold uppercase tracking-wide ${zodiacTone}`}>
                  {info.aus.good ? t`Hoàng đạo` : t`Hắc đạo`}
                </span>
              )}
              {hour ? (
                <>
                  <p className="text-xl font-bold leading-none tabular-nums">{hhmm}</p>
                  {!showSummary && <p>{t`Giờ ${hour.name}`}</p>}
                  <p className={`font-medium ${hourTone}`}>
                    {hourGood ? t`Giờ hoàng đạo` : t`Giờ hắc đạo`}
                  </p>
                </>
              ) : (
                <div className="text-muted-foreground">
                  <p>{t`Giờ hoàng đạo`}</p>
                  <p>{goodHoursText}</p>
                </div>
              )}
            </div>
          )}
        </div>
        {showSummary && (
          <div className="space-y-1 border-t px-2 py-2">
            {/* Hai dòng cố định: không để dòng mới mở đầu bằng dấu "·". */}
            <p className="font-medium">{t`Ngày ${info.canChi.day}`} · {t`Tháng ${info.canChi.month}`}</p>
            <p className="font-medium">{t`Năm ${info.canChi.year}`}</p>
            <p className="flex flex-wrap justify-center gap-x-1 text-muted-foreground">
              <span className="whitespace-nowrap">{t`Trực ${info.truc.name}`}</span>
              <span className="whitespace-nowrap">· {t`Sao ${info.tu.short}`}</span>
              {hour && <span className="whitespace-nowrap">· {t`Giờ ${hour.name}`}</span>}
            </p>
          </div>
        )}
      </div>

      {/* Hiện tối đa hai sự kiện, phần còn lại gộp thành "+n". */}
      {(showSummary || dayEvents?.length === 0) && (
        <DayEvents events={dayEvents} />
      )}
      {detailHref && (
        <Link
          to={detailHref}
          className={cn(CARD_TEXT_ACTION, "min-h-11 w-full justify-center rounded-none border-t text-center no-underline focus-visible:ring-inset")}
        >
          {t`Xem chi tiết ngày này`}
        </Link>
      )}
    </section>
  );
}

function DayEvents({ events, sideColumn = false }: { events?: UpcomingEvent[]; sideColumn?: boolean }) {
  return (
    <div className={cn("flex min-h-9 flex-wrap items-center justify-center gap-1.5 px-3 py-1.5 text-center", !sideColumn && "border-t")}>
      {events?.slice(0, 2).map((e) => (
        <span
          key={e.key}
          className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-400 min-w-0 max-w-full break-words"
        >
          {e.title}
        </span>
      ))}
      {events?.length === 0 && (
        <span className="text-xs italic text-muted-foreground">
          {t`Không có giỗ hay sự kiện nào trong ngày`}
        </span>
      )}
      {events === undefined && (
        <span className="text-xs text-muted-foreground">
          {t`Chưa có dữ liệu sự kiện`}
        </span>
      )}
      {events && events.length > 2 && (
        <span className="shrink-0 text-xs font-medium text-muted-foreground">
          +{events.length - 2}
        </span>
      )}
    </div>
  );
}

const SIDE_DAY_NAV = "inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-hover";

export function SideDayCard({ iso, todayIso, onPrev, onNext, onToday, dayEvents, detailHref }: {
  iso: string;
  todayIso: string;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  dayEvents?: UpcomingEvent[];
  detailHref?: string;
}) {
  const info = describeDay(iso);
  if (!info) return null;
  const weekday = weekdayName(info.weekday);
  const goodHours = info.aus.goodHours.slice(0, 3).map((hour) => hour.split(" (")[0]).join(", ");

  return (
    <div className={`${SIDE_COLUMN_DIVIDERS} [&>*+*]:before:left-3.5`}>
      <div className="grid justify-items-center gap-0.5 px-3.5 pb-3.5 pt-2.5 text-center leading-[1.4]">
        <div className="flex w-full items-center justify-between text-sm font-semibold">
          <button type="button" onClick={onPrev} aria-label={t`Ngày trước`} className={SIDE_DAY_NAV}>
            <IconChevronRight aria-hidden="true" className="size-[18px] rotate-180" />
          </button>
          <span className="first-letter:uppercase">{t`${weekday}, ${info.solar.day}/${info.solar.month}`}</span>
          <button type="button" onClick={onNext} aria-label={t`Ngày sau`} className={SIDE_DAY_NAV}>
            <IconChevronRight aria-hidden="true" className="size-[18px]" />
          </button>
        </div>
        <strong className="font-serif text-[46px] leading-[1.1] text-primary">{info.lunar.day}</strong>
        <p className="text-[15px]">
          {info.lunar.leap
            ? t`Tháng ${info.lunar.month} nhuận âm lịch`
            : t`Tháng ${info.lunar.month} âm lịch`}
        </p>
        <p className="text-[13px] text-muted-foreground">{t`Ngày ${info.canChi.day} · Giờ tốt: ${goodHours}`}</p>
        {iso !== todayIso && (
          <button type="button" onClick={onToday} className={CARD_TEXT_ACTION}>{t`Về hôm nay`}</button>
        )}
      </div>
      <DayEvents events={dayEvents} sideColumn />
      {detailHref && (
        <div>
          <Link to={detailHref} className={SIDE_COLUMN_LINK}>
            <SideColumnRowContent icon={<IconCalendar />}>{t`Xem chi tiết ngày`}</SideColumnRowContent>
          </Link>
        </div>
      )}
    </div>
  );
}
