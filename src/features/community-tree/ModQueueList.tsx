import { currentIntlTag } from "@/lib/i18n";
import { Trans } from "@lingui/react/macro";
import { t, plural } from "@lingui/core/macro";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { COMMUNITY_QUERY } from "./queryOptions";
import { Chip } from "@/components/Chip";
import { EmptyState } from "@/components/EmptyState";
import { IconAlertTriangle, IconClock, IconShield } from "@/components/icons";
import { PersonAvatar } from "@/components/PersonAvatar";
import { Pagination } from "@/components/Pagination";

import { getModQueue } from "./api";
import { PAGE_SIZES, useCommunityState } from "./listState";
import { matchText } from "./matchText";
import { REPORT_REASON_LABEL, type ModQueueItem } from "./types";

/** Hàng chờ xử lý của người điều hành — cùng kiểu danh sách với Danh bạ (docs/design-language.md). */
export function ModQueueList({
  onPick,
}: {
  onPick: (item: ModQueueItem) => void;
}) {
  const { q, filter, size, page, patch } = useCommunityState();
  // Hàng chờ ngắn: lấy 100 mục ưu tiên nhất (mức tối đa của máy chủ) rồi tìm / lọc / chia trang tại chỗ.
  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["community", "queue"],
    queryFn: () => getModQueue(100, 0),
    placeholderData: keepPreviousData,
    ...COMMUNITY_QUERY,
  });
  const loaded = data?.items ?? [];
  const found = loaded.filter(
    (p) =>
      (filter !== "an" || p.hidden) &&
      (filter !== "hien" || !p.hidden) &&
      matchText(p.full_name, q),
  );
  const total = found.length;
  const current = Math.min(page, Math.max(1, Math.ceil(total / size)));
  const items = found.slice((current - 1) * size, current * size);

  return (
    <div className="space-y-3">
      {isLoading ? (
        <div className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">
          <Trans>Đang tải…</Trans>
        </div>
      ) : loaded.length === 0 ? (
        <EmptyState
          icon={<IconShield className="h-9 w-9" />}
          title={t`Không có báo cáo nào đang chờ`}
          description={t`Khi có người báo cáo nội dung trong cây, nó sẽ hiện ở đây.`}
        />
      ) : total === 0 ? (
        <EmptyState
          icon={<IconShield className="h-9 w-9" />}
          title={t`Không có mục nào khớp`}
          description={t`Thử từ khoá khác hoặc bỏ bộ lọc trong Tuỳ chọn.`}
        />
      ) : (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-sm">
          {items.map((p) => (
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
                  <span className="flex flex-wrap justify-end gap-1.5 pt-1 [&>*]:shrink-0">
                    <Chip
                      tone="danger"
                      icon={<IconAlertTriangle className="h-3 w-3" />}
                    >
                      {plural(p.report_count, { other: "{0} báo cáo" })}
                    </Chip>
                    <Chip tone={p.hidden ? "warning" : "neutral"}>
                      {p.hidden ? t`Đang ẩn` : t`Đang hiện`}
                    </Chip>
                    <Chip
                      tone="neutral"
                      icon={<IconClock className="h-3 w-3" />}
                    >
                      {new Date(p.last_report_at).toLocaleDateString(
                        currentIntlTag(),
                      )}
                    </Chip>
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {(data?.total ?? 0) > loaded.length && (
        <p className="text-sm text-muted-foreground">
          <Trans>Đang hiện 100 mục cần xử lý trước nhất.</Trans>
        </p>
      )}
      <Pagination
        page={current}
        totalPages={Math.max(1, Math.ceil(total / size))}
        total={total}
        pageSize={size}
        unit={plural(total, { other: "người" })}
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
