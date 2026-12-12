import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { COMMUNITY_QUERY } from "./queryOptions";
import { Chip } from "@/components/Chip";
import { EmptyState } from "@/components/EmptyState";
import { IconAlertTriangle, IconClock, IconShield } from "@/components/icons";
import { PersonAvatar } from "@/components/PersonAvatar";
import { Pagination } from "@/components/Pagination";

import { getModQueue } from "./api";
import { PAGE_SIZES, useCommunityState } from "./listState";
import { REPORT_REASON_LABEL, type ModQueueItem } from "./types";

/** Hàng chờ xử lý của người điều hành — cùng kiểu danh sách với Danh bạ (docs/design-language.md). */
export function ModQueueList({
  onPick,
}: {
  onPick: (item: ModQueueItem) => void;
}) {
  const { size, page, patch } = useCommunityState();
  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["community", "queue", size, page],
    queryFn: () => getModQueue(size, (page - 1) * size),
    placeholderData: keepPreviousData,
    ...COMMUNITY_QUERY,
  });
  const total = data?.total ?? 0;

  return (
    <div className="space-y-3">
      {isLoading ? (
        <div className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">
          Đang tải…
        </div>
      ) : data && data.items.length === 0 ? (
        <EmptyState
          icon={<IconShield className="h-9 w-9" />}
          title="Không có báo cáo nào đang chờ"
          description="Khi có người báo cáo nội dung trong cây, nó sẽ hiện ở đây."
        />
      ) : (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-sm">
          {(data?.items ?? []).map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => onPick(p)}
                className="flex w-full items-stretch gap-3 p-3 text-left transition-colors hover:bg-muted/40"
              >
                <PersonAvatar gender={p.gender} size={44} />
                <span className="min-w-0 flex-1 space-y-0.5">
                  <span className="block truncate font-medium">
                    {p.full_name}
                  </span>
                  <span className="block truncate text-sm text-muted-foreground">
                    {p.reasons.map((r) => REPORT_REASON_LABEL[r]).join(" · ")}
                  </span>
                  <span className="flex flex-nowrap justify-end gap-1.5 overflow-hidden pt-1">
                    <Chip
                      tone="danger"
                      icon={<IconAlertTriangle className="h-3 w-3" />}
                    >
                      {p.report_count} báo cáo
                    </Chip>
                    <Chip tone={p.hidden ? "warning" : "neutral"}>
                      {p.hidden ? "Đang ẩn" : "Đang hiện"}
                    </Chip>
                    <Chip
                      tone="neutral"
                      icon={<IconClock className="h-3 w-3" />}
                    >
                      {new Date(p.last_report_at).toLocaleDateString("vi-VN")}
                    </Chip>
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <Pagination
        page={page}
        totalPages={Math.max(1, Math.ceil(total / size))}
        total={total}
        pageSize={size}
        unit="người"
        isFetching={isFetching}
        onPageChange={(p) =>
          patch({ trang: p > 1 ? String(p) : null }, { replace: false })
        }
        pageSizeOptions={PAGE_SIZES}
        onPageSizeChange={(n) =>
          patch({ tl: n === 20 ? null : String(n), trang: null })
        }
      />
    </div>
  );
}
