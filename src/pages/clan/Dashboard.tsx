import { EmptyTreeActions } from "@/components/EmptyTreeActions";
import { GenealogyStatsTiles, StatRow } from "@/components/GenealogyStatsTiles";
import { describeDay } from "@/lib/almanac";
import { currentIntlTag } from "@/lib/i18n";
import { useQuery } from "@tanstack/react-query";
import { ContributeLinkPanel } from "@/components/community/ContributeLinkPanel";
import { ShareTreeButton } from "@/components/ShareTreeButton";
import type { ClanDetail } from "@/lib/queries/clan-detail";
import { HomeCustomizeDrawer } from "@/components/HomeCustomizeDrawer";
import {
  SIDE_COLUMN_CARD,
  SIDE_COLUMN_DIVIDERS,
  SIDE_COLUMN_LINK,
  SideColumn,
  SideColumnGroup,
  SideColumnRowContent,
} from "@/components/SideColumn";
import { NextStepCard } from "@/components/NextStepCard";
import { OverviewSearch } from "@/components/OverviewSearch";
import {
  QuickActionsCard,
  useQuickEntries,
} from "@/components/QuickActionsCard";
import { useHomePrefs } from "@/hooks/useHomePrefs";
import { PodcastTodayCard } from "@/components/PodcastTodayCard";
import { upcomingFestivals } from "@/lib/festivals";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import {
  IconArrowRight,
  IconShare2,
  IconCamera,
  IconUserPlus,
  IconPlus,
  IconCheck,
  IconSettings,
  IconLink,
  IconPencil,
  IconSliders,
  IconTree,
  IconMoon,
  IconClock,
  IconScroll,
  IconUser,
  IconList,
} from "@/components/icons";
import { ClanStatsPanel } from "@/components/ClanStatsPanel";
import {
  CommunityCard,
  useCommunitySummary,
} from "@/components/community/CommunityCard";
import { recordMemberVisit } from "@/lib/queries/community";
import { MyProfileCard } from "@/components/MyProfileCard";
import { FamilyPhotoCard } from "@/components/mosaic/FamilyPhotoCard";
import { CARD_TEXT_ACTION, SectionCard } from "@/components/SectionCard";
import { PageHelpVideo } from "@/components/PageHelpVideo";
import { OverviewRowContent } from "@/components/home/OverviewRow";
import { OverviewGroup } from "@/components/home/OverviewGroup";
import { Skeleton } from "@/components/LoadingState";
import { StateCard } from "@/components/StateCard";
import "./Dashboard.css";
import { MapOverviewCard } from "@/components/MapOverviewCard";
import { TimelineOverviewCard } from "@/components/TimelineOverviewCard";
import { RecentActivityPanel } from "@/components/RecentActivityPanel";
import { SubscriptionSettings } from "@/components/SubscriptionSettings";
import { TodayHubCard } from "@/components/TodayHubCard";
import { SideDayCard } from "@/components/calendar/DayCard";
import { QuizHomeCard } from "@/components/quiz/QuizHomeCard";
import { TrackedCard } from "@/components/home/TrackedCard";
import { DESKTOP_QUERY, useMediaQuery } from "@/hooks/useMediaQuery";
import { useWhatsNew, WhatsNewCard } from "@/components/home/WhatsNewCard";
import { RefreshButton } from "@/components/RefreshButton";
import { Button } from "@/components/ui/button";
import { VideoEmptyState } from "@/components/VideoEmptyState";
import { useAuth } from "@/hooks/useAuth";
import { isFeatureEnabled, type ClanFeatureKey } from "@/lib/clanFeatures";
import {
  canEditClan,
  effectiveRole,
  isClanAdmin,
  useClanContext,
} from "@/hooks/useClanContext";
import { clanAccess } from "@/lib/clanHubs";
import { cn } from "@/lib/utils";
import { getClanContentCounts, getClanStats } from "@/lib/queries/clan-stats";
import { getClansInlawLinks } from "@/lib/queries/clans";
import {
  getClansLinkedClans,
  LINKED_CLAN_RELATION_LABEL,
} from "@/lib/queries/person-links";
import { listAnniversaryCandidates, listEvents } from "@/lib/queries/events";
import {
  getClanCompletion,
  getClanTodoSummary,
  type ClanCompletion,
  type TodoCategory,
  type TodoSummaryRow,
} from "@/lib/queries/todo";
import { track } from "@/lib/analytics";
import { queryKeys } from "@/lib/queries/keys";
import { getTreeData } from "@/lib/queries/tree";
import { toIso } from "@/lib/isoDate";
import {
  computeClanUpcoming,
  computeUpcomingAnniversaries,
  computeUpcomingEvents,
  type UpcomingEvent,
} from "@/lib/upcomingEvents";

import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
import { msg } from "@lingui/core/macro";
import { lazyMessages } from "@/lib/i18n/lazy";
const SIDE_KEY = "home:side-closed";

/** `sideOnly`: chỉ vẽ cột "Dành cho bạn" — `ClanLayout` dùng cho mọi trang khác của dòng họ. */
export default function Dashboard({ sideOnly = false }: { sideOnly?: boolean }) {
  const { clan } = useClanContext();
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const canEdit = canEditClan(clan);
  const { show } = useHomePrefs();
  const [customizeOpen, setCustomizeOpen] = useState(false);
  // Todo + completion RPCs are member-only (they raise 42501 for
  // anyone not in clan_members). Skip the queries entirely for
  // non-member visitors of a public clan — they shouldn't see the
  // progress tile anyway, and the 403s pollute the console.
  const isMember = effectiveRole(clan) !== null;
  const { canEvents } = clanAccess(clan);
  const quick = useQuickEntries(clan, canEdit, isMember);
  const [searchParams, setSearchParams] = useSearchParams();
  const showWelcome = searchParams.get("welcome") === "1" && isMember;
  function dismissWelcome() {
    const n = new URLSearchParams(searchParams);
    n.delete("welcome");
    setSearchParams(n, { replace: true });
  }

  const { data: stats } = useQuery({
    queryKey: queryKeys.clanStats(clan.id, userId),
    queryFn: () => getClanStats(clan.id),
    enabled: !!userId,
  });
  // Số phòng ký ức / mộ phần / di sản — member-only (RLS trả 0 cho người ngoài).
  const { data: contentCounts } = useQuery({
    queryKey: ["clan-content-counts", clan.id, userId],
    queryFn: () => getClanContentCounts(clan.id),
    enabled: !!userId && isMember,
    staleTime: 60_000,
  });
  // Ký ức cộng đồng: hàng số trong thẻ Số liệu + thẻ "Đóng góp mới" (gia phả lịch sử không có).
  const communityOn = isMember && clan.kind !== "historical";
  const { data: community } = useCommunitySummary(
    clan.id,
    !!userId && communityOn,
  );
  useEffect(() => {
    if (!userId || !isMember || sideOnly) return;
    // Server bỏ qua admin dòng họ / admin hệ thống; client chỉ gọi 1 lần / ngày.
    recordMemberVisit(clan.id).catch(() => {
      /* đếm lượt không quan trọng bằng trang */
    });
  }, [clan.id, userId, isMember, sideOnly]);
  // Non-members of a public clan need the masked view; raw `persons`
  // RLS would return zero rows for them. Same pattern as /tree.
  const treeSource =
    effectiveRole(clan) === null ? "persons_public_safe" : "persons";
  const { data: tree, isPending: treePending, isError: treeError, refetch: refetchTree } = useQuery({
    queryKey: queryKeys.treeData(clan.id, userId, treeSource),
    queryFn: () => getTreeData(clan.id, treeSource),
    enabled: !!userId,
  });
  const loadingTree = !!userId && !tree && treePending;
  const eventsQuery = useQuery({
    queryKey: queryKeys.events(clan.id, userId),
    queryFn: () => listEvents(clan.id),
    enabled: !!userId && canEvents,
  });
  const events = canEvents ? eventsQuery.data : undefined;
  const anniversariesQuery = useQuery({
    queryKey: [
      ...queryKeys.anniversaries(clan.id, userId),
      treeSource,
    ] as const,
    queryFn: () => listAnniversaryCandidates(clan.id, undefined, treeSource),
    enabled: !!userId,
  });
  const anniversaries = anniversariesQuery.data;
  const eventsStatus =
    (canEvents && eventsQuery.isError) || anniversariesQuery.isError ? "error"
      : (canEvents && eventsQuery.isPending) || anniversariesQuery.isPending ? "loading"
        : "ready";
  const { data: completion } = useQuery({
    queryKey: queryKeys.clanCompletion(clan.id, userId),
    queryFn: () => getClanCompletion(clan.id),
    enabled: !!userId && isMember,
    staleTime: 60_000,
  });
  const { data: todoSummary } = useQuery({
    queryKey: queryKeys.clanTodoSummary(clan.id, userId),
    queryFn: () => getClanTodoSummary(clan.id),
    enabled: !!userId && isMember,
    staleTime: 60_000,
  });
  const { data: inlawMap } = useQuery({
    queryKey: ["clan-inlaw-links", [clan.id]],
    queryFn: () => getClansInlawLinks([clan.id]),
    enabled: !!userId,
    staleTime: 5 * 60 * 1000,
  });
  const inlaws = inlawMap?.get(clan.id) ?? [];
  const { data: linkedMap } = useQuery({
    queryKey: ["clan-linked-clans", clan.id],
    queryFn: () => getClansLinkedClans([clan.id]),
    staleTime: 5 * 60 * 1000,
  });
  const linked = linkedMap?.get(clan.id) ?? [];

  // Sự kiện 30 ngày tới cho thẻ "Hôm nay". Lễ tết ghép ở TẦNG HIỂN THỊ (không nằm trong computeUpcomingEvents —
  // hàm đó là nguồn cho cron gửi mail, mà không ai đăng ký nhận thư nhắc Trung Thu).
  const cardEvents: UpcomingEvent[] = useMemo(() => {
    const today = new Date();
    const a = computeUpcomingEvents({
      today,
      daysAhead: 30,
      persons: tree?.persons ?? [],
      events: events ?? [],
    });
    const b = computeUpcomingAnniversaries({
      today,
      daysAhead: 30,
      anniversaries: anniversaries ?? [],
      generationOffset: clan.generation_offset,
    });
    const pad = (n: number) => String(n).padStart(2, "0");
    const iso = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
    return [...a, ...b, ...upcomingFestivals(iso, 30)].sort(
      (x, y) =>
        x.daysUntil - y.daysUntil || x.title.localeCompare(y.title, "vi"),
    );
  }, [tree, events, anniversaries, clan.generation_offset]);
  const nextStepInput = useMemo(
    () => ({
      persons: tree?.persons ?? [],
      todo: todoSummary,
      counts: contentCounts,
      customEvents: events?.length,
      canEdit,
      isEnabled: (k: ClanFeatureKey) =>
        isFeatureEnabled(clan.disabled_features, k),
      // Giỗ / sự kiện của họ trong 7 ngày tới (không tính lễ tết chung): có thì gợi ý lịch & chia sẻ được nâng lên.
      soonEvents: cardEvents.filter(
        (e) => e.daysUntil <= 7 && e.kind !== "festival",
      ).length,
    }),
    [
      tree,
      todoSummary,
      contentCounts,
      events,
      canEdit,
      clan.disabled_features,
      cardEvents,
    ],
  );

  const showQuick = show("quick");
  // Nhớ họ nào đang mở: đổi sang họ khác thì ngăn (và link vừa tạo) không đi theo.
  const [inviteFor, setInviteFor] = useState<string | null>(null);

  // Cột phụ chỉ có trên màn rộng; tạm ẩn khi ngăn kéo đang mở.
  const wide = useMediaQuery("(min-width: 1200px)");
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const [sideChoice, setSideClosed] = useState<boolean | null>(() => {
    const saved = localStorage.getItem(SIDE_KEY);
    return saved === null ? null : saved === "1";
  });
  const news = useWhatsNew(userId, desktop);
  const treeReady = !!tree?.persons.length;
  const treeEmpty = tree?.persons.length === 0;
  const hasQuiz = tree && tree.persons.length > 0 && isMember && show("quiz");
  const hasToday = !!tree && tree.persons.length > 0 && show("today");
  const sideAvailable = desktop && treeReady && !customizeOpen && !!(hasQuiz || hasToday || news);
  const sideCollapsed = sideChoice ?? !wide;
  const hasSide = sideAvailable && !sideCollapsed;
  const [dayOffset, setDayOffset] = useState(0);
  const now = new Date();
  const todayIso = toIso({ y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() });
  const selectedDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset);
  const selectedIso = toIso({
    y: selectedDay.getFullYear(),
    m: selectedDay.getMonth() + 1,
    d: selectedDay.getDate(),
  });
  const overviewLunar = hasToday ? describeDay(hasSide ? selectedIso : todayIso)?.lunar : undefined;
  const sideDayEvents = useMemo(() => {
    if (!hasSide || !hasToday || !tree) return undefined;
    return computeClanUpcoming({
      today: new Date(`${selectedIso}T12:00:00`),
      daysAhead: 0,
      persons: tree.persons,
      events: events ?? [],
      anniversaries: anniversaries ?? [],
      generationOffset: clan.generation_offset,
    }).filter((event) => event.date === selectedIso);
  }, [hasSide, hasToday, selectedIso, tree, events, anniversaries, clan.generation_offset]);
  const hasNextStep = tree && tree.persons.length > 0 && isMember && show("nextstep");
  const nextStepCard = hasNextStep && (
    <TrackedCard card="nextstep"><NextStepCard clanId={clan.id} input={nextStepInput} wrap /></TrackedCard>
  );
  const quizCard = hasQuiz && (
    <TrackedCard card="quiz">
      <QuizHomeCard clanId={clan.id} clanName={clan.name} userId={userId} disabled={clan.disabled_features} sideColumn={hasSide} />
    </TrackedCard>
  );
  function toggleSide() {
    const next = !sideCollapsed;
    setSideClosed(next);
    localStorage.setItem(SIDE_KEY, next ? "1" : "0");
    track("home_side_toggle", { open: !next });
  }

  const sideItems = [
    news && t`Có gì mới`,
    hasQuiz && t`Đố vui`,
    hasToday && t`Lịch âm, ngày tốt`,
  ].filter(Boolean).join(" · ");

  const linkedClans =
    (inlaws.length > 0 || linked.length > 0) && (
      <SectionCard
        id="overview-linked-clans"
        icon={<IconLink />}
        title={t`Liên kết dòng họ`}
        description={t`Liên kết với ${inlaws.length + linked.length} dòng họ`}
      >
        <LinkedClanChips
          items={[
            ...inlaws.map((c) => ({ key: `inlaw-${c.clan_id}`, id: c.clan_id, label: t`Thông gia`, name: c.clan_name })),
            ...linked.map((c) => ({
              key: `${c.linked_clan_id}-${c.relation}`,
              id: c.linked_clan_id,
              label: LINKED_CLAN_RELATION_LABEL[c.relation],
              name: c.linked_clan_name,
            })),
          ]}
        />
      </SectionCard>
    );
  const hasCommunityCard = !!tree?.persons.length && communityOn && show("community");
  const openInvite = () => setInviteFor(clan.id);
  const shortcuts = (
    <TrackedCard card="shortcuts">
      <DashboardShortcuts
        key={clan.id}
        clan={clan}
        onInvite={openInvite}
      />
    </TrackedCard>
  );

  const mapCard = isMember && show("map") && <TrackedCard card="map"><MapOverviewCard clanId={clan.id} /></TrackedCard>;

  const side = (
    <>
      <HomeCustomizeDrawer
        open={customizeOpen}
        onClose={() => setCustomizeOpen(false)}
        catalog={quick.catalog}
        shown={quick.shown}
        pinned={quick.pinned}
      />
      {sideAvailable && (
        <SideColumn
          overview
          title={t`Dành cho bạn`}
          closed={sideCollapsed}
          onToggle={toggleSide}
          openLabel={t`Mở cột phụ: ${sideItems}`}
          openTitle={t`Mở cột phụ`}
          closeLabel={t`Thu gọn cột phụ`}
        >
          <div className="grid content-start gap-4 leading-[1.4]">
            {hasNextStep && (
              <SideColumnGroup title={t`Gợi ý tiếp theo`}>
                <div className={`overview-side-card ${SIDE_COLUMN_CARD}`}>
                  <TrackedCard card="nextstep">
                    <NextStepCard clanId={clan.id} input={nextStepInput} sideColumn />
                  </TrackedCard>
                </div>
              </SideColumnGroup>
            )}
            {hasToday && (
              <SideColumnGroup title={t`Lịch ngày`}>
                <div className={`overview-side-card ${SIDE_COLUMN_CARD}`}>
                  <TrackedCard card="almanac">
                    <SideDayCard
                      iso={selectedIso}
                      todayIso={todayIso}
                      onPrev={() => setDayOffset((offset) => offset - 1)}
                      onNext={() => setDayOffset((offset) => offset + 1)}
                      onToday={() => setDayOffset(0)}
                      dayEvents={eventsStatus === "ready" || !!sideDayEvents?.length ? sideDayEvents : undefined}
                      detailHref={isMember ? `/clans/${clan.id}/xem-ngay?date=${selectedIso}` : undefined}
                    />
                  </TrackedCard>
                </div>
              </SideColumnGroup>
            )}
            {(hasQuiz || news) && (
              <SideColumnGroup title={t`Khám phá`}>
                <div className={`overview-side-card ${SIDE_COLUMN_CARD} ${SIDE_COLUMN_DIVIDERS} [&>*+*]:before:left-[46px]`}>
                  {quizCard}
                  {news && <TrackedCard card="news"><WhatsNewCard item={news} /></TrackedCard>}
                </div>
              </SideColumnGroup>
            )}
            <SideColumnGroup title={t`Trang chủ`}>
              <div className={SIDE_COLUMN_CARD}>
                <button type="button" className={SIDE_COLUMN_LINK} aria-label={t`Tuỳ chỉnh trang chủ`} aria-describedby="side-customize-phu" onClick={() => setCustomizeOpen(true)}>
                  <SideColumnRowContent icon={<IconSliders />} subtitle={t`Chọn thẻ và thao tác muốn hiện`} subtitleId="side-customize-phu">
                    {t`Tuỳ chỉnh trang chủ`}
                  </SideColumnRowContent>
                </button>
              </div>
            </SideColumnGroup>
          </div>
        </SideColumn>
      )}
    </>
  );
  if (sideOnly) return side;

  return (
    <div className="clan-overview">
      <h1 className="sr-only">{t`Tổng quan`}</h1>
      <p className="sr-only">{t`Trang chủ của ${clan.name}.`}</p>
      {!loadingTree && !showQuick && (
        <div className="flex items-center gap-1">
          <Button
            size="icon-sm"
            variant="outline"
            type="button"
            onClick={() => setCustomizeOpen(true)}
            aria-label={t`Tuỳ chỉnh trang chủ`}
            title={t`Tuỳ chỉnh trang chủ`}
            data-testid="dashboard-customize"
          >
            <IconSliders className="h-4 w-4" />
          </Button>
          {/* Lối tắt tới Cài đặt dòng họ — chỉ quản trị mới thấy (trang đó chỉ
            quản trị vào được), khỏi phải mở menu trái. */}
          {isClanAdmin(clan) &&
            isFeatureEnabled(clan.disabled_features, "inlaws") && (
              <Button asChild size="icon-sm" variant="outline">
                <Link
                  to={`/clans/${clan.id}/inlaws`}
                  aria-label={t`Liên kết dòng họ`}
                  title={t`Liên kết dòng họ`}
                  data-testid="dashboard-inlaws-link"
                >
                  <IconLink className="h-4 w-4" />
                </Link>
              </Button>
            )}
          {canEditClan(clan) && (
            <Button asChild size="icon-sm" variant="outline">
              <Link
                to={`/clans/${clan.id}/so-gia-pha`}
                aria-label={t`Chỉnh sửa thông tin dòng họ`}
                title={t`Chỉnh sửa thông tin dòng họ`}
                data-testid="dashboard-edit-clan-link"
              >
                <IconPencil className="h-4 w-4" />
              </Link>
            </Button>
          )}
          {isClanAdmin(clan) && (
            <Button asChild size="icon-sm" variant="outline">
              <Link
                to={`/clans/${clan.id}/settings`}
                aria-label={t`Cài đặt dòng họ`}
                title={t`Cài đặt dòng họ`}
                data-testid="dashboard-settings-link"
              >
                <IconSettings className="h-4 w-4" />
              </Link>
            </Button>
          )}
        </div>
      )}

      {!loadingTree && clan.description && <ClanDescription text={clan.description} />}

      {/* Máy tính đủ rộng: ô tìm và ba nút chung một hàng, chật thì tự xuống dòng. */}
      <div className="overview-top">
      {/* Ô tìm người ở ĐẦU trang: tìm người là thao tác dùng nhiều thứ hai của app. */}
      {tree &&
        tree.persons.length > 0 &&
        (isMember || clan.public_show_tree) && (
          <OverviewSearch
            clanId={clan.id}
            rightSlot={
              <RefreshButton
                clanId={clan.id}
                cachedVersion={clan.data_version}
                compact
                className="size-10 border-0 bg-transparent text-muted-foreground shadow-none hover:bg-hover lg:size-9"
              />
            }
          />
        )}

      {/* Ba việc hay dùng (gửi link, mời góp ảnh, mời thành viên) đứng đầu trang. */}
      {treeReady && shortcuts}
      {treeEmpty && canEdit && canInviteContribution(clan) && <ContributionShortcut onClick={openInvite} emptyTree />}
      </div>

      {/* Thẻ "Hôm nay" — GỘP trang Hôm nay cũ, đặt ngay dưới phần tiêu đề, mô tả và gợi ý: lịch
          âm/ngày tốt xấu, giỗ & sinh nhật & lễ tết hôm nay / 7 ngày / 30 ngày. Đổi mỗi ngày → lý do mở app hằng ngày. */}
      {/* Mỗi hàng một chủ đề. Hàng 1: sự kiện và việc nhắc — quan trọng nhất nên đứng đầu. */}
      <div className="overview-pair overview-pair--stretch">
        {tree && tree.persons.length > 0 && show("today") && (
          <TrackedCard card="today">
            <TodayHubCard clanId={clan.id} events={cardEvents} part="events" canOpenEvents={canEvents} eventsStatus={eventsStatus} />
          </TrackedCard>
        )}
        {userId && isMember && tree && tree.persons.length > 0 && show("follow") && (
          <TrackedCard card="follow">
            <SubscriptionSettings key={`${clan.id}:${userId}`} clanId={clan.id} variant="home" />
          </TrackedCard>
        )}
      </div>
      {/* Thao tác nhanh đứng trước Tư liệu dòng họ. */}
      {treeReady && showQuick && (
        <TrackedCard card="quick">
          <QuickActionsCard
            clan={clan}
            canEdit={canEdit}
            isMember={isMember}
            onCustomize={() => setCustomizeOpen(true)}
          />
        </TrackedCard>
      )}
      {/* Sau đó tới Tư liệu dòng họ; các thẻ còn lại xếp bên dưới. */}
      {tree && tree.persons.length > 0 && (
        <OverviewGroup icon={<IconScroll />} title={t`Tư liệu dòng họ`} split>
          {/* Máy tính: hai cột độc lập để mục đang mở không chiếm cả hàng; điện thoại: một cột. */}
          <div className="overview-col">
          {show("stats") &&
            (() => {
              const useStatsRpc = isMember && stats && stats.total_persons > 0;
              const counts = useStatsRpc
                ? {
                    total: stats!.total_persons,
                    maxGen: stats!.max_generation,
                    males: stats!.males,
                    females: stats!.females,
                    living: stats!.living,
                    deceased: stats!.deceased,
                  }
                : {
                    total: tree.persons.length,
                    maxGen: tree.persons.reduce<number | null>(
                      (m, p) =>
                        p.generation == null
                          ? m
                          : m == null || p.generation > m
                            ? p.generation
                            : m,
                      null,
                    ),
                    males: tree.persons.filter((p) => p.gender === "M").length,
                    females: tree.persons.filter((p) => p.gender === "F")
                      .length,
                    living: tree.persons.filter((p) => p.is_living).length,
                    deceased: tree.persons.filter((p) => !p.is_living).length,
                  };
              return (
                <TrackedCard card="stats">
                <ClanStatsPanel
                  counts={counts}
                  persons={tree.persons}
                  footer={
                    isMember ? (
                      <Link
                        to={`/clans/${clan.id}/du-lieu?muc=thong-ke`}
                        className={`${CARD_TEXT_ACTION} -mr-2`}
                      >
                        {t`Xem thống kê và kiểm tra dữ liệu`}
                        <IconArrowRight className="h-4 w-4" />
                      </Link>
                    ) : undefined
                  }
                >
                  {isMember && contentCounts && (
                    <ResourceTiles
                      canEdit={canEdit}
                      items={[
                        {
                          to: `/clans/${clan.id}/graves`,
                          label: t`Mộ phần & tro cốt`,
                          value: contentCounts.resting_places,
                        },
                        {
                          to: `/clans/${clan.id}/heritage`,
                          label: t`Di sản văn hoá`,
                          value: contentCounts.heritage_items,
                        },
                        {
                          to: `/clans/${clan.id}/memory-room`,
                          label: t`Phòng ký ức`,
                          value: contentCounts.memory_rooms,
                        },
                      ]}
                    />
                  )}
                  {isMember && <GenealogyStatsTiles clanId={clan.id} />}
                  {communityOn && community && (
                    <div className="border-t pt-2">
                      <StatRow
                        to={`/clans/${clan.id}/dong-gop`}
                        label={weekSummary(community)}
                      />
                    </div>
                  )}
                </ClanStatsPanel>
                </TrackedCard>
              );
            })()}
          {!desktop && mapCard}
          </div>
          <div className="overview-col">
          {desktop && mapCard}
          {isMember &&
            userId &&
            show("photos") &&
            isFeatureEnabled(clan.disabled_features, "mosaic") && (
              <TrackedCard card="photos"><FamilyPhotoCard clanId={clan.id} userId={userId} /></TrackedCard>
            )}
          </div>
        </OverviewGroup>
      )}
      {/* Dòng thời gian là thẻ riêng, trọn một hàng: poster ngang cần bề rộng. */}
      {tree && tree.persons.length > 0 && isMember && show("timeline") && (
        <TrackedCard card="timeline"><TimelineOverviewCard clanId={clan.id} /></TrackedCard>
      )}
      {showWelcome && !loadingTree && (
        <section
          aria-label={t`Chào mừng`}
          className="space-y-3 rounded-[18px] bg-card p-3.5"
        >
          <div>
            <p className="font-bold">
              <Trans>Chào mừng bạn đến với dòng họ {clan.name}!</Trans>
            </p>
            <p className="text-sm text-muted-foreground">
              <Trans>Hai bước để cùng vun đắp gia phả: cho biết bạn là ai trong
                    cây, rồi bổ sung người thân của mình.</Trans>
            </p>
          </div>
          <div className="flex gap-2">
            <Button asChild className="min-h-11 lg:min-h-9 flex-1 whitespace-nowrap rounded-full px-2 sm:flex-none sm:px-4">
              <Link
                to={`/clans/${clan.id}/tree${treeEmpty ? "" : "?view=lineage"}`}
                onClick={() => {
                  track("onboarding_lineage_click");
                  dismissWelcome();
                }}
              >
                <IconTree className="h-4 w-4 mr-1.5" />
                {treeEmpty ? t`Xem cây gia phả` : t`Tôi là ai trong cây?`}
              </Link>
            </Button>
            <Button variant="outline" className="min-h-11 lg:min-h-9 shrink-0 rounded-full px-4" onClick={dismissWelcome}>
              <IconClock className="h-4 w-4 mr-1.5" />
              {t`Để sau`}
            </Button>
          </div>
        </section>
      )}

      {loadingTree && <OverviewLoading />}
      {!tree && treeError && (
        <StateCard
          role="alert"
          tone="error"
          title={t`Không tải được gia phả`}
          actions={<Button type="button" onClick={() => void refetchTree()}>{t`Thử lại`}</Button>}
        />
      )}

      {/* Empty-state check uses the tree query (which goes through the
          masked view for non-members of public clans) — `stats` runs
          as security_invoker so it'd return 0 for non-members even
          when the clan has people, producing a misleading "no one in
          this clan yet" message on real, populated public clans. */}
      {tree && tree.persons.length === 0 ? (
        canEdit ? (
          <VideoEmptyState
            videoId="them-thuy-to"
            title={t`Chưa có ai trong dòng họ`}
            description={t`Bắt đầu bằng cách thêm Thuỷ tổ và người thân, hoặc nhập gia phả từ tệp.`}
            actions={<EmptyTreeActions clanId={clan.id} overview />}
          />
        ) : (
          <StateCard
            className="items-start border-0 p-3.5 text-left"
            title={t`Chưa có ai trong dòng họ`}
            description={t`Quản trị/biên tập viên sẽ thêm thành viên trước.`}
          />
        )
      ) : tree && tree.persons.length > 0 ? (
        <>
          <div className="overview-pair overview-pair--stretch">
            {completion && completion.total > 0 && show("completion") && (
              <TrackedCard card="completion">
                <CompletionTile
                  clanId={clan.id}
                  completion={completion}
                  summary={todoSummary ?? []}
                />
              </TrackedCard>
            )}
            {hasCommunityCard && (
              <TrackedCard card="community">
                <CommunityCard
                  clanId={clan.id}
                  canModerate={canEdit}
                />
              </TrackedCard>
            )}
          </div>
            <OverviewGroup icon={<IconUser />} title={t`Của tôi`} split>
              {/* Máy tính: hai cột độc lập; điện thoại: một cột theo đúng thứ tự. */}
              <div className="overview-col overview-col-mine overview-col-dau">
                {isMember && userId && show("profile") && (
                  <TrackedCard card="profile">
                    <MyProfileCard
                      clanId={clan.id}
                      userId={userId}
                      persons={tree?.persons}
                    />
                  </TrackedCard>
                )}
                {linkedClans && <div data-home-card="linked">{linkedClans}</div>}
              </div>
              <div className="overview-col overview-col-mine">
                {show("podcast") && <TrackedCard card="podcast"><PodcastTodayCard /></TrackedCard>}
                {effectiveRole(clan) !== null && show("activity") && (
                  <TrackedCard card="activity"><RecentActivityPanel clanId={clan.id} /></TrackedCard>
                )}
              </div>
            </OverviewGroup>
          {!hasSide && nextStepCard}
          {!hasSide && (
            <OverviewGroup icon={<IconList />} title={t`Khác`}>
              {hasToday && (
                <TrackedCard card="almanac">
                  <SectionCard
                    id="overview-inline-almanac"
                    icon={<IconMoon />}
                    title={t`Lịch ngày`}
                    description={overviewLunar ? t`Ngày âm ${overviewLunar.day}/${overviewLunar.month}` : t`Ngày âm, ngày dương`}
                    rowSubtitle
                    bodyClassName="px-3.5 pb-3"
                  >
                    <TodayHubCard clanId={clan.id} events={cardEvents} part="almanac" canOpenDay={isMember} />
                  </SectionCard>
                </TrackedCard>
              )}
              {quizCard}
              <CustomizeRow onOpen={() => setCustomizeOpen(true)} />
              <div className="overview-help"><PageHelpVideo size="text" /></div>
            </OverviewGroup>
          )}
        </>
      ) : null}

      {treeEmpty && showQuick && (
        <OverviewGroup icon={<IconList />} title={t`Khác`}>
          <CustomizeRow onOpen={() => setCustomizeOpen(true)} />
        </OverviewGroup>
      )}
      {treeEmpty && linkedClans}
      {!loadingTree && (!tree || tree.persons.length === 0 || hasSide) && (
        <div className="overview-help"><PageHelpVideo size="text" /></div>
      )}

      {canInviteContribution(clan) && (
        <ContributeLinkPanel
          key={clan.id}
          overview
          open={inviteFor === clan.id}
          onClose={() => setInviteFor(null)}
          clanId={clan.id}
          clanName={clan.name}
        />
      )}

      {side}
    </div>
  );
}

function CustomizeRow({ onOpen }: { onOpen: () => void }) {
  return (
    <button type="button" className="overview-row" aria-label={t`Tuỳ chỉnh trang chủ`} onClick={onOpen}>
      <OverviewRowContent icon={<IconSliders />}>
        {t`Tuỳ chỉnh trang chủ`}
        <span data-section-subtitle className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">{t`Chọn thẻ và thao tác muốn hiện.`}</span>
      </OverviewRowContent>
    </button>
  );
}

// Điện thoại: biểu tượng trên, chữ dưới để ba nút không rớt dòng; máy tính: một hàng dạng viên thuốc.
const SHORTCUT_TILE =
  "flex min-h-[58px] min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-[14px] border-[0.5px] bg-card px-1 py-1.5 text-center text-[13px] whitespace-nowrap leading-tight transition-colors hover:bg-hover lg:h-11 lg:min-h-0 lg:flex-row lg:gap-2 lg:rounded-full lg:px-3.5 lg:py-0 lg:text-[15px] [&>svg]:size-5 [&>svg]:shrink-0 [&>svg]:text-primary";

/** Số dòng họ liên kết hiện sẵn; nhiều hơn thì gộp vào nút "+n" để không vỡ bố cục. */
const LINKED_CLANS_SHOWN = 2;

function LinkedClanChips({ items }: { items: { key: string; id: string; label: string; name: string }[] }) {
  const [all, setAll] = useState(false);
  const rest = items.length - LINKED_CLANS_SHOWN;
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      {(all ? items : items.slice(0, LINKED_CLANS_SHOWN)).map((c) => (
        <Link
          key={c.key}
          to={`/clans/${c.id}`}
          className="inline-flex max-w-full items-center gap-1.5 rounded-full border bg-muted/40 px-3 py-1 text-sm transition-colors hover:border-primary"
        >
          <span className="shrink-0 text-xs text-muted-foreground">{c.label}</span>
          <span className="truncate">{c.name}</span>
        </Link>
      ))}
      {rest > 0 && (
        <button type="button" aria-expanded={all} onClick={() => setAll((v) => !v)} className={CARD_TEXT_ACTION}>
          {all ? t`Thu gọn` : t`+${rest} dòng họ nữa`}
        </button>
      )}
    </div>
  );
}

export function DashboardShortcuts({
  clan,
  onInvite,
}: {
  clan: ClanDetail;
  onInvite: () => void;
}) {
  const canManage = isClanAdmin(clan);
  const showInvite = canInviteContribution(clan);

  if (!canManage && !showInvite) return null;

  return (
    <div className="overview-shortcuts flex gap-2">
      {canManage && (
        <ShareTreeButton
          overview
          clanId={clan.id}
          clanName={clan.name}
          trigger={(open) => (
            <button type="button" className={SHORTCUT_TILE} onClick={open}>
              <IconShare2 className="h-5 w-5 text-primary" />
              {t`Chia sẻ`}
            </button>
          )}
        />
      )}
      {showInvite && <ContributionShortcut onClick={onInvite} />}
      {canManage && (
        <Link className={SHORTCUT_TILE} to={`/clans/${clan.id}/members?moi=1`} aria-label={t`Mời thành viên`}>
          <IconUserPlus className="h-5 w-5 text-primary" />
          {t`Mời`}
        </Link>
      )}
    </div>
  );
}

function canInviteContribution(clan: ClanDetail) {
  return effectiveRole(clan) !== null && clan.kind !== "historical";
}

function ContributionShortcut({ onClick, emptyTree = false }: { onClick: () => void; emptyTree?: boolean }) {
  if (emptyTree) return <Button type="button" variant="outline" onClick={onClick}><IconCamera />{t`Mời góp ảnh`}</Button>;
  return (
    <button type="button" className={SHORTCUT_TILE} onClick={onClick} aria-label={t`Góp ảnh: tạo link mời cả nhà`}>
      <IconCamera />
      {t`Góp ảnh`}
    </button>
  );
}

/** Gộp hoạt động trong tuần thành một câu, tránh ba ô số 0. */
function weekSummary(week: {
  visits_week: number;
  contributors_week: number;
  memories_week: number;
}): string {
  const visits = week.visits_week;
  const contributors = week.contributors_week;
  const memories = week.memories_week;
  const parts = [
    visits > 0 && t`${visits} lượt ghé`,
    contributors > 0 && t`${contributors} người góp`,
    memories > 0 ? t`${memories} đóng góp mới` : t`chưa có đóng góp mới`,
  ].filter(Boolean);
  const summary = parts.join(" · ");
  return t`Tuần này: ${summary}`;
}

/**
 * Kho tư liệu trong thẻ thống kê: số lớn + nhãn, bấm để mở. Mục còn trống thành lời mời "+" cho người
 * có quyền sửa, ẩn với người chỉ xem.
 */
function ResourceTiles({
  items,
  canEdit,
}: {
  items: { to: string; label: string; value: number }[];
  canEdit: boolean;
}) {
  const shown = items.filter((item) => canEdit || item.value > 0);
  if (shown.length === 0) return null;
  return (
    <div className="border-t pt-4">
      <p className="mb-2 text-sm font-medium">{t`Tư liệu dòng họ`}</p>
      <div className="grid grid-cols-3 gap-2">
        {shown.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            className={cn(
              "flex flex-col items-center rounded-md border bg-muted/20 px-2 py-2.5 text-center transition-colors hover:border-primary hover:bg-hover",
              item.value === 0 && "border-dashed bg-transparent",
            )}
          >
            {item.value > 0 ? (
              <span className="text-2xl font-semibold leading-none tabular-nums text-primary">
                {item.value}
              </span>
            ) : (
              <>
                <IconPlus
                  className="h-6 w-6 text-muted-foreground"
                  aria-hidden="true"
                />
                <span className="sr-only">{t`Chưa có, bấm để thêm`}</span>
              </>
            )}
            <span className="mt-1 text-xs leading-tight text-muted-foreground">
              {item.label}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}

/**
 * Clan description block. Long family histories (multi-paragraph)
 * push the rest of the dashboard below the fold on mobile, so we
 * clamp to ~3 lines + a "Xem thêm" toggle. Desktop (sm+) shows
 * the whole text — there's plenty of vertical room.
 */
function ClanDescription({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const [overflow, setOverflow] = useState(false);
  const preview = useRef<HTMLParagraphElement>(null);
  const id = useId();
  const typography = "text-[15px] leading-[1.45] text-muted-foreground whitespace-pre-line [overflow-wrap:anywhere]";

  useLayoutEffect(() => {
    const node = preview.current;
    if (!node) return;
    const measure = () => setOverflow(node.scrollHeight > node.clientHeight);
    measure();
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(measure);
    observer?.observe(node);
    // A font change can alter wrapping without changing the clamped height.
    document.fonts?.addEventListener("loadingdone", measure);
    return () => {
      observer?.disconnect();
      document.fonts?.removeEventListener("loadingdone", measure);
    };
  }, [text]);

  return (
    <div className="relative">
      <p ref={preview} aria-hidden="true" className={`pointer-events-none invisible absolute inset-x-0 top-0 line-clamp-3 ${typography}`}>
        {text}
      </p>
      <p id={id} className={`${typography} ${expanded ? "" : "line-clamp-3 sm:line-clamp-none"}`}>{text}</p>
      {overflow && (
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={id}
          onClick={() => setExpanded((value) => !value)}
          className="text-[15px] font-semibold text-primary hover:underline sm:hidden"
        >
          {expanded ? t`Thu gọn` : t`Xem thêm`}
        </button>
      )}
    </div>
  );
}

function OverviewLoading() {
  return (
    <div role="status" className="space-y-3">
      <span className="sr-only">{t`Đang tải…`}</span>
      <div aria-hidden="true" className="flex h-7 items-center justify-center">
        <span className="size-6 rounded-full border-[3px] border-dotted border-muted-foreground/45 border-t-muted-foreground motion-safe:animate-spin" />
      </div>
      <Skeleton className="h-3.5 w-11/12 rounded-full" />
      <Skeleton className="h-3.5 w-7/12 rounded-full" />
      <Skeleton className="h-11 rounded-xl" />
      <div aria-hidden="true" className="space-y-3.5 rounded-[18px] bg-card p-4">
        <Skeleton className="h-[18px] w-28 rounded-lg" />
        {[0, 1].map((row) => (
          <div key={row} className="flex items-center gap-3">
            <Skeleton className="size-11 shrink-0 rounded-full" />
            <div className="w-3/5 space-y-2">
              <Skeleton className="h-4 rounded-full" />
              <Skeleton className="h-3 w-2/3 rounded-full" />
            </div>
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="space-y-3.5 rounded-[18px] bg-card p-4">
        <Skeleton className="h-[18px] w-24 rounded-lg" />
        <div className="grid grid-cols-3 gap-2">
          <Skeleton className="h-20 rounded-2xl" />
          <Skeleton className="h-20 rounded-2xl" />
          <Skeleton className="h-20 rounded-2xl" />
        </div>
      </div>
    </div>
  );
}

// Short hint surfaced after the percentage — "Còn 12 người thiếu
// năm sinh →". Phrasing is intentionally inclusive ("còn") not
// accusatory ("bạn còn thiếu"). Picks the single biggest gap; the
// /todo page handles the rest.
const CATEGORY_CTA: Record<TodoCategory, string> = lazyMessages({
  missing_parents: msg`thiếu cha/mẹ`,
  missing_dates: msg`thiếu năm sinh/mất`,
  dead_end: msg`có thể còn thiếu con`,
  missing_media: msg`thiếu ảnh / âm lịch`,
}) as Record<TodoCategory, string>;

function CompletionTile({
  clanId,
  completion,
  summary,
}: {
  clanId: string;
  completion: ClanCompletion;
  summary: TodoSummaryRow[];
}) {
  const { percent, complete, total } = completion;
  if (percent === null) return null;
  const tone =
    percent >= 90
      ? "bg-emerald-500"
      : percent >= 50
        ? "bg-primary"
        : "bg-amber-500";

  // Largest open gap → headline CTA. Skip soft categories when a
  // hard one exists so we don't say "thiếu ảnh" while parents are
  // still missing.
  const HARD_ORDER: TodoCategory[] = ["missing_parents", "missing_dates"];
  const counts = new Map<TodoCategory, number>(
    summary.map((r) => [r.category, r.count]),
  );
  const top =
    HARD_ORDER.map((c) => ({ category: c, count: counts.get(c) ?? 0 }))
      .filter((r) => r.count > 0)
      .sort((a, b) => b.count - a.count)[0] ??
    [...summary].sort((a, b) => b.count - a.count).find((r) => r.count > 0);

  return (
    <SectionCard
      id="completion"
      icon={<IconCheck />}
      title={t`Gia phả đã đầy đủ ${percent}%`}
      description={t`Xem đã điền đủ thông tin cho bao nhiêu người và còn cần bổ sung gì.`}
      footer={
        <Link to={`/clans/${clanId}/todo`} className={`${CARD_TEXT_ACTION} -mr-2`}>
          {t`Bổ sung ngay`} <IconArrowRight className="h-4 w-4" />
        </Link>
      }
    >
      <Link
        to={`/clans/${clanId}/todo`}
        aria-label={t`Mở trang Việc cần làm để bổ sung thông tin`}
        className="overview-completion block space-y-3"
      >
        <p className="sr-only">{t`Tiến độ hoàn thiện`} · {t`Họ ta đã hoàn thành`}</p>
        <div
          className="h-2 w-full rounded-full bg-muted overflow-hidden"
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className={`h-full ${tone} transition-[width] duration-500`}
            style={{ width: `${percent}%` }}
          />
        </div>
        <p className="text-sm">
          {top ? (
            <>
              <span className="text-muted-foreground">
                <Trans>
                  Còn <span className="tabular-nums">{top.count}</span> người{" "}
                  {CATEGORY_CTA[top.category]}
                </Trans>
              </span>
              <span className="text-primary"> →</span>
            </>
          ) : (
            <span className="text-muted-foreground tabular-nums">
              <Trans>
                {complete.toLocaleString(currentIntlTag())} /{" "}
                {total.toLocaleString(currentIntlTag())} người đã đủ thông tin.
              </Trans>
            </span>
          )}
        </p>
      </Link>
    </SectionCard>
  );
}
