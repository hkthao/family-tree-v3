import { CheckControl } from "@/components/ui/check-control";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DatePicker } from "@/components/ui/date-picker";
import { type ReactNode, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";

import {
  IconCalendar,
  IconGrave,
  IconMoon,
  IconPlus,
  IconTag,
  IconX,
} from "@/components/icons";
import { ViewModeSelect } from "@/components/ViewModeSelect";
import { FormActions } from "@/components/ui/form-actions";
import { SidePanel } from "@/components/SidePanel";
import { GioHoiSuggestion } from "@/components/GioHoiSuggestion";
import { Breadcrumb } from "@/components/Breadcrumb";
import { useOpenKhoeDesigner } from "@/lib/cards/khoeSeed";
import type { CardGenre } from "@/lib/cards/types";
import { PageHeader } from "@/components/PageHeader";
import { CollapsibleFilters } from "@/components/CollapsibleFilters";
import { Pagination } from "@/components/Pagination";
import { SearchInput } from "@/components/SearchInput";
import { IconBellOff, IconClock, IconDownload } from "@/components/icons";
import { CalendarFeedPanel } from "@/components/CalendarFeedPanel";
import { EmptyState } from "@/components/EmptyState";
import { useToast } from "@/components/Toast";
import { RefreshButton } from "@/components/RefreshButton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import {
  canEditClan,
  effectiveRole,
  useClanContext,
} from "@/hooks/useClanContext";
import { invalidateClanData } from "@/lib/cache";
import {
  createEvent,
  listAnniversaryCandidates,
  listEvents,
  type EventRow,
  type EventType,
} from "@/lib/queries/events";
import {
  listRestingPlaces,
  RESTING_PLACE_KIND_LABEL,
} from "@/lib/queries/restingPlaces";
import { downloadClanIcs, type IcsPerson } from "@/lib/icalExport";
import { queryKeys } from "@/lib/queries/keys";
import { track } from "@/lib/analytics";
import { getTreeData } from "@/lib/queries/tree";
import { Fab } from "@/components/Fab";
import { UpcomingEventList } from "@/components/UpcomingEventList";
import {
  LIST_PAGE_SIZE_OPTIONS,
  useClientPaging,
  useSearchBox,
} from "@/hooks/useClientPaging";
import { useUrlState } from "@/hooks/useUrlState";
import { unaccent } from "@/lib/unaccent";
import { EventDetailDialog } from "@/components/EventDetailDialog";
import { computeClanUpcoming, type UpcomingEvent } from "@/lib/upcomingEvents";

import { Trans } from "@lingui/react/macro";
import { t, msg } from "@lingui/core/macro";
import { lazyMessages } from "@/lib/i18n/lazy";
const LOOKAHEAD_OPTIONS = lazyMessages([
  { label: msg`30 ngày`, value: 30 },
  { label: msg`90 ngày`, value: 90 },
  { label: msg`Cả năm`, value: 365 },
]);

export default function Events() {
  const [searchParams] = useSearchParams();
  const { clan } = useClanContext();
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const canEdit = canEditClan(clan);
  const [detailEventId, setDetailEventId] = useState<string | null>(null);
  const openKhoeDesigner = useOpenKhoeDesigner();
  const qc = useQueryClient();
  const toast = useToast();

  // Khoảng ngày, kiểu xem, từ khoá và số trang nằm trên URL nên bấm Back vẫn giữ nguyên.
  const [daysRaw] = useUrlState("ngay", "90");
  const daysAhead = Number(daysRaw) > 0 ? Number(daysRaw) : 90;
  const [viewRaw, setView] = useUrlState("kieu", "list");
  const view: "list" | "grid" = viewRaw === "grid" ? "grid" : "list";
  const [feedOpen, setFeedOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(() => searchParams.get("add") === "1");
  const { q: query, text: queryText, setText: setQueryText } = useSearchBox();

  // Non-members of a public clan need the masked view; raw `persons`
  // RLS would return zero rows. Same pattern as /tree and Dashboard.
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

  const effectiveDays = daysAhead;

  const upcoming: UpcomingEvent[] = useMemo(() => {
    if (!tree) return [];
    return computeClanUpcoming({
      today: new Date(),
      daysAhead: Math.max(effectiveDays, 30),
      persons: tree.persons,
      events: events ?? [],
      anniversaries: anniversaries ?? [],
    });
  }, [tree, events, anniversaries, effectiveDays]);

  // Tìm theo tên sự kiện / dòng phụ, không phân biệt dấu.
  const filtered = useMemo(() => {
    const q = unaccent(query.trim()).toLowerCase();
    return upcoming.filter(
      (event) =>
        event.daysUntil <= effectiveDays &&
        (!q || unaccent(`${event.title} ${event.subtitle ?? ""}`).toLowerCase().includes(q)),
    );
  }, [upcoming, query, effectiveDays]);

  // Phân trang danh sách sự kiện sắp tới (họ lớn có thể hàng trăm sinh nhật / ngày giỗ). Số trang
  // nằm trên URL; đổi khoảng ngày thì về trang đầu trong cùng một lần ghi URL.
  const paging = useClientPaging(filtered);
  const setDaysAhead = (v: number) =>
    paging.patchAndResetPage({ ngay: v === 90 ? null : String(v) });
  const pagedUpcoming = paging.paged;

  function handleExportIcs() {
    if (!tree || !events || !anniversaries) return;
    // Stitch the giỗ-lunar fields (from listAnniversaryCandidates)
    // onto the tree's persons by id — tree query doesn't include
    // death_anniv_lunar_* in its lighter projection.
    const annivById = new Map(anniversaries.map((a) => [a.id, a]));
    const persons: IcsPerson[] = tree.persons.map((p) => {
      const a = annivById.get(p.id);
      return {
        id: p.id,
        full_name: p.full_name,
        generation: p.generation,
        is_living: p.is_living,
        birth_date: p.birth_date,
        death_anniv_lunar_month: a?.death_anniv_lunar_month ?? null,
        death_anniv_lunar_day: a?.death_anniv_lunar_day ?? null,
        death_anniv_lunar_is_leap: a?.death_anniv_lunar_is_leap ?? false,
      };
    });
    const { filename } = downloadClanIcs({
      clanName: clan.name,
      clanId: clan.id,
      appBaseUrl: window.location.origin,
      generationOffset: clan.generation_offset,
      persons,
      customEvents: events.map((e) => ({
        id: e.id,
        title: e.title,
        date_solar: e.date_solar,
        lunar_month: e.lunar_month,
        lunar_day: e.lunar_day,
        lunar_is_leap: e.lunar_is_leap,
        is_yearly: e.is_yearly,
        related_person_id: e.related_person_id,
      })),
    });
    track("export", { kind: "ics" });
    toast.success(t`Đã tải file lịch`, { description: filename });
  }

  return (
    <div className="space-y-3 pb-20">
      <Breadcrumb
        items={[
          { label: clan.name, to: `/clans/${clan.id}` },
          { label: t`Sự kiện` },
        ]}
      />
      <PageHeader
        icon={<IconCalendar className="h-7 w-7" />}
        title={t`Sự kiện`}
      />

      {/* Tìm kiếm + icon Tuỳ chọn trong ô (ngăn kéo bên phải), cùng kiểu mọi màn danh sách. */}
      <CollapsibleFilters
        toggleClassName="!h-11 !w-11"
        activeCount={
          (view !== "list" ? 1 : 0) +
          (daysAhead !== 90 ? 1 : 0)
        }
        onReset={() => {
          setDaysAhead(90);
          setView("list");
        }}
        search={(toggle) => (
          <SearchInput
            label={t`Tìm sự kiện`}
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder={t`Tìm theo tên người, ngày giỗ, sự kiện…`}
            rightSlot={
              <>
                <RefreshButton
                  clanId={clan.id}
                  cachedVersion={clan.data_version}
                  compact
                  className="h-11 w-11 border-0 bg-transparent hover:bg-soft"
                />
                {toggle}
              </>
            }
          />
        )}
      >
        {(close) => (
          <div className="flex flex-col gap-5">
            <ViewModeSelect
              value={view}
              onChange={setView}
              options={[
                { value: "list", label: t`Danh sách` },
                { value: "grid", label: t`Lưới` },
              ]}
            />

            <section className="flex flex-col gap-2">
              <p className="text-base font-medium">{t`Khoảng thời gian`}</p>
              {
                <Select
                  aria-label={t`Khoảng thời gian`}
                  icon={<IconClock />}
                  value={String(daysAhead)}
                  onChange={(e) =>
                    setDaysAhead(Number(e.target.value) as typeof daysAhead)
                  }
                  className="w-full"
                >
                  {LOOKAHEAD_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
              }
            </section>

            {effectiveRole(clan) !== null && (
              <section className="flex flex-col gap-2">
                <p className="text-base font-medium">{t`Đăng ký và tải lịch`}</p>
                <Button
                  variant="outline"
                  size="sm"
                  className="min-h-11 w-full justify-start whitespace-nowrap text-left"
                  onClick={() => {
                    close();
                    setFeedOpen(true);
                  }}
                >
                  <IconCalendar className="mr-2 h-4 w-4 shrink-0" />
                  {t`Đăng ký lịch Google / Apple (tự cập nhật)`}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="min-h-11 w-full justify-start whitespace-nowrap text-left"
                  onClick={() => {
                    close();
                    handleExportIcs();
                  }}
                  disabled={!tree || !events || !anniversaries}
                >
                  <IconDownload className="mr-2 h-4 w-4 shrink-0" />
                  {t`Tải file .ics để nhập vào lịch`}
                </Button>
              </section>
            )}
          </div>
        )}
      </CollapsibleFilters>

      {/* Upcoming list / calendar */}
      {!tree || !events || !anniversaries ? (
          <div className="rounded-2xl border bg-card p-4 shadow-sm">
          <p className="text-muted-foreground">{t`Đang tải…`}</p>
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<IconBellOff className="h-10 w-10" />}
          title={
            query.trim()
              ? t`Không có sự kiện nào khớp`
              : t`Không có sự kiện sắp tới`
          }
          description={
            query.trim()
              ? t`Thử bỏ bớt từ khoá hoặc mở rộng khoảng thời gian.`
              : t`Trong ${daysAhead} ngày tới chưa có sinh nhật, ngày giỗ hay sự kiện tuỳ chỉnh nào. Thêm ngày sinh / ngày giỗ cho thành viên hoặc bấm nút “Thêm sự kiện”.`
          }
        />
      ) : (
        <>
          <UpcomingEventList
            events={pagedUpcoming}
            clanId={clan.id}
            view={view === "grid" ? "grid" : "list"}
            onOpenEvent={setDetailEventId}
            onCreateCard={(ev) =>
              openKhoeDesigner(clan.id, {
                initialTitle: ev.title,
                initialExcerpt: ev.subtitle ?? "",
                dateText: upcomingDateText(ev),
                defaultGenre: upcomingGenre(ev.kind),
              })
            }
            eventPageStyle={view === "list"}
          />
          <Pagination
            page={paging.page}
            totalPages={paging.totalPages}
            total={paging.total}
            pageSize={paging.pageSize}
            unit={t`sự kiện`}
            onPageChange={paging.setPage}
            pageSizeOptions={LIST_PAGE_SIZE_OPTIONS}
            onPageSizeChange={paging.setPageSize}
          />
        </>
      )}


      {canEdit && (
        <>
          <Fab label={t`Thêm sự kiện`} onClick={() => setAddOpen(true)} active={false} />
          <AddEventForm
            clanId={clan.id}
            open={addOpen}
            initialDate={searchParams.get("date") ?? undefined}
            onClose={() => setAddOpen(false)}
            onCreated={() => invalidateClanData(qc, clan.id)}
          >
            {/* Lối thêm nhanh nằm đầu ngăn kéo, trên phần tự điền. */}
            <LunarFestivalsQuickAdd
              clanId={clan.id}
              existing={events ?? []}
              onCreated={() => invalidateClanData(qc, clan.id)}
            />
            {tree && (
              <GioHoiSuggestion
                clanId={clan.id}
                persons={tree.persons}
                existing={events ?? []}
                onCreated={() => invalidateClanData(qc, clan.id)}
              />
            )}
          </AddEventForm>
        </>
      )}

      <EventDetailDialog
        open={detailEventId !== null}
        onClose={() => setDetailEventId(null)}
        event={(events ?? []).find((e) => e.id === detailEventId) ?? null}
        clanId={clan.id}
        onDeleted={canEdit ? () => invalidateClanData(qc, clan.id) : undefined}
      />

      {userId && (
        <CalendarFeedPanel
          clanId={clan.id}
          userId={userId}
          open={feedOpen}
          onClose={() => setFeedOpen(false)}
        />
      )}
    </div>
  );
}

// ─── Helpers cho thiệp nhanh từ sự kiện sắp tới ──────────────────────
function upcomingGenre(kind: UpcomingEvent["kind"]): CardGenre {
  switch (kind) {
    case "anniversary":
      return "memorial";
    case "tomb_visit":
      return "grave";
    case "birthday":
      return "joy";
    default:
      return "event";
  }
}
function upcomingDateText(ev: UpcomingEvent): string {
  const d = new Date(ev.date + "T00:00:00");
  return t`Ngày ${d.getDate()} tháng ${d.getMonth() + 1}`;
}

// ─── Thêm nhanh lễ tiết truyền thống ────────────────────────────────
const LUNAR_FESTIVALS = [
  { title: "Rằm tháng Giêng (Thượng nguyên)", lunar_month: 1, lunar_day: 15 },
  { title: "Tết Hàn thực", lunar_month: 3, lunar_day: 3 },
  { title: "Vu Lan – Rằm tháng Bảy", lunar_month: 7, lunar_day: 15 },
  { title: "Rằm tháng Mười (Hạ nguyên)", lunar_month: 10, lunar_day: 15 },
  { title: "Ông Công ông Táo", lunar_month: 12, lunar_day: 23 },
] as const;

type Festival = (typeof LUNAR_FESTIVALS)[number];

function LunarFestivalsQuickAdd({
  clanId,
  existing,
  onCreated,
}: {
  clanId: string;
  existing: EventRow[];
  onCreated: () => void;
}) {
  const toast = useToast();
  const add = useMutation({
    mutationFn: (f: Festival) =>
      createEvent({
        clan_id: clanId,
        title: f.title,
        event_type: "custom",
        lunar_month: f.lunar_month,
        lunar_day: f.lunar_day,
        is_yearly: true,
      }),
    onSuccess: (_d, f) => {
      toast.success(t`Đã thêm lễ tiết`, { description: f.title });
      onCreated();
    },
    onError: (e) =>
      toast.error(t`Không thêm được`, { description: (e as Error).message }),
  });

  const has = (f: Festival) =>
    existing.some(
      (e) => e.lunar_month === f.lunar_month && e.lunar_day === f.lunar_day,
    );

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{t`Thêm nhanh lễ tiết truyền thống`}</p>
      <p className="text-xs text-muted-foreground">
        <Trans>
          <Trans>
            <Trans>
              Tạo sự kiện âm lịch lặp hằng năm — cả họ được nhắc trước. Giỗ Tổ /
              Chạp họ / Tảo mộ có ngày riêng, dùng "Thêm sự kiện" bên dưới.
            </Trans>
          </Trans>
        </Trans>
      </p>
      <div className="flex flex-wrap gap-2">
        {LUNAR_FESTIVALS.map((f) => {
          const added = has(f);
          return (
            <button
              key={f.title}
              type="button"
              disabled={added || add.isPending}
              onClick={() => add.mutate(f)}
              className={`rounded-full border px-3 py-1.5 text-sm ${
                added
                  ? "opacity-50 cursor-default"
                  : "bg-card hover:border-primary"
              }`}
              title={t`${f.lunar_day}/${f.lunar_month} âm lịch`}
            >
              {added ? "✓ " : "+ "}
              {f.title}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ─── Add form ───────────────────────────────────────────────────────

function AddEventForm({
  initialDate,
  clanId,
  onCreated,
  open,
  onClose,
  children,
}: {
  initialDate?: string;
  clanId: string;
  onCreated: () => void;
  open: boolean;
  onClose: () => void;
  children?: ReactNode;
}) {
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [eventType, setEventType] = useState<EventType>("custom");
  const [restingPlaceId, setRestingPlaceId] = useState("");
  const [calendar, setCalendar] = useState<"solar" | "lunar">("solar");
  const [dateSolar, setDateSolar] = useState(() => (/^\d{4}-\d{2}-\d{2}$/.test(initialDate ?? "") ? initialDate! : ""));
  const [lunarMonth, setLunarMonth] = useState("");
  const [lunarDay, setLunarDay] = useState("");
  const [isYearly, setIsYearly] = useState(true);

  const { data: places } = useQuery({
    queryKey: ["resting-places", clanId, "mini"],
    queryFn: () => listRestingPlaces(clanId),
    enabled: open && eventType === "tomb_visit",
  });

  const m = useMutation({
    mutationFn: () => {
      const common = {
        clan_id: clanId,
        title: title.trim(),
        event_type: eventType,
        resting_place_id:
          eventType === "tomb_visit" && restingPlaceId ? restingPlaceId : null,
        is_yearly: isYearly,
      };
      if (calendar === "solar") {
        return createEvent({ ...common, date_solar: dateSolar });
      }
      return createEvent({
        ...common,
        lunar_month: Number(lunarMonth),
        lunar_day: Number(lunarDay),
      });
    },
    onSuccess: () => {
      toast.success(t`Đã thêm sự kiện`, { description: title.trim() });
      setTitle("");
      setDateSolar("");
      setLunarMonth("");
      setLunarDay("");
      onClose();
      onCreated();
    },
    onError: (e) =>
      toast.error(t`Không thêm được`, { description: (e as Error).message }),
  });

  const canSubmit =
    title.trim() &&
    (calendar === "solar"
      ? dateSolar
      : Number(lunarMonth) >= 1 &&
        Number(lunarMonth) <= 12 &&
        Number(lunarDay) >= 1 &&
        Number(lunarDay) <= 30);

  return (
    <SidePanel
      open={open}
      title={t`Thêm sự kiện`}
      subtitle={t`Sinh nhật, giỗ, lễ tết hoặc sự kiện riêng của dòng họ.`}
      onClose={onClose}
    >
      {children && <div className="mb-4 space-y-4 border-b pb-4">{children}</div>}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (canSubmit) m.mutate();
        }}
        className="space-y-3"
      >
        <div className="space-y-2">
          <Label htmlFor="evt-title">{t`Tên sự kiện`}</Label>
          <Input
            id="evt-title"
            icon={<IconCalendar />}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t`Họp họ, tảo mộ, chạp họ, kỷ niệm…`}
            maxLength={150}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="evt-type">{t`Loại`}</Label>
          <Select
            id="evt-type"
            icon={<IconTag />}
            value={eventType}
            onChange={(e) => setEventType(e.target.value as EventType)}
          >
            <option value="custom">{t`Tuỳ chỉnh`}</option>
            <option value="reunion">{t`Họp họ`}</option>
            <option value="memorial">{t`Giỗ chung`}</option>
            <option value="tomb_visit">{t`Tảo mộ / Chạp họ`}</option>
          </Select>
        </div>

        {eventType === "tomb_visit" && (
          <div className="space-y-2">
            <Label htmlFor="evt-grave">{t`Gắn nơi an nghỉ (tuỳ chọn)`}</Label>
            <Select
              id="evt-grave"
              icon={<IconGrave />}
              value={restingPlaceId}
              onChange={(e) => setRestingPlaceId(e.target.value)}
            >
              <option value="">{t`— Không gắn —`}</option>
              {(places ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name ||
                    p.location_name ||
                    RESTING_PLACE_KIND_LABEL[p.kind]}
                </option>
              ))}
            </Select>
          </div>
        )}

        <fieldset className="flex gap-4">
          <label className="flex items-center gap-2 cursor-pointer text-sm">
            <CheckControl
              type="radio"
              checked={calendar === "solar"}
              onChange={() => setCalendar("solar")}
            />
            {t`Dương lịch`}
          </label>
          <label className="flex items-center gap-2 cursor-pointer text-sm">
            <CheckControl
              type="radio"
              checked={calendar === "lunar"}
              onChange={() => setCalendar("lunar")}
            />
            {t`Âm lịch`}
          </label>
        </fieldset>

        {calendar === "solar" ? (
          <div className="space-y-2">
            <Label htmlFor="evt-solar">{t`Ngày dương lịch`}</Label>
            <DatePicker
              id="evt-solar"
              value={dateSolar}
              onChange={setDateSolar}
            />
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 max-w-xs">
            <div className="space-y-2">
              <Label htmlFor="evt-lunar-day">{t`Ngày âm`}</Label>
              <Input
                id="evt-lunar-day"
                icon={<IconMoon />}
                inputMode="numeric"
                value={lunarDay}
                maxLength={2}
                onChange={(e) => setLunarDay(e.target.value)}
                placeholder="1–30"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="evt-lunar-month">{t`Tháng âm`}</Label>
              <Input
                id="evt-lunar-month"
                icon={<IconMoon />}
                inputMode="numeric"
                value={lunarMonth}
                maxLength={2}
                onChange={(e) => setLunarMonth(e.target.value)}
                placeholder="1–12"
              />
            </div>
          </div>
        )}

        <label className="flex items-center gap-3 cursor-pointer">
          <CheckControl
            type="checkbox"
            checked={isYearly}
            onChange={(e) => setIsYearly(e.target.checked)}
          />
          <span>{t`Lặp lại hằng năm`}</span>
        </label>

        {m.error && (
          <Alert variant="destructive">
            <AlertDescription>{(m.error as Error).message}</AlertDescription>
          </Alert>
        )}

        <FormActions>
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
          >
            <IconX className="h-4 w-4 mr-1.5" />
            {t`Huỷ`}
          </Button>
          <Button type="submit" disabled={!canSubmit || m.isPending}>
            <IconPlus className="h-4 w-4 mr-1.5" />
            {m.isPending ? t`Đang thêm…` : t`Thêm`}
          </Button>
        </FormActions>
      </form>
    </SidePanel>
  );
}
