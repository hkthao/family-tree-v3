import { weekdayName } from "@/lib/formatDate";
import { ConvertDay } from "@/components/calendar/ConvertDay";
import { DayCard } from "@/components/calendar/DayCard";
import { Callout } from "@/components/ui/callout";
import { Select } from "@/components/ui/select";
import { festivalShort, WEEKDAY_TONE } from "@/lib/calendarView";
import { DatePicker } from "@/components/ui/date-picker";
import { useQuery } from "@tanstack/react-query";
import type { ComponentType } from "react";
import { useId, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import {
  AlmanacDisplayToggles,
  type AlmanacPrefs,
  useAlmanacPrefs,
} from "@/components/AlmanacDisplayToggles";
import { useAuth } from "@/hooks/useAuth";
import { canEditClan, effectiveRole, useClanContext } from "@/hooks/useClanContext";
import { listAnniversaryCandidates, listEvents } from "@/lib/queries/events";
import { queryKeys } from "@/lib/queries/keys";
import { getTreeData } from "@/lib/queries/tree";
import {
  computeUpcomingAnniversaries,
  computeUpcomingEvents,
  type UpcomingEvent,
} from "@/lib/upcomingEvents";
import {
  IconArrowLeft,
  IconArrowRight,
  IconBuildings,
  IconCake,
  IconCalendar,
  IconChevronDown,
  IconFlame,
  IconGrave,
  IconHelp,
  IconHome,
  IconLantern,
  IconMapPin,
  IconPin,
  IconScroll,
  IconUsers,
  IconWallet,
} from "@/components/icons";
import { CollapsibleFilters } from "@/components/CollapsibleFilters";
import { SearchInput } from "@/components/SearchInput";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  ACTIVITIES,
  type ActivityKey,
  type DayInfo,
  describeDay,
  findGoodDays,
} from "@/lib/almanac";
import { festivalsOn, hasFestival, upcomingFestivals } from "@/lib/festivals";
import { unaccent } from "@/lib/unaccent";
import { FilterDrawer } from "@/components/FilterDrawer";
import { DESKTOP_QUERY, useMediaQuery } from "@/hooks/useMediaQuery";
import { MobileDaySummary } from "@/components/calendar/MobileDaySummary";

import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
import { msg } from "@lingui/core/macro";
import { lazyMessages } from "@/lib/i18n/lazy";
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

/** "2026-11-20" → "20/11/2026". */
function formatDmy(iso: string) {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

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

type RangeMode = "7" | "30" | "90" | "custom";

const RANGE_OPTIONS: { key: RangeMode; label: string }[] = lazyMessages([
  { key: "7", label: msg`7 ngày` },
  { key: "30", label: msg`30 ngày` },
  { key: "90", label: msg`3 tháng` },
  { key: "custom", label: msg`Tùy chọn` },
]) as unknown as { key: RangeMode; label: string }[];

/**
 * Trang "Xem ngày tốt" — liệt kê các NGÀY ĐẸP cho một việc lớn (cưới hỏi,
 * làm nhà, khai trương…) trong khoảng thời gian chọn (7/30/90 ngày tới hoặc
 * tùy chọn). Bố cục chữ to, nút to, badge màu rõ — dễ dùng cho người lớn tuổi.
 *
 * Ngày đẹp = tính từ lịch cổ truyền: 12 trực (việc nên/kiêng) + ngày hoàng
 * đạo. Xem src/lib/almanac.ts.
 */
export default function GoodDays() {
  const today = useMemo(() => isoOf(new Date()), []);
  const { clan } = useClanContext();
  const canEdit = canEditClan(clan);
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const { user } = useAuth();
  const userId = user?.id ?? "";

  // Nguồn cây theo quyền (thành viên vs khách công khai) — như trang Sự kiện.
  const treeSource =
    effectiveRole(clan) === null ? "persons_public_safe" : "persons";
  const { data: tree } = useQuery({
    queryKey: queryKeys.treeData(clan.id, userId, treeSource),
    queryFn: () => getTreeData(clan.id, treeSource),
    enabled: !!userId,
  });
  const { data: events } = useQuery({
    queryKey: queryKeys.events(clan.id, userId),
    queryFn: () => listEvents(clan.id),
    enabled: !!userId,
  });
  const { data: anniversaries } = useQuery({
    queryKey: [
      ...queryKeys.anniversaries(clan.id, userId),
      treeSource,
    ] as const,
    queryFn: () => listAnniversaryCandidates(clan.id, undefined, treeSource),
    enabled: !!userId,
  });

  // Sự kiện dòng họ theo NGÀY DƯƠNG (giỗ/sinh nhật/sự kiện) — dùng cho lịch.
  const eventsByDay = useMemo(() => {
    const map = new Map<string, UpcomingEvent[]>();
    if (!tree || !events || !anniversaries) return map;
    const now = new Date();
    const all = [
      ...computeUpcomingEvents({
        today: now,
        daysAhead: 400,
        persons: tree.persons,
        events,
      }),
      ...computeUpcomingAnniversaries({
        today: now,
        daysAhead: 400,
        anniversaries,
        generationOffset: clan.generation_offset,
      }),
    ];
    for (const e of all) {
      const arr = map.get(e.date) ?? [];
      arr.push(e);
      map.set(e.date, arr);
    }
    return map;
  }, [tree, events, anniversaries, clan.generation_offset]);

  const [activity, setActivity] = useState<ActivityKey | "all">("cuoi-hoi");
  const [range, setRange] = useState<RangeMode>("30");
  const [customFrom, setCustomFrom] = useState(today);
  const [customTo, setCustomTo] = useState(addDays(today, 60));
  const { prefs, toggle } = useAlmanacPrefs();
  const [q, setQ] = useState("");

  // Lịch tháng + ngày đang xem chi tiết. Nhận ?date=YYYY-MM-DD (từ trang Sự
  // kiện / thẻ Hôm nay) để mở đúng ngày.
  const [searchParams] = useSearchParams();
  const dateParam = searchParams.get("date");
  const initialIso =
    dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : today;
  const [selectedIso, setSelectedIso] = useState(initialIso);
  const [dayDrawerOpen, setDayDrawerOpen] = useState(false);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [cursor, setCursor] = useState(() => {
    const [y, m] = initialIso.split("-").map(Number);
    return { y, m: m - 1 };
  });

  // Nhảy tới một ngày: chọn ngày đó + lật lịch sang tháng của nó, xoá ô tìm.
  const jumpTo = (iso: string) => {
    setSelectedIso(iso);
    const [y, m] = iso.split("-").map(Number);
    setCursor({ y, m: m - 1 });
    setQ("");
  };
  const chooseDay = (iso: string) => {
    setSelectedIso(iso);
    setMobileDetailOpen(false);
    if (!desktop) setDayDrawerOpen(true);
  };
  // Nguồn tìm: sự kiện dòng họ (400 ngày tới) + lễ tết; gõ "20/11" hoặc "20/11/2026" thì ra đúng ngày đó.
  const searchHits = useMemo(() => {
    const raw = q.trim();
    if (!raw) return [];
    const out: {
      key: string;
      title: string;
      subtitle?: string | null;
      date: string;
    }[] = [];
    const dm = /^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{4}))?$/.exec(raw);
    if (dm) {
      const [d, m] = [Number(dm[1]), Number(dm[2])];
      let y = dm[3] ? Number(dm[3]) : Number(today.slice(0, 4));
      let iso = `${y}-${pad(m)}-${pad(d)}`;
      if (!dm[3] && iso < today) iso = `${++y}-${pad(m)}-${pad(d)}`;
      const dt = new Date(`${iso}T00:00:00`);
      if (!Number.isNaN(dt.getTime()) && dt.getDate() === d)
        out.push({
          key: `date:${iso}`,
          title: t`Ngày ${formatDmy(iso)}`,
          date: iso,
        });
    }
    const needle = unaccent(raw);
    const seen = new Set<string>();
    const pool = [
      ...[...eventsByDay.values()].flat(),
      ...upcomingFestivals(today, 400),
    ].sort((a, b) => a.date.localeCompare(b.date));
    for (const e of pool) {
      if (seen.has(e.key)) continue;
      seen.add(e.key);
      if (unaccent(`${e.title} ${e.subtitle ?? ""}`).includes(needle))
        out.push({
          key: e.key,
          title: e.title,
          subtitle: e.subtitle,
          date: e.date,
        });
      if (out.length >= 8) break;
    }
    return out;
  }, [q, eventsByDay, today]);

  const { startIso, endIso } = useMemo(() => {
    if (range === "custom") {
      return { startIso: customFrom, endIso: customTo };
    }
    return { startIso: today, endIso: addDays(today, Number(range) - 1) };
  }, [range, customFrom, customTo, today]);

  const results = useMemo(
    () =>
      findGoodDays(startIso, endIso, activity === "all" ? undefined : activity),
    [startIso, endIso, activity],
  );

  const dayEvents = eventsByDay.get(selectedIso) ?? [];

  const activityLabel =
    activity === "all"
      ? t`ngày tốt chung`
      : ACTIVITIES.find((a) => a.key === activity)?.label.toLowerCase();

  return (
    <div className="space-y-3">
      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1.05fr)_minmax(300px,.95fr)]">
        <MonthCalendar
          cursor={cursor}
          setCursor={setCursor}
          selectedIso={selectedIso}
          todayIso={today}
          onSelect={chooseDay}
          eventsByDay={eventsByDay}
        />
        <div className="min-w-0 space-y-3">
          <CollapsibleFilters
            title={t`Tuỳ chọn hiển thị`}
            search={(toggle) => (
              <SearchInput
                label={t`Tìm ngày, sự kiện, lễ tết`}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t`Tìm sự kiện, lễ tết, hoặc gõ ngày 20/11…`}
                rightSlot={toggle}
              />
            )}
          >
            <p className="text-sm text-muted-foreground">{t`Chọn loại thông tin hiện ở chi tiết ngày.`}</p>
            <AlmanacDisplayToggles prefs={prefs} toggle={toggle} list />
          </CollapsibleFilters>

      {q.trim() && (
        <ul className="divide-y overflow-hidden rounded-md border bg-card shadow-sm">
          {searchHits.length === 0 ? (
            <li className="p-3 text-sm text-muted-foreground">
              {t`Không thấy ngày hay sự kiện nào khớp.`}
            </li>
          ) : (
            searchHits.map((h) => (
              <li key={h.key}>
                <button
                  type="button"
                  onClick={() => jumpTo(h.date)}
                  className="flex w-full items-start gap-3 p-3 text-left transition-colors hover:bg-soft"
                >
                  <IconCalendar className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium leading-snug">
                      {h.title}
                    </span>
                    <span className="block text-sm text-muted-foreground">
                      {formatDmy(h.date)}
                      {h.subtitle ? ` · ${h.subtitle}` : ""}
                    </span>
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      )}

      <div className="hidden lg:block">
        <DayDetail
          iso={selectedIso}
          prefs={prefs}
          clanId={clan.id}
          dayEvents={dayEvents}
        />
      </div>

      <FilterDrawer open={dayDrawerOpen} onClose={() => setDayDrawerOpen(false)} title={t`Ngày ${formatDmy(selectedIso)}`} presentation="drawer" noFooter>
        <MobileDaySummary iso={selectedIso} dayEvents={dayEvents} onClose={() => { setMobileDetailOpen(true); setDayDrawerOpen(false); }} />
      </FilterDrawer>

      {mobileDetailOpen && <div className="lg:hidden"><DayDetail iso={selectedIso} prefs={prefs} clanId={clan.id} dayEvents={dayEvents} /></div>}

      {/* ─── Công cụ tìm ngày đẹp cho một việc: gom trong MỘT thẻ (chọn việc → khoảng thời gian → kết quả). */}
      <details open className="group space-y-5 rounded-md border bg-card p-4 shadow-sm sm:p-5">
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
        <ConvertDay todayIso={today} onOpen={(iso) => { jumpTo(iso); setDayDrawerOpen(!desktop); }} />
      </section>

      <section className="space-y-3">
        <h2 className="font-serif text-xl font-bold">{t`Tờ lịch ngày`}</h2>
        <DayCard iso={selectedIso} todayIso={today} onPrev={() => jumpTo(addDays(selectedIso, -1))} onNext={() => jumpTo(addDays(selectedIso, 1))} onToday={() => jumpTo(today)} dayEvents={dayEvents} />
      </section>
        </div>
      </div>

      <Callout>
        <Trans>
          <Trans>
            <Trans>
              Ngày tốt tính theo lịch cổ truyền (12 trực chỉ việc nên/kiêng, kết
              hợp ngày hoàng đạo). Đây là thông tin tham khảo theo phong tục,
              không phải lời khuyên bắt buộc — nên cân nhắc thêm tuổi của gia
              chủ khi làm việc lớn.
            </Trans>
          </Trans>
        </Trans>
      </Callout>
      {canEdit && (
        <Link
          to={`/clans/${clan.id}/events?muc=su-kien&add=1&date=${selectedIso}`}
          className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-20 inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-lg lg:hidden"
        >
          <span aria-hidden="true" className="text-lg leading-none">+</span>
          {t`Thêm sự kiện`}
        </Link>
      )}
    </div>
  );
}

// ─── Lịch tháng âm–dương ──────────────────────────────────────────

const CAL_WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

export function MonthCalendar({
  cursor,
  setCursor,
  selectedIso,
  todayIso,
  onSelect,
  eventsByDay,
}: {
  cursor: { y: number; m: number };
  setCursor: (c: { y: number; m: number }) => void;
  selectedIso: string;
  todayIso: string;
  onSelect: (iso: string) => void;
  eventsByDay: Map<string, UpcomingEvent[]>;
}) {
  const { y, m } = cursor;
  const cells = useMemo(() => {
    const startOffset = (new Date(y, m, 1).getDay() + 6) % 7; // Thứ Hai đầu tuần
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const count = Math.ceil((startOffset + daysInMonth) / 7) * 7;
    const arr: { iso: string; day: number; info: DayInfo | null; inMonth: boolean }[] = [];
    for (let i = 0; i < count; i++) {
      const date = new Date(y, m, 1 - startOffset + i);
      const iso = isoOf(date);
      arr.push({ iso, day: date.getDate(), info: describeDay(iso), inMonth: date.getMonth() === m });
    }
    return arr;
  }, [y, m]);

  const goMonth = (delta: number) => {
    const d = new Date(y, m + delta, 1);
    setCursor({ y: d.getFullYear(), m: d.getMonth() });
  };
  const ty = Number(todayIso.slice(0, 4));
  const tm = Number(todayIso.slice(5, 7)) - 1;
  const atCurrent = y === ty && m === tm;

  return (
    <section className="overflow-hidden rounded-md border bg-card">
      <div className="flex items-center justify-between gap-2 border-b bg-muted/30 px-2 py-2">
        <button
          type="button"
          onClick={() => goMonth(-1)}
          aria-label={t`Tháng trước`}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border bg-card hover:bg-soft"
        >
          <IconArrowLeft className="h-5 w-5" />
        </button>
        <div className="flex min-w-0 flex-1 items-center justify-center gap-1.5">
          <div className="min-w-0 flex-[1.35]">
          <Select
            aria-label={t`Chọn tháng`}
            value={m}
            onChange={(e) => setCursor({ y, m: Number(e.target.value) })}
            className="!pl-2 !pr-6 !text-[15px]"
          >
            {Array.from({ length: 12 }, (_, i) => i).map((i) => (
              <option key={i} value={i}>
                {t`Tháng ${i + 1}`}
              </option>
            ))}
          </Select>
          </div>
          <div className="min-w-0 flex-[1.15]">
          <Select
            aria-label={t`Chọn năm`}
            value={y}
            onChange={(e) => setCursor({ y: Number(e.target.value), m })}
            className="!pl-2 !pr-6 !text-[15px]"
          >
            {Array.from({ length: 181 }, (_, i) => 1920 + i).map((yy) => (
              <option key={yy} value={yy}>{yy}</option>
            ))}
          </Select>
          </div>
        </div>
        <button
          type="button"
          onClick={() => goMonth(1)}
          aria-label={t`Tháng sau`}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border bg-card hover:bg-soft"
        >
          <IconArrowRight className="h-5 w-5" />
        </button>
      </div>

      {!atCurrent && (
        <div className="flex justify-center border-b bg-muted/20 py-1.5">
            <button
              type="button"
              onClick={() => setCursor({ y: ty, m: tm })}
              className="rounded-full border border-primary/30 bg-primary/5 px-2.5 py-0.5 text-xs font-medium text-primary hover:bg-primary/10"
            >
              {t`Về tháng này`}
            </button>
        </div>
      )}

      <div className="grid grid-cols-7 border-b text-center text-[0.75rem]/[1rem] font-semibold text-muted-foreground">
        {CAL_WEEKDAY_ORDER.map((d) => (
          <div
            key={d}
            className={`py-1.5 ${d === 0 || d === 6 ? WEEKDAY_TONE[d].text : ""}`}
          >
          {[t`CN`, t`T2`, t`T3`, t`T4`, t`T5`, t`T6`, t`T7`][d]}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7">
        {cells.map((c) => {
          const good = c.info?.aus.good;
          const selected = c.iso === selectedIso;
          const isToday = c.iso === todayIso;
          return (
            <button
              key={c.iso}
              type="button"
              aria-pressed={selected}
              aria-label={t`${c.day}/${c.info?.solar.month ?? m + 1}/${c.info?.solar.year ?? y}, âm lịch ${c.info?.lunar.day ?? 0}/${c.info?.lunar.month ?? 0}, ${c.info?.canChi.day ?? ""}`}
              aria-description={c.info ? [...festivalsOn(c.iso).map((f) => f.name), eventsByDay.has(c.iso) ? t`Có giỗ / sinh nhật / sự kiện dòng họ` : ""].filter(Boolean).join(", ") || undefined : undefined}
              onClick={() => onSelect(c.iso)}
              className={`relative flex min-h-[68px] flex-col items-center justify-center border-b border-r p-0.5 transition-colors ${!c.inMonth ? "opacity-40" : ""} ${
                good
                  ? "bg-emerald-500/10 hover:bg-emerald-500/20"
                  : "bg-rose-500/10 hover:bg-rose-500/20"
              } ${selected ? "z-10 rounded-lg !bg-primary text-primary-foreground" : ""}`}
            >
              <span
                className={`relative z-10 text-[0.875rem]/[1.25rem] font-bold leading-none tabular-nums sm:text-[1rem]/[1.5rem] ${
                  selected
                    ? "text-primary-foreground"
                    : isToday
                    ? "text-primary underline"
                    : c.info && (c.info.weekday === 0 || c.info.weekday === 6)
                      ? WEEKDAY_TONE[c.info.weekday].text
                      : ""
                }`}
              >
                {c.day}
              </span>
              <span className={`relative z-10 mt-0.5 text-[10px] leading-none ${selected ? "text-primary-foreground/90" : "text-muted-foreground"}`}>
                {c.info
                  ? c.info.lunar.day === 1
                    ? `1/${c.info.lunar.month}`
                    : c.info.lunar.day
                  : ""}
              </span>
              <span className={`relative z-10 mt-0.5 max-w-full px-0.5 text-[8px] leading-none tracking-tight ${selected ? "text-primary-foreground/90" : "text-muted-foreground"}`}>
                {c.info?.canChi.day}
              </span>
              {c.info && c.info.warnings.length > 0 && (
                <span
                  className="absolute right-1 top-1 text-rose-500"
                  title={t`Ngày kiêng dân gian`}
                >
                  •
                </span>
              )}
              {c.info && hasFestival(c.iso) && <span className="absolute left-1 top-0.5 text-[9px] leading-none text-primary" title={festivalsOn(c.iso).map((f) => f.name).join(" · ")}>◇</span>}
              {c.info && hasFestival(c.iso) && (
                // Nhãn lễ ngắn ngay trong ô (Giao Thừa, M.1 Tết, Rằm 15/1…) — nhìn lưới là biết ngày lễ, khỏi bấm từng ô.
                <span className="absolute inset-x-0 bottom-0.5 z-10 truncate px-0.5 text-center text-[8px] font-semibold leading-none text-primary sm:text-[9px]">
                  {(() => {
                    const f = festivalsOn(c.iso)[0];
                    return f ? festivalShort(f.key, f.name) : "";
                  })()}
                </span>
              )}
              {eventsByDay.has(c.iso) && (
                <span
                  className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-amber-500"
                  title={t`Có giỗ / sinh nhật / sự kiện dòng họ`}
                />
              )}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 px-3 py-2 text-xs text-muted-foreground">
        <Trans>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-emerald-500/40" />
            Ngày tốt (hoàng đạo)
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-rose-500/40" />
            Ngày xấu (hắc đạo)
          </span>
          <span className="flex items-center gap-1">
            <span className="text-rose-500">•</span> Ngày kiêng
          </span>
          <span className="flex items-center gap-1">
            <IconLantern className="h-4 w-4 text-primary" /> Lễ, tết
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-amber-500" />
            Có sự kiện dòng họ
          </span>
        </Trans>
      </div>
    </section>
  );
}

// ─── Chi tiết một ngày (tốt/xấu, giờ, ngũ hành, sao, sự kiện…) ──────

const EVENT_KIND_LABEL: Record<UpcomingEvent["kind"], string> = lazyMessages({
  birthday: msg`Sinh nhật`,
  anniversary: msg`Ngày giỗ`,
  tomb_visit: msg`Tảo mộ / Chạp họ`,
  custom: msg`Sự kiện`,
  festival: msg`Lễ, tết`,
}) as Record<UpcomingEvent["kind"], string>;

/** Icon SVG (không emoji) cho từng loại sự kiện — cùng bộ nét với icon cả app. */
const EVENT_KIND_ICON: Record<
  UpcomingEvent["kind"],
  (p: { className?: string }) => JSX.Element
> = {
  birthday: IconCake,
  anniversary: IconFlame,
  tomb_visit: IconGrave,
  custom: IconPin,
  festival: IconLantern,
};

function DayDetail({
  iso,
  prefs,
  clanId,
  dayEvents,
  embedded = false,
}: {
  iso: string;
  prefs: AlmanacPrefs;
  clanId: string;
  dayEvents: UpcomingEvent[];
  /** Chi tiết dùng chung khung với tờ lịch ngày, vốn đã có ngày dương và ngày âm. */
  embedded?: boolean;
}) {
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
    <section className={embedded ? "min-w-0 space-y-3 p-4" : "space-y-3 rounded-md border bg-card p-3 sm:p-4"}>
      {/* Đầu: hai ô ngày (dương | âm) cân đôi chiều ngang — điện thoại không bị ép thành 3 cột hẹp. */}
      <div className={embedded ? "hidden" : "grid grid-cols-2 gap-2"}>
        <div className="rounded-lg border bg-muted/30 px-2 py-2.5 text-center">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">
            {weekdayName(info.weekday)}
          </p>
          <p className="my-0.5 text-4xl font-bold leading-none tabular-nums text-primary">
            {info.solar.day}
          </p>
          <p className="text-xs text-muted-foreground">
            Th{info.solar.month}/{info.solar.year} (DL)
          </p>
        </div>
        <div className="rounded-lg border bg-muted/30 px-2 py-2.5 text-center">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">
            {t`Âm lịch`}
          </p>
          <p className="my-0.5 text-4xl font-bold leading-none tabular-nums text-emerald-600 dark:text-emerald-400">
            {info.lunar.day}
          </p>
          <p className="text-xs text-muted-foreground">
            Th{info.lunar.month}
            {info.lunar.leap ? t` nhuận` : ""} · {info.canChi.year}
          </p>
        </div>
      </div>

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

      {/* Sự kiện dòng họ hôm đó (giỗ / sinh nhật / sự kiện) */}
      {dayEvents.length > 0 && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-400">
            {t`Sự kiện dòng họ ngày này`}
          </p>
          <ul className="space-y-1">
            {dayEvents.map((e) => {
              const row = (
                <span className={embedded ? "flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm" : "flex items-center gap-2 text-sm"}>
                  <span className="inline-flex shrink-0 items-center gap-1.5">
                    <KindIcon kind={e.kind} />
                    {EVENT_KIND_LABEL[e.kind]}:
                  </span>
                  <span className={embedded ? "min-w-0 break-words font-medium" : "truncate font-medium"}>{e.title}</span>
                  {e.subtitle ? (
                    <span className={embedded ? "min-w-0 break-words text-xs text-muted-foreground" : "shrink-0 text-xs text-muted-foreground"}>
                      · {e.subtitle}
                    </span>
                  ) : null}
                </span>
              );
              return (
                <li key={e.key}>
                  {e.personId ? (
                    <Link
                      to={`/clans/${clanId}/people/${e.personId}`}
                      className="hover:text-primary"
                    >
                      {row}
                    </Link>
                  ) : e.restingPlaceId ? (
                    <Link
                      to={`/clans/${clanId}/graves/${e.restingPlaceId}`}
                      className="hover:text-primary"
                    >
                      {row}
                    </Link>
                  ) : (
                    row
                  )}
                </li>
              );
            })}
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
        <span className={embedded ? "mb-1 block text-xs font-semibold uppercase tracking-wide" : "font-semibold"}>Vì sao? </span>
        {info.reason}
      </div>

      {/* Giờ hoàng đạo / hắc đạo: mỗi giờ một thẻ nhỏ. */}
      {prefs.hoangDao && (
        <div className="space-y-2">
          <div>
            <p className={`mb-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 ${embedded ? "uppercase tracking-wide" : ""}`}>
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
            <p className={`mb-1 text-xs font-semibold text-rose-600 dark:text-rose-400 ${embedded ? "uppercase tracking-wide" : ""}`}>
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
              <p className={`mb-0.5 text-emerald-600 dark:text-emerald-400 ${embedded ? "text-xs font-semibold uppercase tracking-wide" : "text-sm font-bold"}`}>
                {t`✓ Nên làm`}
              </p>
              <p className="text-sm font-medium text-emerald-700 dark:text-emerald-300">
                {info.nen.join(" · ")}
              </p>
            </div>
          )}
          {info.kieng.length > 0 && (
            <div>
              <p className={`mb-0.5 text-rose-600 dark:text-rose-400 ${embedded ? "text-xs font-semibold uppercase tracking-wide" : "text-sm font-bold"}`}>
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

function KindIcon({ kind }: { kind: UpcomingEvent["kind"] }) {
  const Icon = EVENT_KIND_ICON[kind];
  return <Icon className="h-4 w-4 text-amber-700 dark:text-amber-400" />;
}
