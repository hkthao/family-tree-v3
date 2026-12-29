import { FilterGroup } from "@/components/form/FilterGroup";
import { FormSection } from "@/components/form/FormSection";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { CollapsibleFilters } from "@/components/CollapsibleFilters";
import { useConfirm } from "@/components/ConfirmDialog";
import { DividedList } from "@/components/DividedList";
import { EmptyState } from "@/components/EmptyState";
import { Fab } from "@/components/Fab";
import { FilterableSelect } from "@/components/FilterableSelect";
import { IconCalendar, IconChevronRight, IconEye, IconList, IconTrash, IconTree, IconUser, IconCheck, IconX } from "@/components/icons";
import { Skeleton } from "@/components/LoadingState";
import { Pagination } from "@/components/Pagination";
import { SearchInput } from "@/components/SearchInput";
import { SidePanel } from "@/components/SidePanel";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { FormActions } from "@/components/ui/form-actions";
import { Select } from "@/components/ui/select";
import {
  LIST_PAGE_SIZE_OPTIONS,
  useClientPaging,
  useSearchBox,
  useUrlFilter,
} from "@/hooks/useClientPaging";
import { useClanTimeline } from "@/hooks/useClanTimeline";
import { queryKeys } from "@/lib/queries/keys";
import { deletePersonTimeline } from "@/lib/queries/timeline";
import { unaccent } from "@/lib/unaccent";

import { t } from "@lingui/core/macro";

interface TimelineItem {
  key: string;
  /** null = dòng thời gian của cả dòng họ. */
  personId: string | null;
  title: string;
  count: number;
  from: number | null;
  to: number | null;
  /** Số mốc của người này đang hiện trên poster dòng họ. */
  onClanCount: number;
}

/**
 * Trang "Dòng thời gian": danh sách các DÒNG THỜI GIAN — một cho cả dòng họ và mỗi thành viên có mốc một cái.
 * Quản lý theo từng dòng thời gian (không phải từng mốc): bấm một mục mở trang chi tiết poster; thêm dòng thời gian
 * cho một thành viên bằng nút nổi; xoá cả dòng thời gian của một người. Mốc được thêm / sửa ở trang chi tiết.
 */
export default function TimelineList() {
  const { clan, userId, persons, milestones, isLoading, canEdit } =
    useClanTimeline({ all: true });
  const confirm = useConfirm();
  const toast = useToast();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { q: query, text: queryText, setText: setQueryText } = useSearchBox();
  const [creating, setCreating] = useState(false);
  const [pick, setPick] = useState("");
  const [sort, setSort] = useUrlFilter<"name" | "count">("sx", "name");

  const nameOf = useMemo(
    () => new Map(persons.map((p) => [p.id, p.full_name])),
    [persons],
  );

  const items = useMemo(() => {
    const years = (ms: typeof milestones) => {
      const ys = ms.map((m) => m.year);
      return ys.length
        ? ([Math.min(...ys), Math.max(...ys)] as const)
        : ([null, null] as const);
    };
    const clanMs = milestones.filter((m) => m.onClan);
    const [cf, ct] = years(clanMs);
    const out: TimelineItem[] = [
      {
        key: "clan",
        personId: null,
        title: clan.name,
        count: clanMs.length,
        from: cf,
        to: ct,
        onClanCount: clanMs.length,
      },
    ];
    const byPerson = new Map<string, typeof milestones>();
    for (const m of milestones) {
      if (!m.personId) continue;
      byPerson.set(m.personId, [...(byPerson.get(m.personId) ?? []), m]);
    }
    const people = [...byPerson.entries()].map(([pid, ms]) => {
      const [f, to] = years(ms);
      return {
        key: pid,
        personId: pid,
        title: nameOf.get(pid) ?? t`(người đã xoá)`,
        count: ms.length,
        from: f,
        to,
        onClanCount: ms.filter((m) => m.onClan).length,
      } satisfies TimelineItem;
    });
    people.sort((a, b) => a.title.localeCompare(b.title, "vi"));
    return [...out, ...people];
  }, [milestones, clan.name, nameOf]);

  const filtered = useMemo(() => {
    const needle = unaccent(query.trim()).toLowerCase();
    const found = needle
      ? items.filter((i) => unaccent(i.title).toLowerCase().includes(needle))
      : items;
    if (sort !== "count") return found; // `items` đã xếp: cả dòng họ rồi theo tên
    // Cả dòng họ luôn đứng đầu; còn lại nhiều mốc trước.
    return [...found].sort(
      (a, b) =>
        Number(!!a.personId) - Number(!!b.personId) || b.count - a.count,
    );
  }, [items, query, sort]);
  const paging = useClientPaging(filtered);

  // Người chưa có dòng thời gian riêng → có thể tạo.
  const withTimeline = useMemo(
    () => new Set(items.map((i) => i.personId).filter(Boolean) as string[]),
    [items],
  );
  const createOptions = useMemo(
    () =>
      persons
        .filter((p) => !withTimeline.has(p.id))
        .map((p) => ({
          value: p.id,
          label: [
            p.full_name,
            p.generation !== null ? t`Đời ${p.generation}` : null,
            p.birth_date ? t`sinh ${p.birth_date.slice(0, 4)}` : null,
          ]
            .filter(Boolean)
            .join(" · "),
        })),
    [persons, withTimeline],
  );

  const remove = useMutation({
    mutationFn: (personId: string) => deletePersonTimeline(clan.id, personId),
    onSuccess: () => {
      toast.success(t`Đã xoá dòng thời gian`);
      qc.invalidateQueries({
        queryKey: queryKeys.timelineRows(clan.id, userId),
      });
    },
    onError: (e) =>
      toast.error(t`Không xoá được`, { description: (e as Error).message }),
  });

  async function onDelete(i: TimelineItem) {
    if (!i.personId) return;
    const ok = await confirm({
      title: t`Bạn có chắc muốn xoá dòng thời gian của ${i.title}?`,
      description:
        i.onClanCount > 0
          ? t`${i.count - i.onClanCount} mốc chỉ có ở trang người này sẽ bị xoá. ${i.onClanCount} mốc đang hiện trên poster dòng họ được giữ lại cho dòng họ.`
          : t`Toàn bộ ${i.count} mốc của người này sẽ bị xoá.`,
      confirmLabel: t`Xoá`,
      destructive: true,
    });
    if (ok) remove.mutate(i.personId);
  }

  const href = (i: TimelineItem) =>
    `/clans/${clan.id}/timeline/${i.personId ? `p/${i.personId}` : "clan"}`;

  const [openMenuKey, setOpenMenuKey] = useState<string | null>(null);
  const menuWrapRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!openMenuKey) return;
    const onDown = (e: PointerEvent) => {
      if (menuWrapRef.current && !menuWrapRef.current.contains(e.target as Node)) {
        setOpenMenuKey(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenMenuKey(null);
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [openMenuKey]);

  const iconTone = (i: TimelineItem, idx: number) => {
    if (!i.personId) return "bg-soft text-primary";
    const mod = idx % 3;
    if (mod === 1) return "bg-[var(--ok,#dcead5)] text-foreground";
    if (mod === 2) return "bg-[var(--warn,#f6e4bc)] text-foreground";
    return "bg-muted text-foreground";
  };

  return (
    <div className="space-y-3">
      <CollapsibleFilters
        title={t`Sắp xếp dòng thời gian`}
        activeCount={sort !== "name" ? 1 : 0}
        onReset={() => paging.patchAndResetPage({ sx: null })}
        search={(toggle) => (
          <SearchInput
            label={t`Tìm dòng thời gian`}
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder={t`Tìm theo tên thành viên…`}
            rightSlot={toggle}
          />
        )}
      >
        <FilterGroup>
          <Select
            aria-label={t`Sắp xếp`}
            rowLabel={t`Sắp xếp`}
            icon={<IconList />}
            value={sort}
            onChange={(e) => setSort(e.target.value as "name" | "count")}
          >
            <option value="name">{t`Tên A → Z`}</option>
            <option value="count">{t`Nhiều mốc nhất`}</option>
          </Select>
        </FilterGroup>
      </CollapsibleFilters>

      {isLoading ? (
        <div
          role="status"
          aria-label={t`Đang tải…`}
          className="space-y-2 rounded-[18px] border bg-card p-3 shadow-sm"
        >
          <Skeleton className="h-14 w-full rounded-xl" />
          <Skeleton className="h-14 w-full rounded-xl" />
          <Skeleton className="h-14 w-full rounded-xl" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<IconCalendar className="h-10 w-10" />}
          title={t`Không có dòng thời gian nào khớp`}
          description={t`Thử bỏ bớt từ khoá.`}
        />
      ) : (
        <>
          <DividedList as="ul" inset="icon" className="border shadow-sm">
            {paging.paged.map((i, idx) => {
              const range =
                i.from !== null
                  ? i.from === i.to
                    ? `${i.from}`
                    : `${i.from} – ${i.to}`
                  : null;
              const summary = [t`${i.count} mốc`, range].filter(Boolean).join(" · ");
              const hasMenu = canEdit && !!i.personId;
              const menuOpen = openMenuKey === i.key;
              return (
                <li
                  key={i.key}
                  className="relative flex min-h-[60px] items-center transition-colors hover:bg-soft"
                >
                  <Link
                    to={href(i)}
                    className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5"
                  >
                    <span
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] ${iconTone(i, idx)}`}
                    >
                      {i.personId ? (
                        <IconUser className="h-5 w-5" />
                      ) : (
                        <IconTree className="h-5 w-5" />
                      )}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-x-4">
                      <span className="truncate text-[17px] font-medium leading-[1.35] text-foreground lg:col-start-1">
                        {i.personId ? i.title : t`Cả dòng họ ${i.title}`}
                      </span>
                      <span className="truncate text-[15px] leading-[1.35] text-muted-foreground lg:col-start-1">
                        {summary}
                      </span>
                      {i.personId && i.onClanCount > 0 && (
                        <span className="truncate text-[14px] leading-[1.35] text-muted-foreground lg:col-start-2 lg:row-span-2 lg:justify-self-end">
                          {t`${i.onClanCount} mốc trên poster dòng họ`}
                        </span>
                      )}
                    </span>
                    {!hasMenu && (
                      <IconChevronRight className="size-5 shrink-0 text-muted-foreground" />
                    )}
                  </Link>
                  {hasMenu && (
                    <div
                      ref={menuOpen ? menuWrapRef : undefined}
                      className="relative shrink-0 pr-1.5"
                    >
                      <button
                        type="button"
                        aria-haspopup="menu"
                        aria-expanded={menuOpen}
                        aria-label={t`Thêm thao tác`}
                        title={t`Thêm thao tác`}
                        onClick={() => setOpenMenuKey(menuOpen ? null : i.key)}
                        className="inline-flex size-11 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-soft hover:text-foreground"
                      >
                        <span aria-hidden="true" className="text-[20px] leading-none">
                          ⋯
                        </span>
                      </button>
                      {menuOpen && (
                        <div
                          role="menu"
                          className="absolute right-1.5 top-11 z-30 min-w-[210px] overflow-hidden rounded-2xl border bg-card py-1 shadow-lg"
                        >
                          <Link
                            role="menuitem"
                            to={href(i)}
                            onClick={() => setOpenMenuKey(null)}
                            className="flex min-h-11 items-center gap-2.5 whitespace-nowrap px-3.5 text-[15px] text-foreground hover:bg-soft"
                          >
                            <IconEye className="size-4 shrink-0 text-muted-foreground" />
                            <span>{t`Xem poster`}</span>
                          </Link>
                          <button
                            type="button"
                            role="menuitem"
                            disabled={remove.isPending}
                            onClick={() => {
                              setOpenMenuKey(null);
                              onDelete(i);
                            }}
                            className="flex min-h-11 w-full items-center gap-2.5 whitespace-nowrap border-t border-[color:var(--ke)] px-3.5 text-left text-[15px] text-destructive hover:bg-soft"
                          >
                            <IconTrash className="size-4 shrink-0" />
                            <span>{t`Xoá dòng thời gian`}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </DividedList>
          <Pagination
            page={paging.page}
            totalPages={paging.totalPages}
            total={paging.total}
            pageSize={paging.pageSize}
            unit={t`dòng thời gian`}
            onPageChange={paging.setPage}
            pageSizeOptions={LIST_PAGE_SIZE_OPTIONS}
            onPageSizeChange={paging.setPageSize}
          />
        </>
      )}

      {canEdit && (
        <Fab label={t`Thêm`} onClick={() => setCreating(true)} />
      )}
      <SidePanel
        open={creating}
        title={t`Thêm dòng thời gian`}
        subtitle={t`Tạo dòng thời gian riêng cho một thành viên. Sau đó thêm các mốc trong đời người đó.`}
        onClose={() => setCreating(false)}
        guard={false}
      >
        <div className="space-y-4">
          <FormSection
            footer={
              createOptions.length === 0
                ? t`Mọi thành viên đều đã có dòng thời gian.`
                : t`Chỉ hiện những thành viên chưa có dòng thời gian riêng.`
            }
          >
            <FilterableSelect
              id="tl-create-person"
              variant="row"
              label={t`Thành viên`}
              icon={<IconUser />}
              value={pick}
              onChange={setPick}
              options={createOptions}
              emptyLabel={t`Chọn thành viên`}
              filterPlaceholder={t`Gõ tên để tìm (không cần dấu)`}
              filterLabel={t`Tìm thành viên`}
            />
          </FormSection>
          <FormActions>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setCreating(false)}
            >
              <IconX />
              {t`Huỷ`}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={!pick}
              onClick={() => {
                setCreating(false);
                navigate(`/clans/${clan.id}/timeline/p/${pick}`);
                setPick("");
              }}
            >
              <IconCheck />
              {t`Tạo và mở poster`}
            </Button>
          </FormActions>
        </div>
      </SidePanel>
    </div>
  );
}
