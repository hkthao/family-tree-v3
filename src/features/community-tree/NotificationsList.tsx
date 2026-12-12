import { useQuery, useQueryClient } from "@tanstack/react-query";

import { EmptyState } from "@/components/EmptyState";
import { IconAlertTriangle, IconInfo, IconUsers } from "@/components/icons";
import { IconTile } from "@/components/IconTile";
import { Button } from "@/components/ui/button";

import { getNotifications, markNotificationsRead } from "./api";
import { COMMUNITY_QUERY } from "./queryOptions";
import type { CommunityNotification } from "./types";

function text(n: CommunityNotification): string {
  const who = n.label ?? "Ai đó";
  const name = n.person_name ?? "một người";
  switch (n.kind) {
    case "comment":
      return `${who} đã bình luận về ${name}`;
    case "reply":
      return `${who} đã trả lời bình luận của bạn về ${name}`;
    case "thanks":
      return `${who} cảm ơn đóng góp của bạn cho ${name}`;
    case "comment_hidden":
      return `Bình luận của bạn về ${name} đã bị ẩn`;
    case "link_proposal":
      return `${who} đề xuất nối ${name} với người trong cây của bạn`;
    case "link_resolved":
      return `Đề xuất nối ${name} của bạn đã được xử lý`;
    case "merged":
      return `Hồ sơ trùng của bạn đã được gộp vào ${name}`;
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
        Đang tải…
      </div>
    );
  if (!data || data.length === 0)
    return (
      <EmptyState
        icon={<IconInfo className="h-9 w-9" />}
        title="Chưa có thông báo nào"
        description="Bạn sẽ thấy ở đây khi có người bình luận, trả lời hoặc cảm ơn đóng góp của bạn."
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
            Đánh dấu đã đọc ({unread})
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
              <IconTile
                icon={
                  n.kind === "comment_hidden" ? IconAlertTriangle : IconUsers
                }
                tone={n.kind === "comment_hidden" ? "warning" : "info"}
              />
              <span className="min-w-0 flex-1">
                <span className="block text-sm">{text(n)}</span>
                <span className="block text-xs text-muted-foreground">
                  {new Date(n.at).toLocaleString("vi-VN", {
                    day: "2-digit",
                    month: "2-digit",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
