import { useMemo, useState, type ComponentType } from "react";
import { useNavigate } from "react-router-dom";
import { Trans } from "@lingui/react/macro";
import { msg, t } from "@lingui/core/macro";

import { lazyMessages } from "@/lib/i18n/lazy";
import { weekdayName } from "@/lib/formatDate";
import { ConvertDay } from "@/components/calendar/ConvertDay";
import { DatePicker } from "@/components/ui/date-picker";
import { type AlmanacPrefs, useAlmanacPrefs } from "@/components/AlmanacDisplayToggles";
import { IconBuildings, IconCalendar, IconChevronDown, IconFlame, IconGrave, IconHelp, IconHome, IconMapPin, IconScroll, IconUsers, IconWallet } from "@/components/icons";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ACTIVITIES, type ActivityKey, type DayInfo, findGoodDays } from "@/lib/almanac";

function pad(n: number) {
  return String(n).padStart(2, "0");
}
function isoOf(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return isoOf(new Date(y, m - 1, d + n));
}

/** Icon outline cho từng loại việc (thay emoji) — dùng bộ icon của app. */
const ACTIVITY_ICON: Record<
  ActivityKey | "all",
  ComponentType<{ className?: string }>
> = {
  all: IconCalendar,
  "cuoi-hoi": IconUsers,
  "nhap-trach": IconHome,
  "dong-tho": IconBuildings,
  "khai-truong": IconWallet,
  "xuat-hanh": IconMapPin,
  "an-tang": IconGrave,
  "cung-le": IconFlame,
  "ky-ket": IconScroll,
};

type RangeMode = "7" | "30" | "90" | "custom";

const RANGE_OPTIONS: { key: RangeMode; label: string }[] = lazyMessages([
  { key: "7", label: msg`7 ngày` },
  { key: "30", label: msg`30 ngày` },
  { key: "90", label: msg`3 tháng` },
  { key: "custom", label: msg`Tùy chọn` },
]) as unknown as { key: RangeMode; label: string }[];

/**
 * Hai tiện ích lịch ở tab "Sự kiện & tiện ích": tìm ngày đẹp cho một việc lớn và đổi ngày âm dương.
 * Ngày đẹp = tính từ lịch cổ truyền (12 trực + ngày hoàng đạo), xem src/lib/almanac.ts.
 */
export function GoodDayFinder({ clanId }: { clanId: string }) {
  const today = useMemo(() => isoOf(new Date()), []);
  const navigate = useNavigate();
  const [activity, setActivity] = useState<ActivityKey | "all">("cuoi-hoi");
  const [range, setRange] = useState<RangeMode>("30");
  const [customFrom, setCustomFrom] = useState(today);
  const [customTo, setCustomTo] = useState(addDays(today, 60));
  const { prefs } = useAlmanacPrefs();
  const { startIso, endIso } = useMemo(() => {
    if (range === "custom") {
      return { startIso: customFrom, endIso: customTo };
    }
    return { startIso: today, endIso: addDays(today, Number(range) - 1) };
  }, [range, customFrom, customTo, today]);
  const results = useMemo(
    () => findGoodDays(startIso, endIso, activity === "all" ? undefined : activity),
    [startIso, endIso, activity],
  );
  const activityLabel =
    activity === "all"
      ? t`ngày tốt chung`
      : ACTIVITIES.find((a) => a.key === activity)?.label.toLowerCase();

  return (
    <div className="space-y-4">
      {/* ─── Công cụ tìm ngày đẹp cho một việc: gom trong MỘT thẻ (chọn việc → khoảng thời gian → kết quả). */}
      <details className="group space-y-5 rounded-md border bg-card p-4 shadow-sm sm:p-5">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
          <h2 className="clan-name text-xl font-semibold">{t`Tìm ngày đẹp cho việc lớn`}</h2>
          <IconChevronDown className="h-5 w-5 shrink-0 transition-transform group-open:rotate-180" />
        </summary>
        <div>
          <p className="text-sm text-muted-foreground">
            {t`Chọn việc và khoảng thời gian, hệ thống liệt kê sẵn những ngày đẹp.`}
          </p>
        </div>

        {/* BƯỚC 1 — Chọn việc. Nút to, có emoji, dễ bấm. */}
        <section className="space-y-2">
          <p className="text-sm font-semibold text-muted-foreground">
            {t`1. Bạn muốn xem ngày cho việc gì?`}
          </p>
          <div className="grid grid-cols-1 gap-0">
            <ActivityButton
              active={activity === "all"}
              onClick={() => setActivity("all")}
              Icon={ACTIVITY_ICON.all}
              label={t`Tất cả ngày tốt`}
            />
            {ACTIVITIES.map((a) => (
              <ActivityButton
                key={a.key}
                active={activity === a.key}
                onClick={() => setActivity(a.key)}
                Icon={ACTIVITY_ICON[a.key]}
                label={a.label}
              />
            ))}
          </div>
        </section>

        {/* BƯỚC 2 — Chọn khoảng thời gian. */}
        <section className="space-y-2">
          <p className="text-sm font-semibold text-muted-foreground">
            {t`2. Trong khoảng thời gian nào?`}
          </p>
          <div className="grid grid-cols-4 gap-2">
            {RANGE_OPTIONS.map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => setRange(r.key)}
                aria-pressed={range === r.key}
                className={`min-h-11 min-w-0 whitespace-nowrap rounded-lg border px-0.5 text-sm font-medium transition-colors sm:px-2 ${
                  range === r.key
                    ? "border-primary bg-primary text-primary-foreground"
                    : "bg-card hover:bg-soft"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          {range === "custom" && (
            <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 rounded-lg border bg-muted/20 p-3 text-sm sm:flex">
              <span className="shrink-0 text-muted-foreground">{t`Từ`}</span>
              <div className="min-w-0 flex-1">
                <DatePicker
                  value={customFrom}
                  max={customTo}
                  onChange={setCustomFrom}
                />
              </div>
              <span className="shrink-0 text-muted-foreground">{t`đến`}</span>
              <div className="min-w-0 flex-1">
                <DatePicker
                  value={customTo}
                  min={customFrom}
                  onChange={setCustomTo}
                />
              </div>
            </div>
          )}
        </section>

        {/* KẾT QUẢ */}
        <section className="space-y-3">
          <p className="text-base">
            {results.length > 0 ? (
              <>
                Có <strong className="text-primary">{results.length}</strong>{" "}
                ngày đẹp cho <strong>{activityLabel}</strong>.
              </>
            ) : (
              <>{t`Không tìm thấy ngày đẹp phù hợp trong khoảng này.`}</>
            )}
          </p>

          {results.length === 0 ? (
            <Alert>
              <AlertDescription>
                <Trans>
                  <Trans>
                    <Trans>
                      Thử mở rộng khoảng thời gian hoặc chọn việc khác. Những
                      ngày còn lại là ngày bình thường hoặc nên tránh cho việc
                      này.
                    </Trans>
                  </Trans>
                </Trans>
              </AlertDescription>
            </Alert>
          ) : (
            <ul className="space-y-2.5">
              {results.map((d) => (
                <GoodDayRow key={d.iso} day={d} prefs={prefs} />
              ))}
            </ul>
          )}
        </section>
      </details>

      <section className="space-y-3">
        <h2 className="font-serif text-xl font-bold">{t`Đổi ngày âm dương`}</h2>
        <ConvertDay todayIso={today} onOpen={(iso) => navigate(`/clans/${clanId}/events?muc=am-duong&date=${iso}`)} />
      </section>
    </div>
  );
}

// ─── Nút chọn việc ────────────────────────────────────────────────

function ActivityButton({
  active,
  onClick,
  Icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  Icon: ComponentType<{ className?: string }>;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex min-h-12 w-full items-center gap-3 border-x-0 border-t-0 px-1.5 py-2 text-left text-sm font-medium transition-colors last:border-b-0 ${
        active
          ? "border-primary/30 bg-primary/10 text-primary"
          : "bg-card hover:bg-soft"
      }`}
    >
      <Icon className="h-5 w-5 shrink-0" />
      <span className="min-w-0 flex-1 border-l border-border/70 pl-3 leading-tight">{label}</span>
      {active && <span aria-hidden="true" className="px-2 text-primary">✓</span>}
    </button>
  );
}

// ─── Một hàng ngày đẹp ────────────────────────────────────────────

function GoodDayRow({ day, prefs }: { day: DayInfo; prefs: AlmanacPrefs }) {
  // Giờ tốt rút gọn còn TÊN CHI ("Tý (23h–1h)" → "Tý") cho danh sách gọn.
  const goodChi = day.aus.goodHours.map((h) => h.split(" (")[0]);
  const [showWhy, setShowWhy] = useState(false);

  // Dòng thông tin phụ ghép theo tuỳ chọn hiển thị.
  const meta = [
    t`Âm lịch ${day.lunar.day}/${day.lunar.month}${day.lunar.leap ? t` (nhuận)` : ""}`,
    prefs.truc ? t`Trực ${day.truc.name}` : null,
    prefs.tu ? `Sao ${day.tu.short}` : null,
    prefs.tietKhi && day.tietKhi ? t`Tiết ${day.tietKhi}` : null,
    t`Năm ${day.canChi.year}`,
  ].filter(Boolean);

  return (
    <li className="flex gap-3 rounded-md border bg-card shadow-sm p-3">
      {/* Tờ lịch dương — gọn */}
      <div className="flex w-14 shrink-0 flex-col items-center justify-center rounded-md bg-primary/5 py-1 text-primary">
        <span className="text-xs font-semibold uppercase tracking-wide">
          {weekdayName(day.weekday, "short")}
        </span>
        <span className="text-2xl font-bold leading-none tabular-nums">
          {day.solar.day}
        </span>
        <span className="text-xs text-muted-foreground">
          Th{day.solar.month}
        </span>
      </div>

      {/* Chi tiết — mỗi thông tin 1 dòng, không ô bọc */}
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-start gap-1">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 pt-0.5">
          <span className="font-semibold">
            {weekdayName(day.weekday)}, {day.solar.day}/{day.solar.month}
          </span>
          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            {t`Ngày tốt`}
          </span>

          </div>

          {/* Nút (?) — bấm để xem lý do vì sao là ngày tốt (tooltip). */}
          <span className="relative -mr-2 -mt-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowWhy((v) => !v)}
              aria-label={t`Vì sao là ngày tốt?`}
              aria-expanded={showWhy}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground hover:bg-soft hover:text-primary"
            >
              <IconHelp className="h-4 w-4" />
            </button>
            {showWhy && (
              <>
                {/* Nền trong suốt bắt click ra ngoài để đóng. */}
                <button
                  type="button"
                  aria-hidden="true"
                  tabIndex={-1}
                  onClick={() => setShowWhy(false)}
                  className="fixed inset-0 z-10 cursor-default"
                />
                <div
                  role="tooltip"
                  className="absolute left-0 top-7 z-20 w-64 rounded-md border bg-card p-3 text-sm leading-relaxed shadow-lg"
                >
                  <span className="mb-0.5 block font-semibold text-primary">
                    {t`Vì sao đẹp?`}
                  </span>
                  {day.reason}
                  {prefs.tu && (
                    <span className="mt-1.5 block text-muted-foreground">
                      Sao {day.tu.name} (
                      {day.tu.good ? t`cát tinh` : "hung tinh"}) — {day.tu.note}
                    </span>
                  )}
                </div>
              </>
            )}
          </span>
        </div>

        <p className="text-sm text-muted-foreground">{meta.join(" · ")}</p>

        {prefs.hoangDao && goodChi.length > 0 && (
          <p className="text-sm text-muted-foreground">
            <Trans>Giờ tốt: {goodChi.join(" · ")}</Trans>
          </p>
        )}
      </div>
    </li>
  );
}
