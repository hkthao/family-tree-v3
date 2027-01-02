import { DESKTOP_QUERY, useMediaQuery } from "@/hooks/useMediaQuery";
import { TabSlot } from "@/components/ui/TabSlot";
import { weekdayName } from "@/lib/formatDate";
import { Callout } from "@/components/ui/callout";
import { Select } from "@/components/ui/select";
import { festivalShort, WEEKDAY_TONE } from "@/lib/calendarView";
import { AddEventButton } from "@/components/calendar/AddEventButton";
import { Fab } from "@/components/Fab";
import { FollowEventsCard } from "@/components/calendar/FollowEventsCard";
import { UpcomingMemorialsCard } from "@/components/calendar/UpcomingMemorialsCard";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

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
import { IconChevronRight,
  IconArrowLeft,
  IconArrowRight,
  IconCake,
  IconCalendar,
  IconLotus,
  IconGrave,
  IconLantern,
  IconPin,
} from "@/components/icons";
import { SearchInput } from "@/components/SearchInput";
import {
  type DayInfo,
  describeDay,
} from "@/lib/almanac";
import { festivalsOn, hasFestival, upcomingFestivals } from "@/lib/festivals";
import { unaccent } from "@/lib/unaccent";
import { EventDetailDialog } from "@/components/EventDetailDialog";

import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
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

  const [searchParams] = useSearchParams();
  const dateParam = searchParams.get("date");
  const initialIso = dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : today;
  const [cursor, setCursor] = useState(() => {
    const [y, m] = initialIso.split("-").map(Number);
    return { y, m: m - 1 };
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
  const calendarEventsByDay = useMemo(() => {
    const map = new Map<string, UpcomingEvent[]>();
    if (!tree || !events || !anniversaries) return map;
    // Cả năm đang xem (kể cả ngày đã qua), thêm mấy ngày của năm kề mà lưới tháng 1 / 12 còn hiện.
    const windows = [
      { from: new Date(cursor.y - 1, 11, 20), days: 11 },
      { from: new Date(cursor.y, 0, 1), days: 366 },
      { from: new Date(cursor.y + 1, 0, 1), days: 14 },
    ];
    const seen = new Set<string>();
    for (const { from, days } of windows) {
      const all = [
        ...computeUpcomingEvents({ today: from, daysAhead: days, persons: tree.persons, events }),
        ...computeUpcomingAnniversaries({ today: from, daysAhead: days, anniversaries, generationOffset: clan.generation_offset }),
      ];
      for (const event of all) {
        const id = `${event.key}|${event.date}`;
        if (seen.has(id)) continue;
        seen.add(id);
        const items = map.get(event.date) ?? [];
        items.push(event);
        map.set(event.date, items);
      }
    }
    return map;
  }, [tree, events, anniversaries, cursor.y, clan.generation_offset]);

  const desktop = useMediaQuery(DESKTOP_QUERY);
  const [q, setQ] = useState("");

  // Lịch tháng + ngày đang xem chi tiết. Nhận ?date=YYYY-MM-DD (từ trang Sự
  // kiện / thẻ Hôm nay) để mở đúng ngày.
  const [selectedIso, setSelectedIso] = useState(initialIso);
  const [detailEventId, setDetailEventId] = useState<string | null>(null);

  // Nhảy tới một ngày: chọn ngày đó + lật lịch sang tháng của nó, xoá ô tìm.
  const jumpTo = (iso: string) => {
    setSelectedIso(iso);
    const [y, m] = iso.split("-").map(Number);
    setCursor({ y, m: m - 1 });
    setQ("");
  };
  const chooseDay = (iso: string) => {
    setSelectedIso(iso);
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

  const dayEvents = calendarEventsByDay.get(selectedIso) ?? [];
  const searchBox = (
      <SearchInput
        label={t`Tìm ngày, sự kiện, lễ tết`}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={t`Tìm sự kiện, lễ tết, hoặc gõ ngày 20/11…`}
      />
  );

  return (
    <div className="space-y-[8px]">
      {/* Máy tính: ô tìm kiếm lên đầu trang, cùng dòng với hàng tab; điện thoại giữ dưới lịch. */}
      {desktop && (
        <div className="flex flex-wrap items-center gap-2">
          <TabSlot />
          <div className="min-w-[13rem] flex-1">{searchBox}</div>
        </div>
      )}
      <div className="grid grid-cols-1 items-start gap-[8px] lg:grid-cols-[minmax(0,1.5fr)_minmax(300px,1fr)]">
        <MonthCalendar
          cursor={cursor}
          setCursor={setCursor}
          selectedIso={selectedIso}
          todayIso={today}
          onSelect={chooseDay}
          eventsByDay={calendarEventsByDay}
        />
        <div className="flex min-w-0 flex-col gap-[8px] lg:self-stretch">
          {!desktop && searchBox}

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
                  className="flex w-full items-start gap-3 p-3 text-left transition-colors hover:bg-hover"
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

      <section className="min-w-0 overflow-hidden rounded-2xl border bg-card shadow-sm lg:flex-1">
        <SelectedDayEvents clanId={clan.id} canEdit={canEdit} iso={selectedIso} events={dayEvents} onOpenEvent={setDetailEventId} />
      </section>
        </div>

      {/* Hàng 2: hai thẻ cạnh nhau, cao bằng nhau khi đang mở (điện thoại: xếp dọc). */}
      <div className="grid grid-cols-1 min-w-0 gap-[8px] lg:col-span-2 lg:grid-cols-[minmax(0,1.5fr)_minmax(300px,1fr)] lg:items-stretch lg:[&>[data-open=false]]:self-start">
        <UpcomingMemorialsCard
          clanId={clan.id}
          persons={tree?.persons}
          events={events}
          anniversaries={anniversaries}
          addTo={canEdit ? `/clans/${clan.id}/events?muc=su-kien&add=1` : undefined}
          onOpenEvent={setDetailEventId}
        />
        {effectiveRole(clan) !== null && <FollowEventsCard clanId={clan.id} />}
      </div>

      <EventDetailDialog open={detailEventId !== null} onClose={() => setDetailEventId(null)} event={(events ?? []).find((e) => e.id === detailEventId) ?? null} clanId={clan.id} />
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
        // Dùng chung Fab để vị trí và cách ẩn khi cuộn giống mọi trang.
        <div className="contents lg:hidden">
          <Fab to={`/clans/${clan.id}/events?muc=su-kien&add=1&date=${selectedIso}`} label={t`Thêm sự kiện`} />
        </div>
      )}
    </div>
  );
}

function SelectedDayEvents({ clanId, canEdit, iso, events, onOpenEvent }: { clanId: string; canEdit: boolean; iso: string; events: UpcomingEvent[]; onOpenEvent: (id: string) => void }) {
  const info = describeDay(iso);
  if (!info) return null;
  const rowClass = "flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left";
  return (
    <div className="flex h-full flex-col">
      <header className="border-b px-4 py-3">
        <h2 className="font-semibold">{t`${weekdayName(info.weekday)}, ${info.solar.day}/${info.solar.month}/${info.solar.year}`}</h2>
        <p className="text-sm text-muted-foreground">{t`${info.lunar.day}/${info.lunar.month} âm lịch · ${info.canChi.day} · ${info.canChi.year}`}</p>
      </header>
      {events.length ? (
        <ul className="flex-1">
          {events.map((event) => {
            const content = (
              <>
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10"><KindIcon kind={event.kind} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium leading-snug">{event.title}</span>
                  {event.subtitle && <span className="block text-sm text-muted-foreground">{event.subtitle}</span>}
                </span>
              </>
            );
            const chevron = <IconChevronRight className="size-4 shrink-0 text-muted-foreground" />;
            return (
              // Đường kẻ bắt đầu từ cột chữ, bỏ qua icon.
              <li key={event.key} className="relative [&+li]:before:absolute [&+li]:before:left-16 [&+li]:before:right-4 [&+li]:before:top-0 [&+li]:before:border-t">
                {event.eventId
                  ? <button type="button" onClick={() => onOpenEvent(event.eventId!)} className={`${rowClass} hover:bg-hover`}>{content}{chevron}</button>
                  : event.personId
                    ? <Link to={`/clans/${clanId}/people/${event.personId}`} className={`${rowClass} hover:bg-hover`}>{content}{chevron}</Link>
                    : <div className={rowClass}>{content}</div>}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="grid flex-1 place-items-center px-4 py-8 text-center text-muted-foreground">{t`Không có sự kiện hay ngày giỗ`}</p>
      )}
      {canEdit && (
        <footer className="hidden justify-end border-t px-4 py-3 lg:flex">
          <AddEventButton to={`/clans/${clanId}/events?muc=su-kien&add=1&date=${iso}`} />
        </footer>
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
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border bg-card hover:bg-hover"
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
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border bg-card hover:bg-hover"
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
            className={`py-1.5 lg:py-2 lg:text-sm ${d === 0 || d === 6 ? WEEKDAY_TONE[d].text : ""}`}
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
              className={`relative flex min-h-[72px] flex-col items-center justify-center border-b border-r p-0.5 transition-colors lg:min-h-[104px] ${!c.inMonth ? "opacity-40" : ""} ${
                good
                  ? "bg-emerald-500/10 hover:bg-emerald-500/20"
                  : "bg-rose-500/10 hover:bg-rose-500/20"
              } ${selected ? "z-10 !bg-primary text-primary-foreground" : ""}`}
            >
              <span
                className={`relative z-10 text-[0.875rem]/[1.25rem] font-bold leading-none tabular-nums sm:text-[1rem]/[1.5rem] lg:text-[1.625rem]/[1.875rem] ${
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
              <span className={`relative z-10 mt-0.5 text-[11px] leading-none lg:mt-1 lg:text-[15px] ${selected ? "text-primary-foreground/90" : "text-muted-foreground"}`}>
                {c.info
                  ? c.info.lunar.day === 1
                    ? `1/${c.info.lunar.month}`
                    : c.info.lunar.day
                  : ""}
              </span>
              <span className={`relative z-10 mt-0.5 max-w-full px-0.5 text-[9px] leading-none tracking-tight lg:mt-1 lg:text-[13px] ${selected ? "text-primary-foreground/90" : "text-muted-foreground"}`}>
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
                <span className={`relative z-10 mt-0.5 max-w-full truncate px-0.5 text-center text-[9px] font-semibold leading-tight lg:mt-1 lg:text-[12px] ${selected ? "text-primary-foreground" : "text-primary"}`}>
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

/** Icon SVG (không emoji) cho từng loại sự kiện — cùng bộ nét với icon cả app. */
const EVENT_KIND_ICON: Record<
  UpcomingEvent["kind"],
  (p: { className?: string }) => JSX.Element
> = {
  birthday: IconCake,
  anniversary: IconLotus,
  tomb_visit: IconGrave,
  custom: IconPin,
  festival: IconLantern,
};

function KindIcon({ kind }: { kind: UpcomingEvent["kind"] }) {
  const Icon = EVENT_KIND_ICON[kind];
  return <Icon className="h-4 w-4 text-amber-700 dark:text-amber-400" />;
}
