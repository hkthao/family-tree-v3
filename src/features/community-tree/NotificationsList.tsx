import { contributorDisplayName } from "./displayText";
import { currentIntlTag } from "@/lib/i18n";
import { Trans } from "@lingui/react/macro";
import { plural, t } from "@lingui/core/macro";
import { useQuery } from "@tanstack/react-query";

import { EmptyState } from "@/components/EmptyState";
import { Chip } from "@/components/Chip";
import { IconClock, IconInfo } from "@/components/icons";
import { Pagination } from "@/components/Pagination";

import { getNotifications } from "./api";
import { PAGE_SIZES, useCommunityState } from "./listState";
import { matchText } from "./matchText";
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

/**
 * Thông báo trong app: bình luận / trả lời / lời cảm ơn / bình luận bị ẩn. Mở danh sách này thì chưa đánh dấu đã đọc, bấm
 * nút trong ngăn kéo Tuỳ chọn mới đánh dấu. Máy chủ trả tối đa 100 thông báo mới nhất nên tìm / lọc / chia trang tại chỗ.
 */
export function NotificationsList({
  onOpenPerson,
}: {
  onOpenPerson: (personId: string) => void;
}) {
  const { q, filter, size, page, patch } = useCommunityState();
  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["community", "notifications"],
    queryFn: getNotifications,
    ...COMMUNITY_QUERY,
  });
  const found = (data ?? []).filter(
    (n) => (filter !== "chuadoc" || !n.read) && matchText(text(n), q),
  );
  const total = found.length;
  const current = Math.min(page, Math.max(1, Math.ceil(total / size)));
  const items = found.slice((current - 1) * size, current * size);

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

  if (total === 0)
    return (
      <EmptyState
        icon={<IconInfo className="h-9 w-9" />}
        title={t`Không có thông báo nào khớp`}
        description={t`Thử từ khoá khác hoặc bỏ bộ lọc trong Tuỳ chọn.`}
      />
    );

  return (
    <div className="space-y-3">
      <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-sm">
        {items.map((n) => (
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
      <Pagination
        page={current}
        totalPages={Math.max(1, Math.ceil(total / size))}
        total={total}
        pageSize={size}
        unit={plural(total, { other: "thông báo" })}
        isFetching={isFetching}
        onPageChange={(n) =>
          patch({ trang: n > 1 ? String(n) : null }, { replace: false })
        }
        pageSizeOptions={PAGE_SIZES}
        onPageSizeChange={(n) =>
          patch({ tl: n === 20 ? null : String(n), trang: null })
        }
      />
    </div>
  );
}
