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
  const { hero, footer, corner } = useThemeImages();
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
  const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

  const weekdayEn = new Date(
    Date.UTC(2023, 0, 1 + info.weekday),
  ).toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
  const goodHoursText = info.aus.goodHours
    .map((h) => h.split(" (")[0])
    .join(", ");

  return (
    <section className="mx-auto w-full max-w-sm md:max-w-lg overflow-hidden rounded-md border bg-card shadow-md">
      <div className="relative isolate flex min-h-[27rem] md:min-h-[29rem] flex-col overflow-hidden">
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
          className="absolute inset-0 -z-10 bg-card/75 backdrop-blur-[1px]"
        />

        {/* Hai hình trang trí theo chủ đề ở hai bên chân số ngày (như tranh hai bên tờ lịch bloc). */}
        {backgroundSuppressed() ? null : (
          <>
            {footer && (
              <img
                src={footer}
                alt=""
                aria-hidden="true"
                loading="lazy"
                className="pointer-events-none absolute bottom-0 opacity-60 left-2 h-20 w-20 md:h-24 md:w-24 object-contain object-bottom"
              />
            )}
            {corner && (
              <img
                src={corner}
                alt=""
                aria-hidden="true"
                loading="lazy"
                className="pointer-events-none absolute bottom-0 opacity-60 right-2 h-20 w-20 md:h-24 md:w-24 object-contain object-bottom"
              />
            )}
          </>
        )}

        {/* Góc trên: năm + tháng dương như tiêu đề tờ lịch; bên phải là nút về hôm nay và con giáp của ngày. */}
        <div className="flex items-start justify-between gap-2 px-3 pt-3">
          <div className="leading-none">
            <p className="text-lg font-black tracking-tight text-amber-600 dark:text-amber-400">
              {info.solar.year}
            </p>
            <p className="mt-1 text-sm font-extrabold uppercase tracking-wide text-primary">{t`Tháng ${info.solar.month}`}</p>
          </div>
          <div className="flex flex-col items-end gap-1">
            {!isToday && (
              <button
                type="button"
                onClick={onToday}
                className="whitespace-nowrap rounded-full border border-primary/40 bg-card/90 px-2 py-1 text-[11px] font-medium text-primary hover:bg-primary/10"
              >
                {t`Về hôm nay`}
              </button>
            )}
            {animal && (
              <span className="whitespace-nowrap rounded-full border bg-card/90 px-2 py-1 text-[11px] font-medium">
                <span className="max-sm:hidden">{t`Ngày`} </span>
                {`${animal.chi} (${animal.animal})`}
              </span>
            )}
          </div>
        </div>

        {/* Số dương cực to ở giữa, hai mũi tên đối xứng hai bên. */}
        <div className="grid flex-1 grid-cols-[2.5rem_1fr_2.5rem] items-center gap-1 px-2">
          <button
            type="button"
            onClick={onPrev}
            aria-label={t`Ngày trước`}
            className="inline-flex h-10 w-10 items-center justify-center justify-self-start rounded-full border bg-card/90 hover:bg-muted"
          >
            <IconArrowLeft className="h-5 w-5" />
          </button>
          {/* Khung cố định: số một hay hai chữ số đều không làm đổi chiều cao / bề rộng tờ lịch. */}
          <div className="relative h-44 min-w-0 md:h-52">
            <span
              className="absolute inset-0 flex items-center justify-center whitespace-nowrap font-black leading-none tabular-nums text-red-600 [--day-fs:10rem] md:[--day-fs:12.5rem] dark:text-red-500"
              style={{
                fontSize: "var(--day-fs)",
                transform: "scaleY(1.3)",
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
            className="inline-flex h-10 w-10 items-center justify-center justify-self-end rounded-full border bg-card/90 hover:bg-muted"
          >
            <IconArrowRight className="h-5 w-5" />
          </button>
        </div>

        {/* Luôn chừa đúng một hàng cho chip lễ (kể cả ngày thường) để thẻ không đổi chiều cao; tên dài thì cắt "…". */}
        <div className="flex h-7 items-center justify-center gap-1.5 overflow-hidden px-[5rem] md:px-28">
          {festivals.slice(0, 1).map((f) => (
            <span
              key={f.key}
              className="max-w-full truncate rounded-md bg-primary px-3 py-1 text-xs font-bold uppercase tracking-wide text-primary-foreground"
            >
              {f.name}
            </span>
          ))}
        </div>

        <blockquote className="relative px-[5rem] md:px-28 pb-3 pt-1 text-center">
          <p className="line-clamp-2 min-h-[2.85rem] md:min-h-[3.4rem] md:text-base whitespace-pre-line text-sm italic leading-relaxed text-primary">
            “{quote.text}”
          </p>
          <footer className="mt-0.5 text-xs text-muted-foreground">
            — {quote.kind}
          </footer>
        </blockquote>
      </div>

      {/* Dải thứ: tiếng Anh · thứ tiếng Việt trong huy hiệu · tiết khí / tên ngày. */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 border-y bg-primary/10 px-3 py-1.5">
        <span className="text-sm font-extrabold uppercase tracking-wide text-primary">
          {weekdayEn}
        </span>
        <span
          className={`rounded-md px-3 py-1 text-xs font-bold uppercase tracking-wider ${tone.chip}`}
        >
          {weekdayName(info.weekday)}
        </span>
        <span className="truncate text-right text-xs font-medium text-muted-foreground">
          {info.tietKhi ? t`Tiết ${info.tietKhi}` : info.napAm}
        </span>
      </div>

      {/* Chân tờ lịch: Can Chi (trái) · ngày âm to (giữa) · hoàng/hắc đạo và giờ (phải). */}
      <div className="grid grid-cols-[1fr_auto_1fr] divide-x bg-muted/30">
        <div className="space-y-0.5 px-3 py-3 text-xs leading-snug">
          <p className="font-bold uppercase text-primary">{t`Năm ${info.canChi.year}`}</p>
          <p>{t`Tháng ${info.canChi.month}`}</p>
          <p>{t`Ngày ${info.canChi.day}`}</p>
          {hour && <p>{t`Giờ ${hour.name}`}</p>}
          <p className="truncate border-t pt-1 text-[11px] text-muted-foreground">
            {t`Trực ${info.truc.name}`} · {t`Sao ${info.tu.short}`}
          </p>
        </div>
        <div className="flex min-w-[6.5rem] flex-col items-center justify-center px-3 py-3 text-center">
          <p className="text-5xl font-black leading-none tabular-nums text-primary md:text-6xl">
            {info.lunar.day}
          </p>
          <p className="mt-1 text-[11px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-400">
            {t`Tháng ${info.lunar.month}`}
            {info.lunar.leap ? ` ${t`nhuận`}` : ""}
          </p>
          <p className="text-[10px] text-muted-foreground">{t`âm lịch`}</p>
        </div>
        <div className="space-y-1 px-3 py-3 text-right text-xs leading-snug">
          <span
            className={`inline-block rounded border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${info.aus.good ? "border-emerald-600/40 text-emerald-700 dark:text-emerald-400" : "border-amber-600/40 text-amber-700 dark:text-amber-400"}`}
          >
            {info.aus.good ? t`Hoàng đạo` : t`Hắc đạo`}
          </span>
          {hour ? (
            <>
              <p className="text-2xl font-bold tabular-nums">{hhmm}</p>
              <p
                className={`font-medium ${hourGood ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`}
              >
                {hourGood ? t`Giờ hoàng đạo` : t`Giờ hắc đạo`}
              </p>
            </>
          ) : (
            <p className="text-muted-foreground">
              {t`Giờ hoàng đạo`}: {goodHoursText}
            </p>
          )}
        </div>
      </div>

      {/* Luôn chừa đúng một hàng cho giỗ / sự kiện trong ngày (kể cả khi không có) để thẻ không đổi chiều cao;
          chip một dòng, tên dài cắt "…", còn dư thì gộp thành "+n". */}
      <div className="flex h-9 items-center gap-1.5 overflow-hidden border-t px-3">
        {dayEvents.slice(0, 2).map((e, _i, arr) => (
          <span
            key={e.key}
            className={`truncate rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-400 ${arr.length > 1 ? "max-w-[48%]" : "max-w-full"}`}
          >
            {e.title}
          </span>
        ))}
        {dayEvents.length === 0 && (
          <span className="truncate text-xs italic text-muted-foreground">
            {t`Không có giỗ hay sự kiện nào trong ngày`}
          </span>
        )}
        {dayEvents.length > 2 && (
          <span className="shrink-0 text-xs font-medium text-muted-foreground">
            +{dayEvents.length - 2}
          </span>
        )}
      </div>
    </section>
  );
}
