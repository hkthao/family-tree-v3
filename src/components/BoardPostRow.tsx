import { Chip, type ChipTone } from "@/components/Chip";
import { ChipRow } from "@/components/ChipRow";
import {
  IconAward,
  IconBell,
  IconBellOff,
  IconCalendar,
  IconClock,
  IconFlame,
  IconScroll,
  IconSparkles,
} from "@/components/icons";
import { PanelLink } from "@/components/panel/PanelLink";
import { lazyMessages } from "@/lib/i18n/lazy";
import { formatRelative } from "@/lib/clanPostFormat";
import { postDisplayTitle, postExcerpt } from "@/lib/postMarkdown";
import type { ClanPost, ClanPostType } from "@/lib/queries/clan_posts";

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

  return (
    <li className={isHidden ? "opacity-60" : ""}>
      <PanelLink
        to={`/clans/${clanId}/board/${post.id}`}
        panel="board-view"
        panelParams={{ pid: post.id }}
        className="board-post-row block transition-colors hover:bg-soft"
      >
        <span className="board-post-icon" aria-hidden="true"><TypeIcon /></span>
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 break-words font-semibold">
            {post.title || postDisplayTitle(null, post.body)}
          </p>
          {post.title && (
            <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">
              {postExcerpt(post.body, 240)}
            </p>
          )}
          <p className="mt-0.5 text-xs text-muted-foreground/80">
            {formatRelative(post.created_at)}
            {t` · ${isAuthor ? t`bạn` : authorName}`}
          </p>
          <ChipRow align="start">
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
          </ChipRow>
        </div>
        <span className="board-post-chevron" aria-hidden="true">›</span>
      </PanelLink>
    </li>
  );
}
