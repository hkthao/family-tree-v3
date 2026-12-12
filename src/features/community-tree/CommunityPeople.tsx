import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { COMMUNITY_QUERY } from "./queryOptions";
import { Chip } from "@/components/Chip";
import { EmptyState } from "@/components/EmptyState";
import {
  IconAlertTriangle,
  IconTree,
  IconUser,
  IconUsers,
} from "@/components/icons";
import { IconTile } from "@/components/IconTile";
import { Pagination } from "@/components/Pagination";

import { getBranchHeads, searchPeople } from "./api";
import { PAGE_SIZES, useCommunityState } from "./listState";
import type { CommunityListItem } from "./types";

/**
 * Danh sách người của cây cộng đồng theo chuẩn màn danh sách (Danh bạ) trong docs/design-language.md: một khung chia vạch,
 * dòng có `IconTile` + chip có icon, `Pagination` luôn hiện, trạng thái trống có hai thông điệp riêng. Ô tìm và bộ lọc nằm ở
 * trang (ô tìm + ngăn kéo Tuỳ chọn); danh sách đọc từ khoá / lọc / trang từ URL. Phân trang phía server.
 * `mode="all"` = mọi người; `mode="heads"` = "Các nhánh chưa nối".
 */
export function CommunityPeople({
  mode,
  onPick,
}: {
  mode: "all" | "heads";
  onPick: (id: string) => void;
}) {
  const { q, gender, sort, size, page, patch } = useCommunityState();

  const { data, isFetching, isLoading } = useQuery({
    queryKey: ["community", mode, q, gender, sort, size, page],
    queryFn: () =>
      (mode === "all" ? searchPeople : getBranchHeads)({
        query: q,
        gender,
        sort,
        limit: size,
        offset: (page - 1) * size,
      }),
    placeholderData: keepPreviousData,
    ...COMMUNITY_QUERY,
  });
  const total = data?.total ?? 0;
  const filtered = !!q || !!gender;

  return (
    <div className="space-y-3">
      {isLoading ? (
        <div className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">
          Đang tải…
        </div>
      ) : data && data.items.length === 0 ? (
        <EmptyState
          icon={<IconUsers className="h-9 w-9" />}
          title={
            filtered
              ? "Không có ai khớp"
              : mode === "heads"
                ? "Chưa có nhánh nào"
                : "Chưa có ai trong cây"
          }
          description={
            filtered
              ? "Thử gõ ngắn hơn hoặc bỏ bớt bộ lọc."
              : "Hãy là người đầu tiên: bấm nút + để bắt đầu một nhánh mới."
          }
        />
      ) : (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-sm">
          {(data?.items ?? []).map((p: CommunityListItem) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => onPick(p.id)}
                className="flex w-full items-stretch gap-3 p-3 text-left transition-colors hover:bg-muted/40"
              >
                <IconTile
                  icon={IconUser}
                  tone={p.gender === "M" ? "info" : "rose"}
                />
                <span className="min-w-0 flex-1 space-y-0.5">
                  <span className="block truncate font-medium">
                    {p.full_name}
                  </span>
                  {(p.birth_year || p.death_year || p.birth_place) && (
                    <span className="block truncate text-sm text-muted-foreground">
                      {p.birth_year || p.death_year
                        ? `${p.birth_year ?? "?"} – ${p.death_year ?? "?"}`
                        : ""}
                      {p.birth_place
                        ? `${p.birth_year || p.death_year ? " · " : ""}${p.birth_place}`
                        : ""}
                    </span>
                  )}
                  <span className="flex flex-wrap justify-end gap-1.5 pt-1">
                    <Chip
                      tone={p.gender === "M" ? "info" : "rose"}
                      icon={<IconUser className="h-3 w-3" />}
                    >
                      {p.gender === "M" ? "Nam" : "Nữ"}
                    </Chip>
                    {p.children_count > 0 && (
                      <Chip tone="teal" icon={<IconTree className="h-3 w-3" />}>
                        {p.children_count} con
                      </Chip>
                    )}
                    {p.is_living && <Chip tone="violet">Còn sống</Chip>}
                    {p.hidden && (
                      <Chip
                        tone="danger"
                        icon={<IconAlertTriangle className="h-3 w-3" />}
                      >
                        Đã ẩn
                      </Chip>
                    )}
                    {!p.source && (
                      <Chip
                        tone="warning"
                        icon={<IconAlertTriangle className="h-3 w-3" />}
                      >
                        Chưa kiểm chứng
                      </Chip>
                    )}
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
