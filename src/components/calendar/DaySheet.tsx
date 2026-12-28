import { useId, useState } from "react";
import { t } from "@lingui/core/macro";

import { AlmanacDisplayToggles, type AlmanacPrefs, useAlmanacPrefs } from "@/components/AlmanacDisplayToggles";
import { DayCard } from "@/components/calendar/DayCard";
import { festivalsOn } from "@/lib/festivals";
import { describeDay } from "@/lib/almanac";

function addDays(iso: string, n: number) {
  const [y, m, d] = iso.split("-").map(Number);
  const x = new Date(y, m - 1, d + n);
  const pad = (v: number) => String(v).padStart(2, "0");
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
}

/** Tờ lịch của một ngày: lật ngày, xem tốt xấu, giờ, việc nên làm. */
export function DaySheet({ iso, todayIso, onChange }: { iso: string; todayIso: string; onChange: (iso: string) => void }) {
  const { prefs, toggle } = useAlmanacPrefs();
  return (
    <section aria-label={t`Tờ lịch ngày`} className="min-w-0 overflow-hidden rounded-2xl border bg-card shadow-sm">
      <DayCard iso={iso} todayIso={todayIso} onPrev={() => onChange(addDays(iso, -1))} onNext={() => onChange(addDays(iso, 1))} onToday={() => onChange(todayIso)} showSummary={false} />
      <DayDetail iso={iso} prefs={prefs} />
      <details className="border-t px-4">
        <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium">{t`Tuỳ chọn hiển thị`}</summary>
        <div className="pb-3"><AlmanacDisplayToggles prefs={prefs} toggle={toggle} list /></div>
      </details>
    </section>
  );
}

function DayDetail({ iso, prefs }: { iso: string; prefs: AlmanacPrefs }) {
  const starTitleId = useId();
  const starDescriptionId = useId();
  const [starOpen, setStarOpen] = useState(false);
  const info = describeDay(iso);
  if (!info) return null;
  const goodChi = info.aus.goodHours.map((h) => h.split(" (")[0]);
  const badChi = info.aus.badHours.map((h) => h.split(" (")[0]);
  const dayFestivals = festivalsOn(iso);
  const meta = [
    prefs.truc ? t`Trực ${info.truc.name}` : null,
    prefs.tu ? `Sao ${info.tu.short}` : null,
    prefs.tietKhi && info.tietKhi ? t`Tiết ${info.tietKhi}` : null,
    t`Ngũ hành ${info.napAm}`,
  ].filter(Boolean);

  return (
    <section className="min-w-0 space-y-3 p-4">
      {/* Tốt/xấu + cảnh báo kiêng: cùng một hàng thẻ nhỏ, tự xuống dòng gọn. */}
      {(prefs.hoangDao || (prefs.kieng && info.warnings.length > 0)) && (
        <div className="flex flex-wrap gap-1.5">
          {prefs.hoangDao && (
            <span
              className={`inline-flex rounded-full px-3 py-1 text-sm font-medium ${
                info.aus.good
                  ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                  : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
              }`}
            >
              {info.aus.good ? t`Ngày tốt (Hoàng đạo)` : t`Ngày xấu (Hắc đạo)`}
            </span>
          )}
          {prefs.kieng &&
            info.warnings.map((w) => (
              <span
                key={w.key}
                title={w.note}
                className="inline-flex rounded-full bg-rose-500/15 px-2.5 py-1 text-xs font-medium text-rose-600 dark:text-rose-400"
              >
                ⚠ {w.label}
              </span>
            ))}
        </div>
      )}

      {/* Can chi + trực/sao/tiết/ngũ hành: các THẺ NHỎ tự xuống dòng thay vì một đoạn văn dài bị bẻ nhiều dòng. */}
      <div className="flex flex-wrap gap-1.5">
        {[
          t`Ngày ${info.canChi.day}`,
          t`Tháng ${info.canChi.month}`,
          t`Năm ${info.canChi.year}`,
        ].map((x) => (
          <span
            key={x}
            className="rounded-sm border border-primary/25 bg-primary/5 px-2 py-0.5 text-xs font-medium text-primary"
          >
            {x}
          </span>
        ))}
        {meta.map((x) => (
          <span
            key={x}
            className="rounded-sm bg-muted px-2 py-0.5 text-xs text-foreground/80"
          >
            {x}
          </span>
        ))}
      </div>

      {/* Lễ tết của ngày này. Đặt TRƯỚC sự kiện dòng họ vì nó là thứ
          người ta mở lịch ra để tìm — rằm tháng Bảy mà không thấy chữ
          "Vu Lan" thì cuốn lịch coi như thiếu. */}
      {dayFestivals.length > 0 && (
        <div className="rounded-lg border border-primary/30 bg-primary/5 p-3">
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-primary">
            {t`Lễ, tết ngày này`}
          </p>
          <ul className="space-y-1.5">
            {dayFestivals.map((f) => (
              <li key={f.key}>
                <p className="text-sm font-medium">
                  {f.name}
                  {f.publicHoliday && (
                    <span className="ml-2 rounded-full bg-primary/15 px-1.5 py-0.5 text-xs font-medium text-primary">
                      {t`Nghỉ lễ`}
                    </span>
                  )}
                </p>
                <p className="text-xs text-muted-foreground">{f.note}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Vì sao tốt/xấu */}
      <div
        className={`rounded-lg border-l-4 p-3 text-sm leading-relaxed ${
          info.aus.good
            ? "border-emerald-500 bg-emerald-500/5"
            : "border-amber-500 bg-amber-500/5"
        }`}
      >
        <span className="mb-1 block text-xs font-semibold uppercase tracking-wide">Vì sao? </span>
        {info.reason}
      </div>

      {/* Giờ hoàng đạo / hắc đạo: mỗi giờ một thẻ nhỏ. */}
      {prefs.hoangDao && (
        <div className="space-y-2">
          <div>
            <p className={`mb-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wide`}>
              {t`Giờ hoàng đạo (tốt)`}
            </p>
            <div className="flex flex-wrap gap-1">
              {goodChi.map((h) => (
                <span
                  key={h}
                  className="rounded-sm bg-emerald-500/10 px-2 py-0.5 text-sm text-emerald-700 dark:text-emerald-300"
                >
                  {h}
                </span>
              ))}
            </div>
          </div>
          <div>
            <p className={`mb-1 text-xs font-semibold text-rose-600 dark:text-rose-400 uppercase tracking-wide`}>
              {t`Giờ hắc đạo (tránh)`}
            </p>
            <div className="flex flex-wrap gap-1">
              {badChi.map((h) => (
                <span
                  key={h}
                  className="rounded-sm bg-rose-500/10 px-2 py-0.5 text-sm text-rose-700 dark:text-rose-300"
                >
                  {h}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Việc nên / kiêng theo trực */}
      {prefs.truc && (info.nen.length > 0 || info.kieng.length > 0) && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {info.nen.length > 0 && (
            <div>
              <p className={`mb-0.5 text-emerald-600 dark:text-emerald-400 text-xs font-semibold uppercase tracking-wide`}>
                {t`✓ Nên làm`}
              </p>
              <p className="text-sm font-medium text-emerald-700 dark:text-emerald-300">
                {info.nen.join(" · ")}
              </p>
            </div>
          )}
          {info.kieng.length > 0 && (
            <div>
              <p className={`mb-0.5 text-rose-600 dark:text-rose-400 text-xs font-semibold uppercase tracking-wide`}>
                {t`✕ Nên tránh`}
              </p>
              <p className="text-sm font-medium text-rose-700 dark:text-rose-300">
                {info.kieng.join(" · ")}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Nhị thập bát tú: ghi chú dài nên gập — chạm tên sao để xem. */}
      {prefs.tu && (
        <details
          className="group rounded-lg border bg-muted/20 px-3 py-2 text-sm"
          onToggle={(event) => setStarOpen(event.currentTarget.open)}
        >
          <summary
            aria-labelledby={starTitleId}
            aria-describedby={!starOpen ? starDescriptionId : undefined}
            className="cursor-pointer"
          >
            <span id={starTitleId}>
              <span className="font-medium text-foreground/80">
                Sao {info.tu.name}
              </span>{" "}
              <span className="text-muted-foreground">
                ({info.tu.good ? t`cát tinh` : t`hung tinh`})
              </span>
            </span>
            <span id={starDescriptionId} className="mt-0.5 line-clamp-2 text-muted-foreground group-open:hidden">
              {t`Xem sao này hợp với việc gì và nên tránh việc gì.`}
            </span>
          </summary>
          <p className="mt-1.5 leading-relaxed text-muted-foreground">
            {info.tu.note}
          </p>
        </details>
      )}
    </section>
  );
}
