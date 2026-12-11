import { useEffect, useState } from "react";

import { IconArrowLeft, IconArrowRight } from "@/components/icons";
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

/**
 * "Tờ lịch ngày": thẻ lớn của MỘT ngày — số dương to có vòng, thứ tô màu, tranh nền theo chủ đề của dòng họ
 * (ảnh bìa `hero`, không có thì hình nền chủ đề, không có nữa thì dải màu chủ đạo), câu ca dao / tục ngữ trong ngày và
 * dải ba ô Giờ / Ngày âm / Tháng âm kèm can chi, trực, hoàng đạo.
 */
export function DayCard({
  iso,
  todayIso,
  onPrev,
  onNext,
  onToday,
  dayEvents,
}: {
  iso: string;
  todayIso: string;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  dayEvents: UpcomingEvent[];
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
  const festivals = festivalsOn(iso);
  const quote = quoteOfDay(iso);
  const hour = isToday ? hourCanChi(info.canChi.day, now.getHours()) : null;
  const hourGood = hour ? isGoodHourChi(info, hour.chi) : null;
  const banner = festivals.length
    ? festivals.map((f) => f.name).join(" · ")
    : info.tietKhi
      ? t`Tiết ${info.tietKhi}`
      : t`Ngày ${info.canChi.day}`;
  const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

  return (
    <section className="mx-auto w-full max-w-sm overflow-hidden rounded-md border bg-card shadow-md">
      <div className="bg-primary px-3 py-1.5 text-center text-xs font-medium text-primary-foreground sm:text-sm">
        {banner}
      </div>

      <div className="relative isolate flex min-h-[26rem] flex-col overflow-hidden">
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
          className="absolute inset-0 -z-10 bg-card/70 backdrop-blur-[1px]"
        />

        {/* Hàng đầu: tháng–năm · Về hôm nay · con giáp của ngày — cùng một hàng, cùng chiều cao, căn đều hai bên. */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1 px-3 pt-3">
          <span className="justify-self-start whitespace-nowrap rounded-full border bg-card/90 px-2 py-1 text-[11px] font-medium sm:px-2.5 sm:text-xs">
            {t`Tháng ${info.solar.month} · ${info.solar.year}`}
          </span>
          {isToday ? (
            <span aria-hidden="true" />
          ) : (
            <button
              type="button"
              onClick={onToday}
              className="justify-self-center whitespace-nowrap rounded-full border border-primary/40 bg-card/90 px-2 py-1 text-[11px] font-medium sm:px-2.5 sm:text-xs text-primary hover:bg-primary/10"
            >
              {t`Về hôm nay`}
            </button>
          )}
          {animal ? (
            <span className="justify-self-end whitespace-nowrap rounded-full border bg-card/90 px-2 py-1 text-[11px] font-medium sm:px-2.5 sm:text-xs">
              <span className="max-sm:hidden">{t`Ngày`} </span>
              {`${animal.chi} (${animal.animal})`}
            </span>
          ) : (
            <span aria-hidden="true" />
          )}
        </div>

        {/* Giữa: số ngày to có vòng; hai mũi tên đối xứng hai bên, cùng tâm với vòng. */}
        <div className="grid grid-cols-[2.5rem_1fr_2.5rem] flex-1 items-center gap-1 px-2 pb-4 pt-3">
          <button
            type="button"
            onClick={onPrev}
            aria-label={t`Ngày trước`}
            className="inline-flex h-10 w-10 items-center justify-center justify-self-start rounded-full border bg-card/90 hover:bg-muted"
          >
            <IconArrowLeft className="h-5 w-5" />
          </button>

          <div className="flex min-w-0 flex-col items-center gap-2.5 text-center">
            <div
              className={`grid h-28 w-28 place-items-center rounded-full border-4 border-primary/40 bg-card/90 shadow-inner sm:h-36 sm:w-36 ${tone.text}`}
            >
              <span className="text-6xl font-bold leading-none tabular-nums">
                {info.solar.day}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <span
                className={`rounded-md px-3 py-1 text-xs font-bold uppercase tracking-wider ${tone.chip}`}
              >
                {weekdayName(info.weekday)}
              </span>
              {festivals.map((f) => (
                <span
                  key={f.key}
                  className="rounded-md bg-primary px-3 py-1 text-xs font-bold uppercase tracking-wide text-primary-foreground"
                >
                  {f.name}
                </span>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={onNext}
            aria-label={t`Ngày sau`}
            className="inline-flex h-10 w-10 items-center justify-center justify-self-end rounded-full border bg-card/90 hover:bg-muted"
          >
            <IconArrowRight className="h-5 w-5" />
          </button>
        </div>
      </div>

      <blockquote className="border-t px-4 py-3 text-center">
        <p className="whitespace-pre-line text-sm italic leading-relaxed sm:text-base">
          “{quote.text}”
        </p>
        <footer className="mt-1 text-xs text-muted-foreground">
          — {quote.kind}
        </footer>
      </blockquote>

      <div className="grid grid-cols-3 divide-x border-t bg-muted/30 text-center">
        <div className="px-2 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            {t`Giờ`}
          </p>
          {hour ? (
            <>
              <p className="text-3xl font-bold tabular-nums">{hhmm}</p>
              <p className="text-xs leading-snug">
                {t`Giờ ${hour.name}`}
                <span
                  className={`block font-medium ${hourGood ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`}
                >
                  {hourGood ? t`Hoàng đạo` : t`Hắc đạo`}
                </span>
              </p>
            </>
          ) : (
            <>
              <p className="text-3xl font-bold tabular-nums">
                {info.aus.goodHours.length}
              </p>
              <p className="text-xs leading-snug">
                {t`giờ hoàng đạo`}
                <span className="block text-muted-foreground">
                  {info.aus.goodHours
                    .slice(0, 3)
                    .map((h) => h.split(" (")[0])
                    .join(", ")}
                  …
                </span>
              </p>
            </>
          )}
        </div>
        <div className="px-2 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            {t`Ngày âm`}
          </p>
          <p className="text-3xl font-bold tabular-nums text-primary">
            {info.lunar.day}
          </p>
          <p className="text-xs leading-snug">
            {t`Ngày ${info.canChi.day}`}
            <span className="block text-muted-foreground">
              {t`Trực ${info.truc.name}`}
            </span>
          </p>
          <span
            className={`mt-1 inline-block rounded border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
              info.aus.good
                ? "border-emerald-600/40 text-emerald-700 dark:text-emerald-400"
                : "border-amber-600/40 text-amber-700 dark:text-amber-400"
            }`}
          >
            {info.aus.good ? t`Hoàng đạo` : t`Hắc đạo`}
          </span>
        </div>
        <div className="px-2 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            {t`Tháng`}
          </p>
          <p className="text-3xl font-bold tabular-nums text-primary">
            {info.lunar.month}
            {info.lunar.leap ? (
              <span className="ml-1 align-top text-xs font-semibold">
                {t`nhuận`}
              </span>
            ) : null}
          </p>
          <p className="text-xs leading-snug">
            {t`Tháng ${info.canChi.month}`}
            <span className="block text-muted-foreground">
              {t`Năm ${info.canChi.year}`}
            </span>
          </p>
        </div>
      </div>

      {dayEvents.length > 0 && (
        <div className="flex flex-wrap gap-1.5 border-t px-3 py-2">
          {dayEvents.slice(0, 6).map((e) => (
            <span
              key={e.key}
              className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-400"
            >
              {e.title}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
