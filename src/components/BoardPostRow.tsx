import { Chip, type ChipTone } from "@/components/Chip";
import { ListItemRow } from "@/components/ListItemRow";
import { useToast } from "@/components/Toast";
import type { RowAction } from "@/components/ui/row-menu";
import {
  IconAward,
  IconBell,
  IconBellOff,
  IconCalendar,
  IconCheck,
  IconClock,
  IconFlame,
  IconLock,
  IconPencil,
  IconPin,
  IconScroll,
  IconSparkles,
  IconUnlock,
  IconX,
} from "@/components/icons";
import { usePanel } from "@/components/panel/usePanel";
import { isClanAdmin, useClanContext } from "@/hooks/useClanContext";
import { queryKeys } from "@/lib/queries/keys";
import { lazyMessages } from "@/lib/i18n/lazy";
import { formatRelative } from "@/lib/clanPostFormat";
import { postDisplayTitle, postExcerpt } from "@/lib/postMarkdown";
import {
  moderateClanPost,
  type ClanPost,
  type ClanPostModerateAction,
  type ClanPostType,
} from "@/lib/queries/clan_posts";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { msg, t } from "@lingui/core/macro";

export const TYPE_LABEL: Record<ClanPostType, string> = lazyMessages({
  news: msg`Tin`,
  event: msg`Sự kiện`,
  birth: msg`Sinh`,
  death: msg`Cáo phó`,
  notice: msg`Thông báo`,
}) as Record<ClanPostType, string>;

const TYPE_STYLE: Record<
  ClanPostType,
  { tone: ChipTone; icon: React.ComponentType<{ className?: string }> }
> = {
  news: { tone: "info", icon: IconScroll },
  event: { tone: "primary", icon: IconCalendar },
  birth: { tone: "success", icon: IconSparkles },
  death: { tone: "warning", icon: IconFlame },
  notice: { tone: "teal", icon: IconBell },
};

export function BoardPostRow({
  post,
  clanId,
  authorName,
  isAuthor,
}: {
  post: ClanPost;
  clanId: string;
  authorName: string;
  isAuthor: boolean;
}) {
  const style = TYPE_STYLE[post.type];
  const TypeIcon = style.icon;
  const isPending = post.status === "pending";
  const isHidden = post.status === "hidden";

  // Menu ⋮: đúng các thao tác và quyền như thanh nút trong trang bài viết.
  const { clan } = useClanContext();
  const isAdmin = isClanAdmin(clan);
  const { open } = usePanel();
  const qc = useQueryClient();
  const toast = useToast();
  const moderateM = useMutation({
    mutationFn: (action: ClanPostModerateAction) => moderateClanPost(post.id, action),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.clanPost(post.id) });
      qc.invalidateQueries({ queryKey: queryKeys.clanPosts(clanId) });
      qc.invalidateQueries({ queryKey: queryKeys.clanPostsPending(clanId) });
      toast.success(t`Đã cập nhật`);
    },
    onError: (e) =>
      toast.error(t`Không cập nhật được`, { description: (e as Error).message }),
  });
  const run = (action: ClanPostModerateAction, label: string, icon: React.ReactNode): RowAction => ({
    label,
    icon,
    disabled: moderateM.isPending,
    onSelect: () => moderateM.mutate(action),
  });
  const actions: RowAction[] = [];
  if (isAuthor || isAdmin)
    actions.push({ label: t`Sửa`, icon: <IconPencil />, onSelect: () => open("board-edit", { pid: post.id }) });
  if (isAdmin && isPending) actions.push(run("publish", t`Duyệt đăng`, <IconCheck />), run("reject", t`Từ chối`, <IconX />));
  if (isAdmin && post.status === "published")
    actions.push(
      run(post.pinned ? "unpin" : "pin", post.pinned ? t`Bỏ ghim` : t`Ghim`, <IconPin />),
      run("hide", t`Ẩn bài`, <IconLock />),
    );
  if (isAdmin && isHidden) actions.push(run("unhide", t`Hiện lại`, <IconUnlock />));
  const title = post.title || postDisplayTitle(null, post.body);

  return (
    <ListItemRow
      multiline
      className={isHidden ? "opacity-60" : undefined}
      to={`/clans/${clanId}/board/${post.id}`}
      panel="board-view"
      panelParams={{ pid: post.id }}
      chevron
      actions={actions}
      label={t`Thao tác với ${title}`}
      tapClassName="board-post-row"
    >
      <span className="board-post-icon" aria-hidden="true"><TypeIcon /></span>
      <div className="min-w-0 flex-1">
        <p className="line-clamp-1 break-words font-semibold">{title}</p>
        {post.title && (
          <p className="line-clamp-1 text-sm text-muted-foreground">{postExcerpt(post.body, 240)}</p>
        )}
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground/80">
          <span>
            {formatRelative(post.created_at)}
            {t` · ${isAuthor ? t`bạn` : authorName}`}
          </span>
          {post.pinned && (
            <Chip tone="primary" icon={<IconAward />}>
              {t`Đã ghim`}
            </Chip>
          )}
          {isPending && (
            <Chip tone="warning" icon={<IconClock />}>
              {t`Chờ duyệt`}
            </Chip>
          )}
          {isHidden && (
            <Chip tone="neutral" icon={<IconBellOff />}>
              {t`Đã ẩn`}
            </Chip>
          )}
          <Chip tone={style.tone} icon={<TypeIcon />}>
            {TYPE_LABEL[post.type]}
          </Chip>
        </div>
      </div>
    </ListItemRow>
  );
}
