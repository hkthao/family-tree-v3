import { formatBadge } from "@/lib/utils";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useId, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";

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
import { LoadingState } from "@/components/LoadingState";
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

  const { data: profile } = useQuery({
    queryKey: queryKeys.myProfile(userId),
    queryFn: () => getMyProfile(userId),
    enabled: !!userId,
  });
  const isPlatformAdmin = !!profile?.is_platform_admin;

  // Filters live in the URL so Back from a clan detail restores the
  // tab + search instead of resetting them. See useUrlState.ts.
  const [sp] = useSearchParams();
  const patch = useUrlPatch();
  const rawTab = sp.get("tab");
  const tab: Tab =
    rawTab === "community" || rawTab === "historical" ? rawTab : "mine";
  const sizeBucket = (sp.get("size") ?? "") as ClanSizeBucket | "";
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
  const page = Math.max(1, Number(sp.get("page")) || 1);
  const filterId = useId();
  const view: "list" | "grid" = sp.get("view") === "grid" ? "grid" : "list";
  // Lưới chỉ có trên máy tính; điện thoại luôn là danh sách một cột (bản vẽ 03).
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const grid = view === "grid" && isDesktop;
  const rawCategory = sp.get("nhom") ?? "";
  const histCategory =
    rawCategory in HISTORICAL_CATEGORY_LABEL ? (rawCategory as HistoricalCategory) : null;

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

  useEffect(() => {
    const h = setTimeout(() => {
      // Skip the initial run (search === URL value) so a Back that
      // restored ?page=2 isn't immediately reset to page 1.
      if (search !== debounced) patch({ q: search || null, page: null });
    }, 300);
    return () => clearTimeout(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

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

  // Count fetch for the inactive tab (so the tab label always carries
  // an accurate total — a single 1-row request per refocus).
  const mineCount = useQuery({
    queryKey: queryKeys.myClans(userId, { ...params, page: 1, _count: true }),
    queryFn: () => listMyClans(userId, { ...params, page: 1, pageSize: 1 }),
    enabled: !!userId,
  });
  const communityCount = useQuery({
    queryKey: queryKeys.communityClans(userId, {
      ...params,
      page: 1,
      _count: true,
    }),
    queryFn: () =>
      listCommunityClans(userId, { ...params, page: 1, pageSize: 1 }),
    enabled: !!userId,
  });

  // Tab "Gia phả lịch sử" có danh sách riêng (HistoricalClansSection) — không
  // dùng kết quả (kể cả placeholder giữ lại) của hai tab kia.
  const historicalQ = useQuery({
    queryKey: ["historical-clans"],
    queryFn: () => listHistoricalClans(),
    staleTime: 10 * 60 * 1000,
  });
  const active = tab === "mine" ? mineQ : communityQ;
  const refreshing =
    active.isFetching ||
    mineCount.isFetching ||
    communityCount.isFetching ||
    historicalQ.isFetching;
  const refreshAll = () =>
    Promise.all([
      active.refetch(),
      mineCount.refetch(),
      communityCount.refetch(),
      historicalQ.refetch(),
    ]);
  // Chỉ đưa vào ô chọn những nhóm đang có dòng họ.
  const histCategories = (
    Object.keys(HISTORICAL_CATEGORY_LABEL) as HistoricalCategory[]
  ).filter((c) => historicalQ.data?.some((d) => d.historical_category === c));
  const data = tab === "historical" ? undefined : active.data;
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
    if (pastEnd) patch({ page: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pastEnd]);

  // Huy chương thứ hạng chỉ có nghĩa khi đang xếp theo số thành viên ở tab
  // Cộng đồng (bảng "ganh đua" toàn nền tảng). Tab "Của tôi" / sắp theo
  // tên-mới-tạo thì không gắn medal (gây hiểu nhầm).
  const showMedals =
    tab === "community" && (sort === "quality" || sort === "members");
  const rankBase = (page - 1) * PAGE_SIZE;

  return (
    <div className={`min-h-dvh bg-background pb-[env(safe-area-inset-bottom)] lg:pl-72 ${PAGE_GUIDE_SPACE}`}>
      <AppHeader pageGuide title={isPlatformAdmin ? t`Tất cả dòng họ` : t`Dòng họ`} />
      <main className={`app-frame container max-w-4xl space-y-3 px-4 pb-6 pt-2.5 ${PAGE_GUIDE_FRAME}`}>

        {/* Tab chiếm trọn một hàng (chia đều trên mobile); nút tạo dòng họ nằm ở tiêu đề trang. */}
        <div className="flex items-center gap-2">
          <div
            className={`relative flex w-full min-w-0 gap-0.5 overflow-x-auto bg-muted p-[3px] [scrollbar-width:none] ${historicalQ.data?.length ? "rounded-[22px] sm:rounded-full" : "rounded-full"}`}
            role="tablist"
          >
            <SlidingSelection />
            <TabButton
              icon={<IconHome />}
              stacked={!!historicalQ.data?.length}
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
              stacked={!!historicalQ.data?.length}
              active={tab === "community"}
              onClick={() => setTab("community")}
              label={
                <>
                  {t`Cộng đồng`}
                  {tabCount(communityCount.data?.total)}
                </>
              }
            />
            {historicalQ.data && historicalQ.data.length > 0 && (
              <TabButton
                icon={<IconClock />}
                stacked
                active={tab === "historical"}
                onClick={() => setTab("historical")}
                label={
                  <>
                    <Trans>
                      Lịch sử
                      {tabCount(historicalQ.data.length)}
                    </Trans>
                  </>
                }
              />
            )}
          </div>
        </div>

        <div className="space-y-2">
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
                        className="inline-flex size-11 items-center justify-center rounded-full text-muted-foreground hover:bg-muted disabled:opacity-60"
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

        {isLoading && <LoadingState />}

        {error && <ErrorState error={error} onRetry={() => active.refetch()} />}

        {data &&
          data.rows.length === 0 &&
          (debounced ? (
            <EmptyState
              icon={<IconSearch className="h-10 w-10" />}
              title={t`Không có dòng họ nào khớp "${debounced}"`}
              description={
                tab === "mine"
                  ? t`Thử bỏ bớt từ khoá hoặc đổi sang tab Cộng đồng.`
                  : t`Thử bỏ bớt từ khoá. Dòng họ riêng tư không hiện trong tab Cộng đồng.`
              }
              primary={{
                label: t`Xoá tìm kiếm`,
                icon: <IconX className="size-4" />,
                onClick: () => setSearch(""),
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
                panel: { id: "clan-new" },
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

        {(total > 0 || page > 1) && (
          <Pagination
            page={page}
            totalPages={totalPages}
            total={total}
            pageSize={PAGE_SIZE}
            unit={t`dòng họ`}
            isFetching={active.isFetching}
            onPageChange={setPage}
          />
        )}

        {/* Ba mục phụ gom cuối trang (bản vẽ: nhóm "Thêm"). */}
        <DividedList as="nav" inset="icon" aria-label={t`Thêm`}>
          {tab === "mine" && <ClanQualityTip />}
          {DAI_GIA_PHA_OPEN && (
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
              ...(historicalQ.data?.length ? [{ id: "historical", label: t`Lịch sử` }] : []),
            ]}
          />
        </DividedList>
        <Fab
          to="/clans/new"
          panel={{ id: "clan-new" }}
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
}: {
  active: boolean;
  onClick: () => void;
  label: ReactNode;
  icon: ReactNode;
  stacked: boolean;
}) {
  return (
    <button
      type="button"
      role="tab"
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
  const role = clan.role ? roleLabel(clan.role) : t`Khách`;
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
