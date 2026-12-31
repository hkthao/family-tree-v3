import { useQuery } from "@tanstack/react-query";
import { Link, Navigate, useParams } from "react-router-dom";

import { BoardPostRow } from "@/components/BoardPostRow";
import { Breadcrumb } from "@/components/Breadcrumb";
import { DividedList } from "@/components/DividedList";
import { IconArrowLeft, IconCheck } from "@/components/icons";
import { PageHeader } from "@/components/PageHeader";
import { StateCard } from "@/components/StateCard";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useMemberName } from "@/hooks/useClanMembers";
import { isClanAdmin, useClanContext } from "@/hooks/useClanContext";
import { listPendingPosts } from "@/lib/queries/clan_posts";
import { queryKeys } from "@/lib/queries/keys";
import "./Board.css";

import { t } from "@lingui/core/macro";

/**
 * `/clans/:clanId/board/moderation` — hàng chờ duyệt cho admin clan.
 * Non-admin redirect về `/board`.
 */
export default function BoardModeration() {
  const { clanId } = useParams<{ clanId: string }>();
  const { clan } = useClanContext();
  const { user } = useAuth();
  const memberName = useMemberName(clan.id);

  if (!isClanAdmin(clan)) {
    return <Navigate to={`/clans/${clanId}/board`} replace />;
  }

  const { data, isLoading, error } = useQuery({
    queryKey: queryKeys.clanPostsPending(clanId!),
    queryFn: () => listPendingPosts(clanId!),
    enabled: !!clanId,
    staleTime: 15_000,
  });

  return (
    <div className="board-page space-y-3">
      <Breadcrumb
        items={[
          { label: clan.name, to: `/clans/${clanId}` },
          { label: t`Bảng tin`, to: `/clans/${clanId}/board` },
          { label: t`Duyệt bài` },
        ]}
      />
      <PageHeader
        icon={<IconCheck className="h-7 w-7" />}
        title={t`Duyệt bài`}
        description={t`Bấm một bài để đọc, rồi duyệt đăng hoặc từ chối. Bài bị từ chối vẫn được lưu và có thể hiện lại.`}
      />
      {isLoading && <p className="text-muted-foreground">{t`Đang tải…`}</p>}
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{(error as Error).message}</AlertDescription>
        </Alert>
      )}
      {data?.length === 0 && !isLoading && !error && (
        <StateCard
          icon={<IconCheck />}
          title={t`Không có bài nào đang chờ`}
          description={t`Tất cả đã được xử lý.`}
          actions={
            <Button asChild variant="outline">
              <Link to={`/clans/${clanId}/board`}><IconArrowLeft />{t`Quay về bảng tin`}</Link>
            </Button>
          }
        />
      )}
      {!!data?.length && (
        <DividedList as="ul" inset="icon" className="board-post-list">
          {data.map((post) => (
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
    </div>
  );
}
