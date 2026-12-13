import { contributorDisplayName } from "./displayText";
import { currentIntlTag } from "@/lib/i18n";
import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { EmptyState } from "@/components/EmptyState";
import { Chip } from "@/components/Chip";
import { IconClock, IconInfo } from "@/components/icons";
import { Button } from "@/components/ui/button";

import { getNotifications, markNotificationsRead } from "./api";
import { COMMUNITY_QUERY } from "./queryOptions";
import type { CommunityNotification } from "./types";

function text(n: CommunityNotification): string {
  const who = n.label ? contributorDisplayName(n.label) : t`Ai đó`;
  const name = n.person_name ?? t`một người`;
  switch (n.kind) {
    case "comment":
      return t`${who} đã bình luận về ${name}`;
    case "reply":
      return t`${who} đã trả lời bình luận của bạn về ${name}`;
    case "thanks":
      return t`${who} cảm ơn đóng góp của bạn cho ${name}`;
    case "comment_hidden":
      return t`Bình luận của bạn về ${name} đã bị ẩn`;
    case "link_proposal":
      return t`${who} đề xuất nối ${name} với người trong cây của bạn`;
    case "link_resolved":
      return t`Đề xuất nối ${name} của bạn đã được xử lý`;
    case "merged":
      return t`Hồ sơ trùng của bạn đã được gộp vào ${name}`;
  }
}

/** Thông báo trong app: bình luận / trả lời / lời cảm ơn / bình luận bị ẩn. Mở danh sách này thì chưa đánh dấu đã đọc, bấm nút mới đánh dấu. */
export function NotificationsList({
  onOpenPerson,
}: {
  onOpenPerson: (personId: string) => void;
}) {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["community", "notifications"],
    queryFn: getNotifications,
    ...COMMUNITY_QUERY,
  });
  const unread = (data ?? []).filter((n) => !n.read).length;

  if (isLoading)
    return (
      <div className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">
        <Trans>Đang tải…</Trans>
      </div>
    );
  if (!data || data.length === 0)
    return (
      <EmptyState
        icon={<IconInfo className="h-9 w-9" />}
        title={t`Chưa có thông báo nào`}
        description={t`Bạn sẽ thấy ở đây khi có người bình luận, trả lời hoặc cảm ơn đóng góp của bạn.`}
      />
    );

  return (
    <div className="space-y-3">
      {unread > 0 && (
        <div className="flex justify-end">
          <Button
            size="sm"
            variant="outline"
            onClick={async () => {
              await markNotificationsRead();
              qc.invalidateQueries({ queryKey: ["community"] });
            }}
          >
            {t`Đánh dấu đã đọc (${unread})`}
          </Button>
        </div>
      )}
      <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-sm">
        {data.map((n) => (
          <li key={n.id}>
            <button
              type="button"
              disabled={!n.person_id}
              onClick={() => n.person_id && onOpenPerson(n.person_id)}
              className={`flex w-full items-stretch gap-3 p-3 text-left transition-colors hover:bg-muted/40 ${
                n.read ? "" : "bg-primary/5"
              }`}
            >
              <span className="min-w-0 flex-1">
                <span className="block text-sm">{text(n)}</span>
                <span className="mt-1.5 flex justify-end">
                  <Chip tone="neutral" icon={<IconClock className="h-3 w-3" />}>
                    {new Date(n.at).toLocaleString(currentIntlTag(), {
                      day: "2-digit",
                      month: "2-digit",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </Chip>
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
