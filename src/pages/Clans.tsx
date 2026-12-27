import { formatBadge } from "@/lib/utils";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigationType, useSearchParams } from "react-router-dom";

import { Eye, ListOrdered } from "lucide-react";

import { FormSection } from "@/components/form/FormSection";
import { SelectRow } from "@/components/form/SelectRow";
import { GlobalPanelHost } from "@/components/panel/GlobalPanelHost";
import { Fab } from "@/components/Fab";
import { AppHeader } from "@/components/AppHeader";
import { PageGuide } from "@/components/PageGuide";
import { PAGE_GUIDE_FRAME, PAGE_GUIDE_SPACE } from "@/components/pageGuideLayout";
import {
  IconClock,
  IconHome,
  IconGrid,
  IconLink,
  IconPlus,
  IconSearch,
  IconTree,
  IconUsers, IconHelp, IconInfo, IconX } from "@/components/icons";
import { ClanBadges } from "@/components/ClanBadges";
import { ClanListSkeleton } from "@/components/ClanListSkeleton";
import { ClanQualityTip } from "@/components/ClanQualityTip";
import { RecordDates } from "@/components/RecordDates";
import { ClanRecord, ClanRecordList } from "@/components/ClanRecord";
import { DividedList } from "@/components/DividedList";
import { CLAN_EXTRA_ROW, ClanExtraLabel } from "@/components/ClanExtraRow";
import { DAI_GIA_PHA_OPEN } from "@/lib/daiGiaPhaAccess";
import { DESKTOP_QUERY, useMediaQuery } from "@/hooks/useMediaQuery";
import { CollapsibleFilters } from "@/components/CollapsibleFilters";
import { EmptyState } from "@/components/EmptyState";
import {
  HISTORICAL_SORT_KEY,
  HISTORICAL_SORTS,
  HistoricalClansSection,
  readHistoricalSort,
  type HistoricalSort,
} from "@/components/HistoricalClansSection";
import { ErrorState } from "@/components/ErrorState";
import { IconRefresh } from "@/components/icons";
import { Pagination } from "@/components/Pagination";
import { SearchInput } from "@/components/SearchInput";
import { SlidingSelection } from "@/components/ui/sliding-selection";
import { RichSelect } from "@/components/ui/rich-select";

import "./ClansFilters.css";
import { useAuth } from "@/hooks/useAuth";
import { useUrlPatch } from "@/hooks/useUrlState";
import {
  CLAN_SIZE_BUCKETS,
  CLAN_SORT_LABEL,
  getClansInlawLinks,
  getClansLeaderboardStats,
  listCommunityClans,
  listMyClans,
  type ClanLeaderboardStat,
  type ClanSizeBucket,
  type ClanSort,
  type ClanSummary,
  type ClanVisibilityFilter,
  type InlawLinkedClan,
} from "@/lib/queries/clans";
import {
  getClansLinkedClans,
  LINKED_CLAN_RELATION_LABEL,
  type LinkedClan,
} from "@/lib/queries/person-links";
import {
  HISTORICAL_CATEGORY_LABEL,
  listHistoricalClans,
  type HistoricalCategory,
} from "@/lib/queries/historical";
import { queryKeys } from "@/lib/queries/keys";
import { getMyProfile } from "@/lib/queries/profile";

import { t } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";
const PAGE_SIZE = 15;
type Tab = "mine" | "community" | "historical";

export default function Clans() {
  const { user } = useAuth();
  const userId = user?.id ?? "";

  const profileQ = useQuery({
    queryKey: queryKeys.myProfile(userId),
    queryFn: () => getMyProfile(userId),
    enabled: !!userId,
  });
  const isPlatformAdmin = !!profileQ.data?.is_platform_admin;

  // Filters live in the URL so Back from a clan detail restores the
  // tab + search instead of resetting them. See useUrlState.ts.
  const [sp] = useSearchParams();
  const { key: locationKey } = useLocation();
  const panelOpen = sp.get("panel") === "clan-new";
  const patch = useUrlPatch();
  const rawTab = sp.get("tab");
  const tab: Tab =
    rawTab === "community" || rawTab === "historical" ? rawTab : "mine";
  const rawSize = sp.get("size") ?? "";
  const sizeBucket = Object.prototype.hasOwnProperty.call(CLAN_SIZE_BUCKETS, rawSize) ? rawSize as ClanSizeBucket : "";
  const rawSort = sp.get("sort");
  const sort: ClanSort =
    rawSort === "name" ||
    rawSort === "newest" ||
    rawSort === "updated" ||
    rawSort === "members"
      ? rawSort
      : "quality";
  const rawVis = sp.get("vis");
  const visibility: ClanVisibilityFilter | "" =
    rawVis === "public" || rawVis === "private" ? rawVis : "";
  const debounced = sp.get("q") ?? "";
  // Người ngoài chỉ thấy dòng họ công khai ở tab Cộng đồng nên bộ lọc chỉ có nghĩa với tab "Của tôi" hoặc quản trị viên.
  const visibilityFilterShown =
    tab === "mine" || (tab === "community" && isPlatformAdmin);
  const rawPage = Number(sp.get("page"));
  const page = Number.isSafeInteger(rawPage) && rawPage > 1 ? rawPage : 1;
  const filterId = useId();
  const view: "list" | "grid" = sp.get("view") === "grid" ? "grid" : "list";
  // Lưới chỉ có trên máy tính; điện thoại luôn là danh sách một cột (bản vẽ 03).
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const useCreatePanel = useMediaQuery("(min-width: 640px)");
  const createPanel = useCreatePanel ? { id: "clan-new" as const } : undefined;
  const grid = view === "grid" && isDesktop;
  const rawCategory = sp.get("nhom") ?? "";
  const histCategory =
    Object.prototype.hasOwnProperty.call(HISTORICAL_CATEGORY_LABEL, rawCategory) ? (rawCategory as HistoricalCategory) : null;

  // The text box keeps its own live value (seeded from the URL); only
  // the debounced value is pushed to the URL + used for the query.
  const [search, setSearch] = useState(debounced);
  const [histSort, setHistSort] = useState<HistoricalSort>(readHistoricalSort);
  const changeHistSort = (v: HistoricalSort) => {
    setHistSort(v);
    try {
      localStorage.setItem(HISTORICAL_SORT_KEY, v);
    } catch {
      /* bỏ qua */
    }
  };

  const setTab = (next: Tab) =>
    patch({ tab: next === "mine" ? null : next, page: null });
  const setSizeBucket = (next: ClanSizeBucket | "") =>
    patch({ size: next || null, page: null });
  const setSort = (next: ClanSort) =>
    patch({ sort: next === "quality" ? null : next, page: null });
  const setVisibility = (next: ClanVisibilityFilter | "") =>
    patch({ vis: next || null, page: null });
  const setPage = (next: number) =>
    patch({ page: next <= 1 ? null : String(next) });
  const setHistCategory = (next: HistoricalCategory | null) =>
    patch({ nhom: next });
  const setView = (next: "list" | "grid") =>
    patch({ view: next === "list" ? null : "grid" });

  useLayoutEffect(() => setSearch(debounced), [debounced]);
  // Quay lại / Tiến: ô tìm theo đúng URL vừa khôi phục, bỏ chữ đang gõ dở.
  const navigationType = useNavigationType();
  const debouncedRef = useRef(debounced);
  debouncedRef.current = debounced;
  const panelWasOpen = useRef(panelOpen);
  useLayoutEffect(() => {
    // Đóng ngăn kéo cũng là lùi lịch sử: giữ chữ đang gõ dở trong trường hợp đó.
    const closedPanel = panelWasOpen.current && !panelOpen;
    panelWasOpen.current = panelOpen;
    if (navigationType === "POP" && !closedPanel) setSearch(debouncedRef.current);
  }, [navigationType, locationKey, panelOpen]);

  useLayoutEffect(() => {
    if (panelOpen || search === debounced) return;
    // Hủy lịch ghi khi vị trí đổi để callback luôn dùng URL mới nhất.
    const timer = window.setTimeout(() => patch({ q: search || null, page: null }), 300);
    return () => window.clearTimeout(timer);
  }, [search, debounced, patch, locationKey, panelOpen]);

  const params = {
    page,
    pageSize: PAGE_SIZE,
    search: debounced,
    // Size filter only applies to the community tab; keep "Của tôi"
    // unfiltered so the user can always find clans they joined.
    sizeBucket: tab === "community" && sizeBucket ? sizeBucket : null,
    sort,
    visibility: visibilityFilterShown && visibility ? visibility : null,
  };

  const mineQ = useQuery({
    queryKey: queryKeys.myClans(userId, params),
    queryFn: () => listMyClans(userId, params),
    enabled: !!userId && tab === "mine",
    placeholderData: keepPreviousData,
  });
  const communityQ = useQuery({
    queryKey: queryKeys.communityClans(userId, params),
    queryFn: () => listCommunityClans(userId, params),
    enabled: !!userId && tab === "community",
    placeholderData: keepPreviousData,
  });

  // Đếm theo toàn bộ danh sách của từng tab, kể cả khi đang tìm hoặc lọc.
  const countParams = { page: 1, pageSize: 1 };
  const mineCount = useQuery({
    queryKey: queryKeys.myClans(userId, countParams),
    queryFn: () => listMyClans(userId, countParams),
    enabled: !!userId,
  });
  const communityCount = useQuery({
    queryKey: queryKeys.communityClans(userId, countParams),
    queryFn: () => listCommunityClans(userId, countParams),
    enabled: !!userId,
  });

  // Tab "Gia phả lịch sử" có danh sách riêng (HistoricalClansSection) — không
  // dùng kết quả (kể cả placeholder giữ lại) của hai tab kia.
  const historicalQ = useQuery({
    queryKey: ["historical-clans"],
    queryFn: () => listHistoricalClans(),
    staleTime: 10 * 60 * 1000,
  });
  const showHistorical = tab === "historical" || !historicalQ.isSuccess || !!historicalQ.data?.length;
  const extrasRef = useRef<HTMLElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const active = tab === "mine" ? mineQ : communityQ;
  const refreshing =
    (tab !== "historical" && active.isFetching) ||
    profileQ.isFetching ||
    mineCount.isFetching ||
    communityCount.isFetching ||
    historicalQ.isFetching;
  const refreshAll = () =>
    Promise.all([
      ...(tab === "historical" ? [] : [active.refetch()]),
      profileQ.refetch(),
      mineCount.refetch(),
      communityCount.refetch(),
      historicalQ.refetch(),
    ]);
  // Chỉ đưa vào ô chọn những nhóm đang có dòng họ.
  const histCategories = (
    Object.keys(HISTORICAL_CATEGORY_LABEL) as HistoricalCategory[]
  ).filter((c) => historicalQ.data?.some((d) => d.historical_category === c));
  const data = tab === "historical" || active.isError ? undefined : active.data;
  const hasFilters = !!(params.sizeBucket || params.visibility);
  const isLoading = tab !== "historical" && active.isLoading;
  const error = tab === "historical" ? null : active.error;

  // Số liệu huy hiệu chất lượng cho các dòng họ đang hiển thị (1 round-trip).
  const rowIds = (data?.rows ?? []).map((r) => r.id);
  const { data: statsMap } = useQuery({
    queryKey: ["clan-leaderboard-stats", rowIds],
    queryFn: () => getClansLeaderboardStats(rowIds),
    enabled: rowIds.length > 0,
    staleTime: 5 * 60 * 1000,
  });
  // Dòng họ liên kết qua thành viên theo loại khác (họ tổ / họ hậu duệ / họ hàng).
  const { data: linkedMap } = useQuery({
    queryKey: ["clan-linked-clans", rowIds],
    queryFn: () => getClansLinkedClans(rowIds),
    enabled: rowIds.length > 0,
    staleTime: 5 * 60 * 1000,
  });
  // Dòng họ đã kết thông gia (để hiện "Thông gia: …").
  const { data: inlawMap } = useQuery({
    queryKey: ["clan-inlaw-links", rowIds],
    queryFn: () => getClansInlawLinks(rowIds),
    enabled: rowIds.length > 0,
    staleTime: 5 * 60 * 1000,
  });

  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  // Địa chỉ cũ trỏ quá trang cuối: máy chủ báo "Requested range not satisfiable" (hoặc trả trang rỗng), nên về trang đầu.
  const activeQ = tab === "mine" ? mineQ : tab === "community" ? communityQ : null;
  const pastEnd =
    page > 1 &&
    !!activeQ &&
    !activeQ.isFetching &&
    (/range not satisfiable/i.test((activeQ.error as Error | null)?.message ?? "") ||
      (activeQ.data?.rows.length === 0 && !activeQ.isPlaceholderData));
  useEffect(() => {
    if (pastEnd && !panelOpen) patch({ page: null });
  }, [pastEnd, panelOpen, patch]);

  // Huy chương thứ hạng chỉ có nghĩa khi đang xếp theo số thành viên ở tab
  // Cộng đồng (bảng "ganh đua" toàn nền tảng). Tab "Của tôi" / sắp theo
  // tên-mới-tạo thì không gắn medal (gây hiểu nhầm).
  const showMedals =
    tab === "community" && sort === "members" && !active.isPlaceholderData;
  const rankBase = ((data?.page ?? 1) - 1) * PAGE_SIZE;

  return (
    <div className={`min-h-dvh bg-background pb-[env(safe-area-inset-bottom)] lg:pl-72 ${PAGE_GUIDE_SPACE}`}>
      <AppHeader pageGuide title={isPlatformAdmin ? t`Tất cả dòng họ` : t`Dòng họ`} />
      <main className={`app-frame container max-w-4xl space-y-3 px-4 pb-6 pt-2.5 ${PAGE_GUIDE_FRAME}`}>

        {/* Tab chiếm trọn một hàng (chia đều trên mobile); nút tạo dòng họ nằm ở tiêu đề trang. */}
        <div className="flex items-center gap-2">
          <div
            className={`relative flex w-full min-w-0 gap-0.5 overflow-x-auto bg-muted p-[3px] [scrollbar-width:none] ${showHistorical ? "rounded-[22px] sm:rounded-full" : "rounded-full"}`}
            role="tablist"
            aria-label={t`Danh sách dòng họ`}
            onKeyDown={(event) => {
              const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
              const current = buttons.findIndex((button) => button === event.target);
              if (current < 0) return;
              const last = buttons.length - 1;
              const next = {
                ArrowLeft: current === 0 ? last : current - 1,
                ArrowRight: current === last ? 0 : current + 1,
                Home: 0,
                End: last,
              }[event.key];
              if (next === undefined) return;
              event.preventDefault();
              buttons[next].focus();
              buttons[next].click();
            }}
          >
            <SlidingSelection />
            <TabButton
              icon={<IconHome />}
              stacked={showHistorical}
              id={`${filterId}-mine`}
              controls={`${filterId}-results`}
              active={tab === "mine"}
              onClick={() => setTab("mine")}
              label={
                <>
                  {t`Của tôi`}
                  {tabCount(mineCount.data?.total)}
                </>
              }
            />
            <TabButton
              icon={<IconUsers />}
              stacked={showHistorical}
              id={`${filterId}-community`}
              controls={`${filterId}-results`}
              active={tab === "community"}
              onClick={() => setTab("community")}
              label={
                <>
                  {t`Cộng đồng`}
                  {tabCount(communityCount.data?.total)}
                </>
              }
            />
            {showHistorical && (
              <TabButton
                icon={<IconClock />}
                stacked
                id={`${filterId}-historical`}
                controls={`${filterId}-results`}
                active={tab === "historical"}
                onClick={() => setTab("historical")}
                label={
                  <>
                    <Trans>
                      Lịch sử
                      {tabCount(historicalQ.data?.length)}
                    </Trans>
                  </>
                }
              />
            )}
          </div>
        </div>

        <div
          role="tabpanel"
          id={`${filterId}-results`}
          aria-labelledby={`${filterId}-${tab}`}
          className="space-y-3"
        >
          <div ref={searchRef} className="space-y-2">
            <CollapsibleFilters
              onReset={() => {
                patch({ sort: null, size: null, vis: null, nhom: null, page: null });
                changeHistSort("era_asc");
              }}
              search={(toggle) => (
                <div>
                  <SearchInput
                    label={t`Tìm dòng họ`}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={t`Tìm dòng họ…`}
                    rightSlot={
                      <>
                        <button
                          type="button"
                          onClick={() => void refreshAll()}
                          disabled={refreshing}
                          aria-label={t`Làm mới`}
                          title={t`Làm mới`}
                          className="inline-flex size-11 items-center justify-center rounded-full text-muted-foreground hover:bg-soft disabled:opacity-60"
                        >
                          <IconRefresh
                            className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
                          />
                        </button>
                        {toggle}
                      </>
                    }
                  />
                </div>
              )}
              activeCount={
                (tab === "historical"
                  ? histSort !== "era_asc"
                    ? 1
                    : 0
                  : sort !== "quality"
                    ? 1
                    : 0) +
                (tab === "historical" && histCategory ? 1 : 0) +
                (tab === "community" && sizeBucket ? 1 : 0) +
                (tab !== "historical" && visibilityFilterShown && visibility
                  ? 1
                  : 0)
              }
            >
              <FormSection className="clans-filter-group">
                {tab === "historical" ? (
                  <RichSelect
                    id={`${filterId}-sort`}
                    variant="row"
                    label={t`Sắp xếp`}
                    ariaLabel={t`Sắp xếp`}
                    icon={<ListOrdered />}
                    value={histSort}
                    onChange={changeHistSort}
                    options={HISTORICAL_SORTS}
                    searchable
                  />
                ) : (
                  <RichSelect
                    id={`${filterId}-sort`}
                    variant="row"
                    label={t`Sắp xếp`}
                    ariaLabel={t`Sắp xếp`}
                    icon={<ListOrdered />}
                    value={sort}
                    onChange={setSort}
                    options={(Object.keys(CLAN_SORT_LABEL) as ClanSort[]).map((value) => ({
                      value,
                      label: value === "quality" ? t`Đầy đủ nhất` : CLAN_SORT_LABEL[value],
                    }))}
                    searchable
                  />
                )}
                {tab === "historical" && histCategories.length > 1 && (
                  <RichSelect
                    id={`${filterId}-category`}
                    variant="row"
                    label={t`Nhóm`}
                    ariaLabel={t`Lọc theo nhóm`}
                    icon={<IconUsers />}
                    value={histCategory ?? ""}
                    onChange={(value) => setHistCategory(value || null)}
                    options={[
                      { value: "", label: t`Tất cả nhóm` },
                      ...histCategories.map((value) => ({
                        value,
                        label: HISTORICAL_CATEGORY_LABEL[value],
                      })),
                    ]}
                    searchable
                  />
                )}
                {tab !== "historical" && visibilityFilterShown && (
                  <SelectRow
                    id={`${filterId}-visibility`}
                    label={t`Hiển thị`}
                    aria-label={t`Lọc theo chế độ hiển thị`}
                    icon={<Eye />}
                    value={visibility}
                    onChange={(e) => setVisibility(e.target.value as ClanVisibilityFilter | "")}
                  >
                    <option value="">{t`Tất cả`}</option>
                    <option value="public">{t`Công khai`}</option>
                    <option value="private">{t`Riêng tư`}</option>
                  </SelectRow>
                )}
                {tab === "community" && (
                  <RichSelect
                    id={`${filterId}-size`}
                    variant="row"
                    label={t`Quy mô`}
                    ariaLabel={t`Lọc theo quy mô`}
                    icon={<IconUsers />}
                    value={sizeBucket}
                    onChange={setSizeBucket}
                    options={[
                      { value: "", label: t`Tất cả quy mô` },
                      ...(Object.keys(CLAN_SIZE_BUCKETS) as ClanSizeBucket[]).map((value) => ({
                        value,
                        label: CLAN_SIZE_BUCKETS[value].label,
                      })),
                    ]}
                    searchable
                  />
                )}
              </FormSection>
              {isDesktop && (
                <FormSection className="clans-filter-group">
                  <SelectRow
                    id={`${filterId}-view`}
                    label={t`Cách xem`}
                    icon={<IconGrid />}
                    value={view}
                    onChange={(e) => setView(e.target.value as typeof view)}
                  >
                    <option value="list">{t`Danh sách`}</option>
                    <option value="grid">{t`Lưới`}</option>
                  </SelectRow>
                </FormSection>
              )}
            </CollapsibleFilters>
          </div>

          {tab === "community" && !isPlatformAdmin && (
            <p className="flex items-start gap-2 px-0.5 text-[15px] text-muted-foreground">
              <IconInfo className="mt-0.5 size-4 shrink-0 text-primary" />
              <span><Trans>
                  Dòng họ công khai bạn chưa tham gia — chỉ xem cây, người còn
                  sống được ẩn.
              </Trans></span>
            </p>
          )}

          {tab === "historical" && (
            <HistoricalClansSection
              view={grid ? "grid" : "list"}
              search={debounced}
              sort={histSort}
              category={histCategory}
            />
          )}

          {isLoading && <ClanListSkeleton />}

          {error && <ErrorState error={error} onRetry={() => active.refetch()} />}

          {data &&
            data.rows.length === 0 &&
            (debounced || hasFilters ? (
              <EmptyState
                icon={<IconSearch className="h-10 w-10" />}
                title={debounced ? t`Không có dòng họ nào khớp "${debounced}"` : t`Không có dòng họ nào khớp bộ lọc`}
                description={
                  hasFilters
                    ? t`Thử bỏ bộ lọc hoặc dùng từ khoá khác.`
                    : t`Thử bỏ bớt từ khoá.`
                }
                primary={{
                  label: hasFilters ? t`Xoá bộ lọc` : t`Xoá tìm kiếm`,
                  icon: <IconX className="size-4" />,
                  onClick: () => {
                    if (hasFilters) {
                      patch({ size: null, vis: null, page: null });
                    } else {
                      setSearch("");
                      patch({ q: null, page: null });
                    }
                  },
                }}
              />
            ) : tab === "mine" ? (
              <EmptyState
                icon={<IconTree className="h-10 w-10" />}
                title={t`Chưa có dòng họ nào`}
                description={t`Tạo dòng họ đầu tiên — bạn sẽ là quản trị, có thể mời người thân vào sau. Hoặc duyệt các dòng họ công khai ở tab Cộng đồng.`}
                primary={{
                  label: t`Tạo dòng họ`,
                  to: "/clans/new",
                  panel: createPanel,
                  icon: <IconPlus className="h-4 w-4 mr-1.5" />,
                }}
                secondary={{
                  label: t`Xem cộng đồng`,
                  onClick: () => setTab("community"),
                  icon: <IconUsers className="h-4 w-4 mr-1.5" />,
                }}
              />
            ) : (
              <EmptyState
                icon={<IconUsers className="h-10 w-10" />}
                title={t`Chưa có dòng họ công khai để duyệt`}
                description={t`Khi có dòng họ chuyển sang chế độ công khai, họ sẽ xuất hiện ở đây.`}
              />
            ))}

          {data &&
            data.rows.length > 0 &&
            (
              <ClanRecordList grid={grid}>
                {data.rows.map((c, i) => (
                  <ClanItem
                    key={c.id}
                    grid={grid}
                    clan={c}
                    rank={showMedals ? rankBase + i + 1 : undefined}
                    stat={statsMap?.get(c.id)}
                    inlaws={inlawMap?.get(c.id)}
                    linked={linkedMap?.get(c.id)}
                  />
                ))}
              </ClanRecordList>
            )}

          {tab !== "historical" && data && (total > 0 || page > 1) && (
            <Pagination
              page={data.page}
              totalPages={totalPages}
              total={total}
              pageSize={PAGE_SIZE}
              unit={t`dòng họ`}
              isFetching={active.isFetching}
              onPageChange={setPage}
            />
          )}

        </div>

        <ClanQualityTip
          visible={tab === "mine" && (isLoading || !!data?.rows.length)}
          onDismiss={() => {
            const target = extrasRef.current?.querySelector<HTMLElement>("a, button")
              ?? searchRef.current?.querySelector("input");
            target?.focus();
          }}
          renderRows={(tip) => (
            <nav ref={extrasRef} aria-label={t`Thêm`}>
              <DividedList inset="icon">
                {tip}
                {DAI_GIA_PHA_OPEN && tab === "mine" && !error && !!mineCount.data?.total && (
                  <Link to="/dai-gia-pha" className={CLAN_EXTRA_ROW}>
                    <ClanExtraLabel icon={<IconTree />} description={t`Ai cũng có thể nối nhánh họ mình vào cây chung.`}>
                      {t`Xây Đại gia phả chung`}
                    </ClanExtraLabel>
                  </Link>
                )}
                <PageGuide
                  row={{
                    className: CLAN_EXTRA_ROW,
                    content: (
                      <ClanExtraLabel icon={<IconHelp />} description={t`Cách sử dụng trang này.`}>
                        {t`Xem hướng dẫn`}
                      </ClanExtraLabel>
                    ),
                  }}
                  page="clans"
                  tab={tab}
                  tabs={[
                    { id: "mine", label: t`Của tôi` },
                    { id: "community", label: t`Cộng đồng` },
                    ...(showHistorical ? [{ id: "historical", label: t`Lịch sử` }] : []),
                  ]}
                />
              </DividedList>
            </nav>
          )}
        />
        <Fab
          to="/clans/new"
          panel={createPanel}
          label={t`Tạo dòng họ`}
          testId="create-clan-link"
        />
        <GlobalPanelHost />
      </main>
    </div>
  );
}

/** Huy hiệu số lượng của tab. */
function tabCount(n: number | undefined) {
  if (!n) return null;
  return <span title={n > 99 ? String(n) : undefined} className="clan-tab-count ml-1 inline-block min-w-5 rounded-full bg-muted-foreground px-1.5 text-xs font-bold leading-5 text-card">{formatBadge(n)}</span>;
}

function TabButton({
  active,
  onClick,
  label,
  icon,
  stacked,
  id,
  controls,
}: {
  active: boolean;
  onClick: () => void;
  label: ReactNode;
  icon: ReactNode;
  stacked: boolean;
  id: string;
  controls: string;
}) {
  return (
    <button
      type="button"
      role="tab"
      id={id}
      aria-controls={controls}
      tabIndex={active ? 0 : -1}
      aria-selected={active}
      onClick={onClick}
      className={`relative flex h-10 flex-1 items-center justify-center gap-[5px] whitespace-nowrap rounded-[inherit] px-2 text-[15px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${
        active ? "font-bold text-primary [&_.clan-tab-count]:bg-primary [&_.clan-tab-count]:text-primary-foreground" : "hover:text-primary"
      } ${
        stacked ? "max-sm:h-[54px] max-sm:flex-col max-sm:gap-0.5 max-sm:px-0 max-sm:text-[14px] max-sm:leading-tight max-sm:[&_.clan-tab-count]:absolute max-sm:[&_.clan-tab-count]:left-[calc(50%+12px)] max-sm:[&_.clan-tab-count]:top-[3px]" : ""
      }`}
    >
      <span aria-hidden="true" className={stacked ? "[&>svg]:size-[18px] max-sm:[&>svg]:size-[21px]" : "[&>svg]:size-[18px]"}>{icon}</span>
      <span>{label}</span>
    </button>
  );
}

/** MỘT dòng liên kết: "Thông gia: X · Họ tổ: Y · Họ hàng: Z" — ẩn khi chưa liên kết với ai. */
function ClanLinksLine({
  inlaws,
  linked,
  className,
}: {
  inlaws?: InlawLinkedClan[];
  linked?: LinkedClan[];
  className: string;
}) {
  const parts: string[] = [];
  if (inlaws && inlaws.length > 0) {
    parts.push(t`Thông gia: ${inlaws.map((c) => c.clan_name).join(", ")}`);
  }
  const order: LinkedClan["relation"][] = [
    "descendant_of",
    "ancestor_of",
    "related",
  ];
  for (const rel of order) {
    const names = (linked ?? [])
      .filter((l) => l.relation === rel)
      .map((l) => l.linked_clan_name);
    if (names.length)
      parts.push(`${LINKED_CLAN_RELATION_LABEL[rel]}: ${names.join(", ")}`);
  }
  if (parts.length === 0) return null;
  const text = parts.join(" · ");
  return (
    <p className={className} title={text}>
      <IconLink className="inline h-3 w-3 mr-1 -mt-0.5" />
      {text}
    </p>
  );
}

function ClanItem({
  clan,
  grid,
  rank,
  stat,
  inlaws,
  linked,
}: {
  clan: ClanSummary;
  grid: boolean;
  rank?: number;
  stat?: ClanLeaderboardStat;
  inlaws?: InlawLinkedClan[];
  linked?: LinkedClan[];
}) {
  const count = clan.person_count.toLocaleString("vi-VN");
  const role = clan.role ? roleLabel(clan.role) : t`Quản trị nền tảng`;
  const visibility = clan.visibility === "public" ? t`Công khai` : t`Riêng tư`;
  // Khách xem dòng họ công khai: vai trò và chế độ hiển thị là hiển nhiên, chỉ giữ số người.
  const plain = !clan.role && clan.visibility === "public";
  return (
    <ClanRecord
      grid={grid}
      to={`/clans/${clan.id}`}
      name={clan.name}
      description={clan.description}
      meta={
        <>
          <Trans>{count} thành viên</Trans>
          {!plain && ` • ${role} • ${visibility}`}
        </>
      }
      footnote={<RecordDates createdAt={clan.created_at} updatedAt={clan.updated_at} className="text-[13px] text-muted-foreground/80" />}
      links={<ClanLinksLine inlaws={inlaws} linked={linked} className="truncate text-[15px] text-muted-foreground" />}
      chips={<ClanBadges clan={clan} rank={rank} stat={stat} />}
    />
  );
}

function roleLabel(role: "admin" | "editor" | "viewer"): string {
  return { admin: t`Quản trị`, editor: t`Biên tập`, viewer: t`Xem` }[role];
}
