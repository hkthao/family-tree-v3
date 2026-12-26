import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { ViewModeSelect } from "@/components/ViewModeSelect";
import { GlobalPanelHost } from "@/components/panel/GlobalPanelHost";
import { Fab } from "@/components/Fab";
import { AppHeader } from "@/components/AppHeader";
import { PageGuide } from "@/components/PageGuide";
import { PAGE_GUIDE_FRAME, PAGE_GUIDE_SPACE } from "@/components/pageGuideLayout";
import {
  IconBuildings,
  IconClock,
  IconHome,
  IconGlobe,
  IconLink,
  IconList,
  IconPlus,
  IconSearch,
  IconTree,
  IconUsers,
} from "@/components/icons";
import { ClanBadges } from "@/components/ClanBadges";
import { ClanQualityTip } from "@/components/ClanQualityTip";
import { DaiGiaPhaBanner } from "@/components/DaiGiaPhaBanner";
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
import { PageHeader } from "@/components/PageHeader";
import { RecordDates } from "@/components/RecordDates";
import { Pagination } from "@/components/Pagination";
import { SearchInput } from "@/components/SearchInput";
import { SlidingSelection } from "@/components/ui/sliding-selection";
import { Select } from "@/components/ui/select";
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
  const view: "list" | "grid" = sp.get("view") === "grid" ? "grid" : "list";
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

  // Huy chương thứ hạng chỉ có nghĩa khi đang xếp theo số thành viên ở tab
  // Cộng đồng (bảng "ganh đua" toàn nền tảng). Tab "Của tôi" / sắp theo
  // tên-mới-tạo thì không gắn medal (gây hiểu nhầm).
  const showMedals =
    tab === "community" && (sort === "quality" || sort === "members");
  const rankBase = (page - 1) * PAGE_SIZE;

  return (
    <div className={`min-h-dvh bg-background pb-[env(safe-area-inset-bottom)] lg:pl-72 ${PAGE_GUIDE_SPACE}`}>
      <AppHeader pageGuide />
      <main className={`container max-w-4xl py-6 px-4 space-y-3 ${PAGE_GUIDE_FRAME}`}>
        <PageHeader
          helpLink={
            <PageGuide
              page="clans"
              tab={tab}
              tabs={[
                { id: "mine", label: t`Của tôi` },
                { id: "community", label: t`Cộng đồng` },
                ...(historicalQ.data?.length ? [{ id: "historical", label: t`Lịch sử` }] : []),
              ]}
            />
          }
          icon={<IconBuildings className="h-7 w-7" />}
          title={isPlatformAdmin ? t`Tất cả dòng họ` : t`Dòng họ`}
          description={
            isPlatformAdmin
              ? t`Mọi dòng họ trên nền tảng.`
              : t`Dòng họ bạn tham gia hoặc theo dõi.`
          }
        />
        <Fab
          to="/clans/new"
          panel={{ id: "clan-new" }}
          label={t`Tạo dòng họ`}
          testId="create-clan-link"
        />
        <GlobalPanelHost />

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

        <DaiGiaPhaBanner />

        {tab !== "historical" && <ClanQualityTip />}

        {/* Filter row — single line on sm+. No external labels; the
            search icon + placeholder, and the dropdown's own default
            label, carry the meaning. h-10 is denser than the default
            h-12 since we're not the primary tap target on this page. */}
        <div className="space-y-2">
          {/* Sắp xếp + quy mô + kiểu hiển thị: nằm trong ngăn kéo bên phải (phễu). */}
          <CollapsibleFilters
            onReset={() => {
              setSort("quality");
              setSizeBucket("");
              setVisibility("");
              changeHistSort("era_asc");
              setHistCategory(null);
            }}
            search={(toggle) => (
              <div>
                <SearchInput
                  label={t`Tìm dòng họ`}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t`Tìm dòng họ (gõ không dấu được)`}
                  rightSlot={
                    <>
                      <button
                        type="button"
                        onClick={() => void refreshAll()}
                        disabled={refreshing}
                        aria-label={t`Làm mới`}
                        title={t`Làm mới`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted disabled:opacity-60"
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
            {/* Bề ngang các ô chọn: KHÔNG dùng `min-w-*` với `flex-none`.
              Khung bọc của <Select> luôn có `w-full`, nên khi không co
              được (flex-none) mỗi ô đòi 100% bề ngang của hàng → hai ô
              cộng lại tràn khỏi khung. Từ lg mới chốt bề ngang cố định;
              hẹp hơn thì để flex-1 chia đều và co được. */}
            <div className="flex flex-col gap-3">
              {tab === "historical" && (
                <Select
                  value={histSort}
                  onChange={(e) => changeHistSort(e.target.value as HistoricalSort)}
                  aria-label={t`Sắp xếp`}
                  icon={<IconList />}
                  className="w-full"
                >
                  {HISTORICAL_SORTS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              )}
              {tab === "historical" && histCategories.length > 1 && (
                <Select
                  value={histCategory ?? ""}
                  onChange={(e) => setHistCategory((e.target.value || null) as HistoricalCategory | null)}
                  aria-label={t`Lọc theo nhóm`}
                  icon={<IconUsers />}
                  className="w-full"
                >
                  <option value="">{t`Tất cả nhóm`}</option>
                  {histCategories.map((c) => (
                    <option key={c} value={c}>
                      {HISTORICAL_CATEGORY_LABEL[c]}
                    </option>
                  ))}
                </Select>
              )}
              {tab !== "historical" && (
                <Select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as ClanSort)}
                  aria-label={t`Sắp xếp`}
                  icon={<IconList />}
                  className="w-full"
                >
                  {(Object.keys(CLAN_SORT_LABEL) as ClanSort[]).map((k) => (
                    <option key={k} value={k}>
                      {CLAN_SORT_LABEL[k]}
                    </option>
                  ))}
                </Select>
              )}
              {tab !== "historical" && visibilityFilterShown && (
                <Select
                  value={visibility}
                  onChange={(e) =>
                    setVisibility(e.target.value as ClanVisibilityFilter | "")
                  }
                  aria-label={t`Lọc theo chế độ hiển thị`}
                  icon={<IconGlobe />}
                  className="w-full"
                >
                  <option value="">{t`Tất cả (công khai và riêng tư)`}</option>
                  <option value="public">{t`Công khai`}</option>
                  <option value="private">{t`Riêng tư`}</option>
                </Select>
              )}
              {tab === "community" && (
                <Select
                  value={sizeBucket}
                  onChange={(e) =>
                    setSizeBucket(e.target.value as ClanSizeBucket | "")
                  }
                  aria-label={t`Lọc theo quy mô`}
                  icon={<IconUsers />}
                  className="w-full"
                >
                  <option value="">{t`Tất cả quy mô`}</option>
                  {(Object.keys(CLAN_SIZE_BUCKETS) as ClanSizeBucket[]).map(
                    (k) => (
                      <option key={k} value={k}>
                        {CLAN_SIZE_BUCKETS[k].label}
                      </option>
                    ),
                  )}
                </Select>
              )}
              <ViewModeSelect
                value={view}
                onChange={setView}
                options={[
                  { value: "list", label: t`Danh sách` },
                  { value: "grid", label: t`Lưới` },
                ]}
              />
            </div>
          </CollapsibleFilters>
        </div>

        {tab === "community" && !isPlatformAdmin && (
          <p className="text-xs text-muted-foreground -mt-2">
            <Trans>
              <Trans>
                Dòng họ công khai bạn chưa tham gia — chỉ xem cây, người còn
                sống được ẩn.
              </Trans>
            </Trans>
          </p>
        )}

        {tab === "historical" && (
          <HistoricalClansSection
            view={view}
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
                onClick: () => setSearch(""),
              }}
            />
          ) : tab === "mine" ? (
            <EmptyState
              icon={<IconTree className="h-10 w-10" />}
              title={t`Bạn chưa tham gia dòng họ nào`}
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
          (view === "grid" ? (
            <ul className="grid grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-3">
              {data.rows.map((c, i) => (
                <ClanCard
                  key={c.id}
                  clan={c}
                  rank={showMedals ? rankBase + i + 1 : undefined}
                  stat={statsMap?.get(c.id)}
                  inlaws={inlawMap?.get(c.id)}
                  linked={linkedMap?.get(c.id)}
                />
              ))}
            </ul>
          ) : (
            <ul className="space-y-2">
              {data.rows.map((c, i) => (
                <ClanRow
                  key={c.id}
                  clan={c}
                  rank={showMedals ? rankBase + i + 1 : undefined}
                  stat={statsMap?.get(c.id)}
                  inlaws={inlawMap?.get(c.id)}
                  linked={linkedMap?.get(c.id)}
                />
              ))}
            </ul>
          ))}

        {total > 0 && (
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
      </main>
    </div>
  );
}

/** Huy hiệu số lượng của tab. */
function tabCount(n: number | undefined) {
  if (!n) return null;
  return <span className="clan-tab-count ml-1 inline-block min-w-5 rounded-full bg-muted-foreground px-1.5 text-xs font-bold leading-5 text-card">{n}</span>;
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

function ClanRow({
  clan,
  rank,
  stat,
  inlaws,
  linked,
}: {
  clan: ClanSummary;
  rank?: number;
  stat?: ClanLeaderboardStat;
  inlaws?: InlawLinkedClan[];
  linked?: LinkedClan[];
}) {
  return (
    <li>
      <Link
        to={`/clans/${clan.id}`}
        className="block rounded-xl border bg-card shadow-sm px-3 py-2.5 sm:px-4 sm:py-3 hover:border-primary transition-colors"
      >
        <div className="flex items-baseline justify-between gap-3 min-w-0">
          <h2 className="clan-name text-lg font-semibold truncate">
            {clan.name}
          </h2>
          <span className="hidden sm:inline text-xs text-muted-foreground shrink-0">
            <Trans>
              {clan.person_count.toLocaleString("vi-VN")} thành viên
            </Trans>
          </span>
        </div>
        {clan.description && (
          <p className="text-muted-foreground text-sm line-clamp-1 sm:line-clamp-2 mt-0.5">
            {clan.description}
          </p>
        )}
        <p className="text-xs text-muted-foreground mt-1">
          <span className="sm:hidden">
            <Trans>
              {clan.person_count.toLocaleString("vi-VN")} thành viên{" • "}
            </Trans>
          </span>
          {clan.role ? (
            <span className="text-foreground">{roleLabel(clan.role)}</span>
          ) : (
            <span>{t`Khách`}</span>
          )}
          {" • "}
          {clan.visibility === "public" ? t`Công khai` : t`Riêng tư`}
        </p>
        <ClanDates
          clan={clan}
          className="hidden sm:block text-xs text-muted-foreground/80 mt-0.5"
        />
        <ClanLinksLine
          inlaws={inlaws}
          linked={linked}
          className="text-xs text-muted-foreground mt-0.5 line-clamp-1"
        />
        {/* Huy hiệu ở dòng cuối, căn lề phải. */}
        <ClanBadges clan={clan} rank={rank} stat={stat} />
      </Link>
    </li>
  );
}

function ClanCard({
  clan,
  rank,
  stat,
  inlaws,
  linked,
}: {
  clan: ClanSummary;
  rank?: number;
  stat?: ClanLeaderboardStat;
  inlaws?: InlawLinkedClan[];
  linked?: LinkedClan[];
}) {
  return (
    <li>
      <Link
        to={`/clans/${clan.id}`}
        className="flex h-full flex-col rounded-xl border bg-card shadow-sm p-3 sm:p-4 hover:border-primary transition-colors"
      >
        <div className="flex items-start justify-center gap-2 min-w-0">
          <h2 className="clan-name text-base font-semibold text-center leading-snug line-clamp-2 min-w-0">
            {clan.name}
          </h2>
        </div>
        {clan.description && (
          <p className="text-muted-foreground text-sm text-justify line-clamp-3 mt-1.5">
            {clan.description}
          </p>
        )}
        <div className="mt-auto pt-3 flex items-center justify-between text-xs text-muted-foreground">
          <span>{clan.person_count.toLocaleString("vi-VN")} thành viên</span>
          <span>
            {clan.role ? (
              <span className="text-foreground">{roleLabel(clan.role)}</span>
            ) : (
              t`Khách`
            )}
            {" • "}
            {clan.visibility === "public" ? t`Công khai` : t`Riêng tư`}
          </span>
        </div>
        <ClanDates
          clan={clan}
          className="hidden sm:block mt-1 text-xs text-muted-foreground/80"
        />
        <ClanLinksLine
          inlaws={inlaws}
          linked={linked}
          className="text-xs text-muted-foreground mt-0.5 line-clamp-1"
        />
        {/* Huy hiệu ở dòng cuối, căn lề phải. */}
        <ClanBadges clan={clan} rank={rank} stat={stat} />
      </Link>
    </li>
  );
}

function roleLabel(role: "admin" | "editor" | "viewer"): string {
  return { admin: t`Quản trị`, editor: t`Biên tập`, viewer: t`Xem` }[role];
}

/** Dòng "Tạo … • Cập nhật …" — chỉ render phần có ngày hợp lệ. */
/** Từ sm: "Tạo … · Cập nhật …"; trên điện thoại chỉ giữ "Cập nhật …" cho gọn (vẫn thấy thời gian cập nhật gần nhất). */
function ClanDates({
  clan,
  className,
}: {
  clan: ClanSummary;
  className: string;
}) {
  const base = className.replace("hidden sm:block", "").trim();
  return (
    <>
      <RecordDates
        createdAt={clan.created_at}
        updatedAt={clan.updated_at}
        className={`hidden sm:block ${base}`}
      />
      <RecordDates
        updatedAt={clan.updated_at}
        className={`sm:hidden ${base}`}
      />
    </>
  );
}
