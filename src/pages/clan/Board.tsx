import { FilterGroup } from "@/components/form/FilterGroup";
import { PageGuide } from "@/components/PageGuide";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";

import { FilterableSelect } from "@/components/FilterableSelect";
import { BoardPostRow, TYPE_LABEL } from "@/components/BoardPostRow";
import { CollapsibleFilters } from "@/components/CollapsibleFilters";
import { DividedList } from "@/components/DividedList";
import { Fab } from "@/components/Fab";
import {
  IconScroll,
  IconSearch,
  IconTag,
} from "@/components/icons";
import { PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { SearchInput } from "@/components/SearchInput";
import { StateCard } from "@/components/StateCard";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/hooks/useAuth";
import { isClanAdmin, useClanContext } from "@/hooks/useClanContext";
import { LIST_PAGE_SIZE_OPTIONS, useSearchBox } from "@/hooks/useClientPaging";
import { useUrlPatch, useUrlState } from "@/hooks/useUrlState";
import {
  listClanPosts,
  listPendingPosts,
  type ClanPostType,
} from "@/lib/queries/clan_posts";
import { queryKeys } from "@/lib/queries/keys";
import { useMemberName } from "@/hooks/useClanMembers";

import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
import "./Board.css";
const DEFAULT_PAGE_SIZE = 20;

const TYPES = Object.keys(TYPE_LABEL) as ClanPostType[];

/**
 * `/clans/:clanId/board` — bảng tin dòng họ, kiểu Danh bạ: tìm kiếm + phễu (loại bài trong ngăn
 * kéo), danh sách chia vạch, phân trang phía máy chủ. Bấm một bài mở ngăn kéo xem (chỉ đọc);
 * bình luận và duyệt bài ở trang bài viết.
 */
export default function Board() {
  const { clanId } = useParams<{ clanId: string }>();
  const { user } = useAuth();
  const { clan } = useClanContext();
  const admin = isClanAdmin(clan);
  const memberName = useMemberName(clan.id);

  const patch = useUrlPatch();
  const { q, text, setText } = useSearchBox();
  const [typeRaw] = useUrlState("loai", "");
  const type = (TYPES as string[]).includes(typeRaw)
    ? (typeRaw as ClanPostType)
    : "";
  const [pageRaw] = useUrlState("trang", "");
  const page = Math.max(1, Number(pageRaw) || 1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);

  const postsQ = useQuery({
    queryKey: [...queryKeys.clanPosts(clanId!), admin, page, pageSize, type, q],
    queryFn: () =>
      listClanPosts(clanId!, {
        page,
        pageSize,
        type: type || null,
        search: q,
        includeHidden: admin,
      }),
    enabled: !!clanId,
    staleTime: 30_000,
  });

  // Admin: đếm số pending → hiển badge link sang queue.
  const pendingQ = useQuery({
    queryKey: queryKeys.clanPostsPending(clanId!),
    queryFn: () => listPendingPosts(clanId!),
    enabled: !!clanId && admin,
    staleTime: 30_000,
  });

  const isMember = clan.myRole !== null || clan.isPlatformAdmin;
  const total = postsQ.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const rows = postsQ.data?.rows ?? [];
  const filtering = !!q || !!type;

  function goToPage(next: number) {
    if (next < 1 || next > totalPages) return;
    patch({ trang: next === 1 ? null : String(next) });
  }

  return (
    <div className="board-page space-y-3">
      <PageHeader
        helpLink={<PageGuide page="board" options={{ isMember: isMember && !!user, canModerate: admin && !!pendingQ.data?.length }} />}
        icon={<IconScroll className="h-7 w-7" />}
        title={t`Bảng tin`}
        description={t`Tin tức và thông báo của dòng họ.`}
        actionsBelow
        actions={
          <>
            {admin && (pendingQ.data?.length ?? 0) > 0 && (
              <Link
                to={`/clans/${clanId}/board/moderation`}
                className="h-10 inline-flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 text-sm text-amber-700 dark:text-amber-300 hover:bg-amber-500/20"
              >
                {t`⏳ ${pendingQ.data!.length} chờ duyệt`}
              </Link>
            )}
            {isMember && user && (
              <Fab
                to={`/clans/${clanId}/board/new`}
                panel={{ id: "board-new" }}
                label={t`Đăng bài mới`}
              />
            )}
          </>
        }
      />

      {!isMember && (
        <Alert>
          <AlertDescription>
            <Trans>
              <Trans>
                <Trans>
                  Bạn đang xem dưới dạng khách. Tham gia dòng họ để đăng bài và
                  bình luận.
                </Trans>
              </Trans>
            </Trans>
          </AlertDescription>
        </Alert>
      )}

      {/* Loại bài nằm trong ngăn kéo của phễu — như Danh bạ. */}
      <CollapsibleFilters
        activeCount={type ? 1 : 0}
        onReset={() => patch({ loai: null, trang: null })}
        title={t`Lọc bài viết`}
        search={(toggle) => (
          <SearchInput
            label={t`Tìm bài viết`}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t`Tìm theo tiêu đề / nội dung…`}
            rightSlot={toggle}
          />
        )}
      >
          <FilterGroup>
        
          <FilterableSelect
            value={type}
            onChange={(v) => patch({ loai: v || null, trang: null })}
            aria-label={t`Lọc theo loại bài`}
            icon={<IconTag />}
            options={TYPES.map((x) => ({ value: x, label: TYPE_LABEL[x] }))}
            emptyLabel={t`Mọi loại`}
            filterLabel={t`Lọc theo loại bài`}
            className="h-11 text-base"
          />
        
      
          </FilterGroup>
        </CollapsibleFilters>

      {postsQ.isLoading && (
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-muted-foreground">{t`Đang tải…`}</p>
        </div>
      )}
      {postsQ.error && (
        <Alert variant="destructive">
          <AlertDescription>{(postsQ.error as Error).message}</AlertDescription>
        </Alert>
      )}

      {total === 0 && !postsQ.isLoading && !postsQ.error && (
        <StateCard
          icon={
            filtering ? (
              <IconSearch className="h-10 w-10" />
            ) : (
              <IconScroll className="h-10 w-10" />
            )
          }
          title={filtering ? t`Không có bài nào khớp` : t`Chưa có bài viết nào`}
          description={
            filtering
              ? t`Thử bỏ bớt bộ lọc hoặc từ khoá.`
              : isMember
                ? t`Hãy là người đầu tiên đăng tin cho cả họ — bấm nút '+'.`
                : t`Chưa có bài viết nào trong bảng tin.`
          }
        />
      )}

      {rows.length > 0 && (
        <DividedList as="ul" inset="icon" className="board-post-list">
          {rows.map((post) => (
            <BoardPostRow
              key={post.id}
              post={post}
              clanId={clan.id}
              authorName={memberName(post.author_id)}
              isAuthor={post.author_id === user?.id}
            />
          ))}
        </DividedList>
      )}

      <Pagination
        page={page}
        totalPages={totalPages}
        total={total}
        pageSize={pageSize}
        unit={t`bài`}
        isFetching={postsQ.isFetching}
        onPageChange={goToPage}
        pageSizeOptions={LIST_PAGE_SIZE_OPTIONS}
        onPageSizeChange={(n) => {
          setPageSize(n);
          goToPage(1);
        }}
      />
    </div>
  );
}
