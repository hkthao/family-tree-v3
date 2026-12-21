import { EmptyTreeActions } from "@/components/EmptyTreeActions";
import { GenealogyStatsTiles, StatRow } from "@/components/GenealogyStatsTiles";
import { currentIntlTag } from "@/lib/i18n";
import { useQuery } from "@tanstack/react-query";
import { ContributeLinkPanel } from "@/components/community/ContributeLinkPanel";
import { ShareTreeButton } from "@/components/ShareTreeButton";
import type { ClanDetail } from "@/lib/queries/clan-detail";
import { HomeCustomizeDrawer } from "@/components/HomeCustomizeDrawer";
import { NextStepCard } from "@/components/NextStepCard";
import { OverviewSearch } from "@/components/OverviewSearch";
import {
  QuickActionsCard,
  useQuickEntries,
} from "@/components/QuickActionsCard";
import { useHomePrefs } from "@/hooks/useHomePrefs";
import { PodcastTodayCard } from "@/components/PodcastTodayCard";
import { upcomingFestivals } from "@/lib/festivals";
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import {
  IconArrowRight,
  IconShare2,
  IconSend,
  IconUserPlus,
  IconPlus,
  IconCheck,
  IconSettings,
  IconHome,
  IconLink,
  IconPencil,
  IconSliders,
  IconTree,
  IconCalendar,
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
import { PageHeader } from "@/components/PageHeader";
import { MapOverviewCard } from "@/components/MapOverviewCard";
import { TimelineOverviewCard } from "@/components/TimelineOverviewCard";
import { RecentActivityPanel } from "@/components/RecentActivityPanel";
import { SubscriptionSettings } from "@/components/SubscriptionSettings";
import { TodayHubCard } from "@/components/TodayHubCard";
import { DayCard } from "@/components/calendar/DayCard";
import { QuizHomeCard } from "@/components/quiz/QuizHomeCard";
import { TrackedCard } from "@/components/home/TrackedCard";
import { HOME_SIDE_QUERY, useMediaQuery } from "@/hooks/useMediaQuery";
import { useWhatsNew, WhatsNewCard } from "@/components/home/WhatsNewCard";
import { RefreshButton } from "@/components/RefreshButton";
import { Button } from "@/components/ui/button";
import { VideoEmptyState } from "@/components/VideoEmptyState";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { isFeatureEnabled, type ClanFeatureKey } from "@/lib/clanFeatures";
import {
  canEditClan,
  effectiveRole,
  isClanAdmin,
  useClanContext,
} from "@/hooks/useClanContext";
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

export default function Dashboard() {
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
  const quick = useQuickEntries(clan, canEdit, isMember);
  const [searchParams, setSearchParams] = useSearchParams();
  const showWelcome = searchParams.get("welcome") === "1" && isMember;
  function dismissWelcome() {
    const n = new URLSearchParams(searchParams);
    n.delete("welcome");
    setSearchParams(n, { replace: true });
  }

  const { data: stats, isLoading } = useQuery({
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
    if (!userId || !isMember) return;
    // Server bỏ qua admin dòng họ / admin hệ thống; client chỉ gọi 1 lần / ngày.
    recordMemberVisit(clan.id).catch(() => {
      /* đếm lượt không quan trọng bằng trang */
    });
  }, [clan.id, userId, isMember]);
  // Non-members of a public clan need the masked view; raw `persons`
  // RLS would return zero rows for them. Same pattern as /tree.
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
    if (!tree || !events || !anniversaries) return [];
    const today = new Date();
    const a = computeUpcomingEvents({
      today,
      daysAhead: 30,
      persons: tree.persons,
      events,
    });
    const b = computeUpcomingAnniversaries({
      today,
      daysAhead: 30,
      anniversaries,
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

  // Cột phụ chỉ có trên màn rộng; tạm ẩn khi ngăn kéo đang mở.
  const wide = useMediaQuery(HOME_SIDE_QUERY);
  const [sideClosed, setSideClosed] = useState(() => localStorage.getItem(SIDE_KEY) === "1");
  const news = useWhatsNew(userId, wide);
  const hasQuiz = tree && tree.persons.length > 0 && isMember && show("quiz");
  const hasToday = !!tree && tree.persons.length > 0 && show("today");
  const sideAvailable = wide && !searchParams.has("panel") && !!(hasQuiz || hasToday || news);
  const hasSide = sideAvailable && !sideClosed;
  const [dayOffset, setDayOffset] = useState(0);
  const now = new Date();
  const todayIso = toIso({ y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() });
  const selectedDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset);
  const selectedIso = toIso({
    y: selectedDay.getFullYear(),
    m: selectedDay.getMonth() + 1,
    d: selectedDay.getDate(),
  });
  const sideDayEvents = useMemo(() => {
    if (!hasSide || !hasToday || !tree || !events || !anniversaries) return undefined;
    return computeClanUpcoming({
      today: new Date(`${selectedIso}T12:00:00`),
      daysAhead: 0,
      persons: tree.persons,
      events,
      anniversaries,
      generationOffset: clan.generation_offset,
    }).filter((event) => event.date === selectedIso);
  }, [hasSide, hasToday, selectedIso, tree, events, anniversaries, clan.generation_offset]);
  const nextStepCard = tree && tree.persons.length > 0 && isMember && show("nextstep") && (
    <TrackedCard card="nextstep"><NextStepCard clanId={clan.id} input={nextStepInput} wrap={hasSide} /></TrackedCard>
  );
  const quizCard = hasQuiz && (
    <TrackedCard card="quiz">
      <QuizHomeCard clanId={clan.id} clanName={clan.name} userId={userId} disabled={clan.disabled_features} inSide={hasSide} />
    </TrackedCard>
  );
  function toggleSide() {
    const next = !sideClosed;
    setSideClosed(next);
    localStorage.setItem(SIDE_KEY, next ? "1" : "0");
    track("home_side_toggle", { open: !next });
  }

  const sideItems = [
    news && t`Có gì mới`,
    hasQuiz && t`Đố vui`,
    hasToday && t`Lịch âm, ngày tốt`,
  ].filter(Boolean).join(" · ");

  return (
    <div className="space-y-3">
      <PageHeader
        icon={<IconHome className="h-7 w-7" />}
        title={t`Tổng quan`}
        description={t`Trang chủ của ${clan.name}.`}
        actionsBelow="mobile"
        // Tuỳ chỉnh / sửa / cài đặt / liên kết / làm mới nay là ô CÓ CHỮ trong thẻ Thao tác nhanh (dễ dùng với người lớn
        // tuổi, người mới). Chỉ khi người dùng ẩn thẻ đó mới giữ hàng nút icon ở đây làm lối vào dự phòng.
        actions={
          show("quick") ? undefined : (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setCustomizeOpen(true)}
                aria-label={t`Tuỳ chỉnh trang chủ`}
                title={t`Tuỳ chỉnh trang chủ`}
                data-testid="dashboard-customize"
                className="inline-flex h-10 w-10 items-center justify-center rounded-md border bg-card text-muted-foreground hover:border-primary hover:text-primary"
              >
                <IconSliders className="h-4 w-4" />
              </button>
              {/* Lối tắt tới Cài đặt dòng họ — chỉ quản trị mới thấy (trang đó chỉ
                quản trị vào được), khỏi phải mở menu trái. */}
              {isClanAdmin(clan) &&
                isFeatureEnabled(clan.disabled_features, "inlaws") && (
                  <Link
                    to={`/clans/${clan.id}/inlaws`}
                    aria-label={t`Liên kết dòng họ`}
                    title={t`Liên kết dòng họ`}
                    data-testid="dashboard-inlaws-link"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-md border bg-card text-muted-foreground hover:border-primary hover:text-primary"
                  >
                    <IconLink className="h-4 w-4" />
                  </Link>
                )}
              {canEditClan(clan) && (
                <Link
                  to={`/clans/${clan.id}/so-gia-pha`}
                  aria-label={t`Chỉnh sửa thông tin dòng họ`}
                  title={t`Chỉnh sửa thông tin dòng họ`}
                  data-testid="dashboard-edit-clan-link"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-md border bg-card text-muted-foreground hover:border-primary hover:text-primary"
                >
                  <IconPencil className="h-4 w-4" />
                </Link>
              )}
              {isClanAdmin(clan) && (
                <Link
                  to={`/clans/${clan.id}/settings`}
                  aria-label={t`Cài đặt dòng họ`}
                  title={t`Cài đặt dòng họ`}
                  data-testid="dashboard-settings-link"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-md border bg-card text-muted-foreground hover:border-primary hover:text-primary"
                >
                  <IconSettings className="h-4 w-4" />
                </Link>
              )}
            </div>
          )
        }
      />

      {clan.description && <ClanDescription text={clan.description} />}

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
                className="h-8 w-8 border-0 bg-transparent text-muted-foreground shadow-none hover:bg-muted"
              />
            }
          />
        )}

      {/* Lối tắt chia sẻ và các dòng họ liên kết chung một dòng (màn hẹp tự xuống dòng). */}
      <div className="flex flex-wrap items-stretch gap-2">
        <div className="min-w-[18rem] flex-1 empty:hidden [&>*]:h-full [&>*>*]:h-full">
          <TrackedCard card="shortcuts">
          <DashboardShortcuts
            key={clan.id}
            clan={clan}
            sharePinned={
              showQuick && quick.shown.some((entry) => entry.special === "share")
            }
          />
          </TrackedCard>
        </div>
        {(inlaws.length > 0 || linked.length > 0) && (
          <section className="flex max-w-full flex-wrap items-center gap-2 rounded-xl border bg-card px-3 py-2 shadow-sm">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold">
              <IconLink className="h-4 w-4 text-primary" />
              {t`Liên kết với ${inlaws.length + linked.length} dòng họ`}
            </h2>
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
          </section>
        )}
      </div>

      {showWelcome && (
        <section
          aria-label={t`Chào mừng`}
          className="rounded-lg border border-primary/30 bg-primary/5 p-4 space-y-3"
        >
          <div>
            <p className="font-semibold">
              <Trans>Chào mừng bạn đến với dòng họ {clan.name}! 🎉</Trans>
            </p>
            <p className="text-sm text-muted-foreground">
              <Trans>
                <Trans>
                  <Trans>
                    Hai bước để cùng vun đắp gia phả: cho biết bạn là ai trong
                    cây, rồi bổ sung người thân của mình.
                  </Trans>
                </Trans>
              </Trans>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm">
              <Link
                to={`/clans/${clan.id}/tree?view=lineage`}
                onClick={() => {
                  track("onboarding_lineage_click");
                  dismissWelcome();
                }}
              >
                <IconTree className="h-4 w-4 mr-1.5" />
                {t`Tôi là ai trong cây?`}
              </Link>
            </Button>
            <Button variant="outline" size="sm" onClick={dismissWelcome}>
              {t`Để sau`}
            </Button>
          </div>
        </section>
      )}

      {/* Có cột phụ thì gợi ý "bước tiếp theo" nằm bên đó. */}
      {!hasSide && nextStepCard}

      {/* Thẻ "Hôm nay" — GỘP trang Hôm nay cũ, đặt ngay dưới phần tiêu đề, mô tả và gợi ý: lịch
          âm/ngày tốt xấu, giỗ & sinh nhật & lễ tết hôm nay / 7 ngày / 30 ngày. Đổi mỗi ngày → lý do mở app hằng ngày. */}
      {/* Mỗi hàng một chủ đề. Hàng 1: sự kiện và việc nhắc. */}
      <div className="home-row">
        {tree && tree.persons.length > 0 && show("today") && (
          <TrackedCard card="today">
            <TodayHubCard clanId={clan.id} events={cardEvents} part="events" />
          </TrackedCard>
        )}
        {userId && isMember && tree && tree.persons.length > 0 && show("follow") && (
          <TrackedCard card="follow">
            <SubscriptionSettings key={`${clan.id}:${userId}`} clanId={clan.id} variant="home" />
          </TrackedCard>
        )}
      </div>
      {/* Đố vui và lịch ngày (khi không có cột phụ). */}
      <div className="home-row">
        {!wide && quizCard}
        {/* Lịch ngày là phần phụ: đứng sau danh sách giỗ; có cột phụ thì nằm bên đó. */}
        {hasToday && !hasSide && (
          <TrackedCard card="almanac"><TodayHubCard clanId={clan.id} events={cardEvents} part="almanac" /></TrackedCard>
        )}
      </div>

      {isLoading && <p className="text-muted-foreground">{t`Đang tải…`}</p>}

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
            actions={<EmptyTreeActions clanId={clan.id} />}
          />
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>{t`Chưa có ai trong dòng họ`}</CardTitle>
              <CardDescription>
                {t`Quản trị/biên tập viên sẽ thêm thành viên trước.`}
              </CardDescription>
            </CardHeader>
          </Card>
        )
      ) : tree && tree.persons.length > 0 ? (
        <>
          {/* Hai thẻ cùng nhóm thống kê đứng chung một hàng. */}
          <div className="home-row">
            {/* Số liệu dòng họ — chỉ số chính + biểu đồ cơ cấu; kho tư liệu: hàng nút nhỏ bấm được. */}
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

            {/* Bản đồ dòng họ: nơi ở của con cháu, mộ phần, di sản theo tỉnh — ngay dưới số liệu. */}
            {isMember && show("map") && <TrackedCard card="map"><MapOverviewCard clanId={clan.id} /></TrackedCard>}
          </div>

          {/* Dòng thời gian: số mốc, khoảng năm và vài mốc đầu; bấm vào poster đầy đủ. */}
          {isMember && show("timeline") && (
            <TrackedCard card="timeline"><TimelineOverviewCard clanId={clan.id} /></TrackedCard>
          )}

          {/* Góp và bổ sung thông tin. */}
          <div className="home-row">
            {/* "Đóng góp mới" — ký ức / đóng góp cộng đồng, dưới gợi ý + Hôm nay (giữ đầu trang như cũ) (docs/plan-dong-gop-cong-dong.md). */}
            {tree && tree.persons.length > 0 && communityOn && show("community") && (
              <TrackedCard card="community"><CommunityCard clanId={clan.id} canModerate={canEdit} /></TrackedCard>
            )}
            {/* Tiến độ hoàn thiện — nhắc bổ sung thông tin. */}
            {completion && completion.total > 0 && show("completion") && (
              <TrackedCard card="completion">
                <CompletionTile
                  clanId={clan.id}
                  completion={completion}
                  summary={todoSummary ?? []}
                />
              </TrackedCard>
            )}
          </div>

          {/* Thao tác nhanh — tối đa 12 ô, người dùng tự ghim / tự học theo lượt bấm (xem QuickActionsCard). */}
          {showQuick && (
            <TrackedCard card="quick">
              <QuickActionsCard
                clan={clan}
                canEdit={canEdit}
                isMember={isMember}
                onCustomize={() => setCustomizeOpen(true)}
              />
            </TrackedCard>
          )}

          {/* Của bạn và gia đình. */}
          <div className="home-row">
            {/* Hồ sơ của tôi: nhận vị trí trên cây + tự cập nhật (quản trị duyệt). */}
            {isMember && userId && show("profile") && (
              <TrackedCard card="profile">
                <MyProfileCard
                  clanId={clan.id}
                  userId={userId}
                  persons={tree?.persons}
                />
              </TrackedCard>
            )}
            {/* Ảnh gia đình: bức ảnh ghép mới nhất của họ. */}
            {isMember &&
              userId &&
              show("photos") &&
              isFeatureEnabled(clan.disabled_features, "mosaic") && (
                <TrackedCard card="photos"><FamilyPhotoCard clanId={clan.id} userId={userId} /></TrackedCard>
              )}
          </div>

          {/* Nghe và theo dõi. */}
          <div className="home-row">
            {/* Hai khối xem thêm ở cuối trang: máy tính đứng cạnh nhau; chỉ còn một thì trải hết hàng. */}
            {show("podcast") && <TrackedCard card="podcast"><PodcastTodayCard /></TrackedCard>}

            {effectiveRole(clan) !== null && show("activity") && (
              <TrackedCard card="activity"><RecentActivityPanel clanId={clan.id} /></TrackedCard>
            )}
          </div>
        </>
      ) : null}

      <HomeCustomizeDrawer
        open={customizeOpen}
        onClose={() => setCustomizeOpen(false)}
        catalog={quick.catalog}
        shown={quick.shown}
        pinned={quick.pinned}
      />
      {sideAvailable && sideClosed && (
        <button
          type="button"
          onClick={toggleSide}
          data-home-side="closed"
          aria-label={t`Mở cột phụ: ${sideItems}`}
          title={t`Mở cột phụ`}
          className="!mt-0 fixed inset-y-0 right-[var(--ai-dock-w,0px)] z-20 flex w-[var(--home-side-w)] flex-col items-center border-l bg-background text-muted-foreground hover:bg-muted/50 hover:text-primary"
        >
          <span className="flex h-[65px] w-full shrink-0 items-center justify-center border-b text-xl leading-none" aria-hidden="true">□</span>
          {news && <span className="mt-3 h-2.5 w-2.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />}
          <span className="mt-3 min-h-0 overflow-hidden whitespace-nowrap text-base [writing-mode:vertical-rl]">
            <span className="font-semibold text-foreground">{t`Dành cho bạn`}</span>
            {" — "}
            {sideItems}
          </span>
        </button>
      )}
      {hasSide && (
        <aside data-home-side="open" className="!mt-0 fixed inset-y-0 right-[var(--ai-dock-w,0px)] z-20 flex w-[var(--home-side-w)] flex-col border-l bg-background" aria-label={t`Dành cho bạn`}>
          <header className="flex h-[65px] shrink-0 items-center justify-between border-b px-4">
            <h2 className="font-semibold">{t`Dành cho bạn`}</h2>
            <button type="button" onClick={toggleSide} aria-label={t`Thu gọn cột phụ`} className="inline-flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground hover:bg-muted">
              <span aria-hidden="true">–</span>
            </button>
          </header>
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {nextStepCard}
            {news && (
              <TrackedCard card="news"><WhatsNewCard item={news} /></TrackedCard>
            )}
            {quizCard}
            {hasToday && (
              <TrackedCard card="almanac">
                {/* Cùng khung thẻ (tiêu đề + nút thu gọn) với các thẻ khác ở cột phụ. */}
                <SectionCard
                  id="home-almanac"
                  icon={<IconCalendar />}
                  title={t`Lịch ngày`}
                  description={t`Xem ngày âm, ngày dương và các dịp trong ngày.`}
                  toggleStyle="window"
                  bodyClassName=""
                >
                  <DayCard
                    iso={selectedIso}
                    todayIso={todayIso}
                    onPrev={() => setDayOffset((offset) => offset - 1)}
                    onNext={() => setDayOffset((offset) => offset + 1)}
                    onToday={() => setDayOffset(0)}
                    dayEvents={sideDayEvents}
                    detailHref={`/clans/${clan.id}/xem-ngay?date=${selectedIso}`}
                  />
                </SectionCard>
              </TrackedCard>
            )}
          </div>
        </aside>
      )}
    </div>
  );
}

const SHORTCUT_TILE =
  "flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 whitespace-nowrap rounded-xl border bg-card px-1 py-2 text-center text-[13px] font-medium leading-tight sm:px-2 sm:text-sm shadow-sm transition-colors hover:bg-muted/40";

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
  sharePinned,
}: {
  clan: ClanDetail;
  sharePinned: boolean;
}) {
  const [contributeOpen, setContributeOpen] = useState(false);
  const canManage = isClanAdmin(clan);
  const canInviteContribution =
    effectiveRole(clan) !== null && clan.kind !== "historical";

  if (!canManage && !canInviteContribution) return null;

  return (
    <div className="grid auto-cols-fr grid-flow-col gap-2">
      {canManage && !sharePinned && (
        <ShareTreeButton
          clanId={clan.id}
          clanName={clan.name}
          trigger={(open) => (
            <button type="button" className={SHORTCUT_TILE} onClick={open}>
              <IconShare2 className="h-5 w-5 text-primary" />
              {t`Gửi link xem`}
            </button>
          )}
        />
      )}
      {canInviteContribution && (
        <>
          <button
            type="button"
            className={SHORTCUT_TILE}
            onClick={() => setContributeOpen(true)}
          >
            <IconSend className="h-5 w-5 text-primary" />
            {t`Mời góp ảnh`}
          </button>
          <ContributeLinkPanel
            open={contributeOpen}
            onClose={() => setContributeOpen(false)}
            clanId={clan.id}
            clanName={clan.name}
          />
        </>
      )}
      {canManage && (
        <Link className={SHORTCUT_TILE} to={`/clans/${clan.id}/members?moi=1`}>
          <IconUserPlus className="h-5 w-5 text-primary" />
          {t`Mời thành viên`}
        </Link>
      )}
    </div>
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
              "flex flex-col items-center rounded-md border bg-muted/20 px-2 py-2.5 text-center transition-colors hover:border-primary hover:bg-muted/40",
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
  return (
    <div>
      <p
        className={`text-muted-foreground whitespace-pre-line ${
          expanded ? "" : "line-clamp-3 sm:line-clamp-none"
        }`}
      >
        {text}
      </p>
      <button
        type="button"
        onClick={() => setExpanded((x) => !x)}
        className="mt-1 text-sm text-primary hover:underline sm:hidden"
      >
        {expanded ? t`Thu gọn` : t`Xem thêm`}
      </button>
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
      title={t`Tiến độ hoàn thiện`}
      description={t`Xem đã điền đủ thông tin cho bao nhiêu người và còn cần bổ sung gì.`}
    >
      <Link
        to={`/clans/${clanId}/todo`}
        aria-label={t`Mở trang Việc cần làm để bổ sung thông tin`}
        className="block space-y-3 rounded-md hover:bg-muted/30 transition-colors"
      >
        <div className="flex items-baseline justify-between gap-3 flex-wrap">
          <h3 className="font-medium">{t`Họ ta đã hoàn thành`}</h3>
          <span className="text-2xl sm:text-3xl font-semibold tabular-nums">
            {percent}%
          </span>
        </div>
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
