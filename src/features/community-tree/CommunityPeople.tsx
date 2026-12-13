import { currentIntlTag } from "@/lib/i18n";
import { Trans } from "@lingui/react/macro";
import { plural, t } from "@lingui/core/macro";
import { PersonRoleChip } from "@/components/PersonRoleChip";
import type { CommunityRoles } from "./types";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { COMMUNITY_QUERY } from "./queryOptions";
import { EmptyState } from "@/components/EmptyState";
import { Chip } from "@/components/Chip";
import {
  IconAlertTriangle,
  IconClock,
  IconMapPin,
  IconTree,
  IconUser,
  IconUsers,
} from "@/components/icons";
import { PersonAvatar } from "@/components/PersonAvatar";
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
  roles,
  mode,
  onPick,
  onOpen,
}: {
  roles?: CommunityRoles;
  mode: "all" | "heads";
  /** Bấm nút cây ở cuối dòng: xem cây quanh người này. */
  onPick: (id: string) => void;
  /** Bấm cả dòng: mở hồ sơ (như Danh bạ dòng họ). Không truyền thì dùng `onPick`. */
  onOpen?: (id: string) => void;
}) {
  const open = onOpen ?? onPick;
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
          <Trans>Đang tải…</Trans>
        </div>
      ) : data && data.items.length === 0 ? (
        <EmptyState
          icon={<IconUsers className="h-9 w-9" />}
          title={
            filtered
              ? t`Không có ai khớp`
              : mode === "heads"
                ? t`Chưa có nhánh nào`
                : t`Chưa có ai trong cây`
          }
          description={
            filtered
              ? t`Thử gõ ngắn hơn hoặc bỏ bớt bộ lọc.`
              : t`Hãy là người đầu tiên: bấm nút + để bắt đầu một nhánh mới.`
          }
        />
      ) : (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-sm">
          {(data?.items ?? []).map((p: CommunityListItem) => {
            const life =
              p.birth_year || p.death_year
                ? `${p.birth_year ?? "?"}–${p.death_year ?? "?"}`
                : "";
            const meta = [p.gender === "M" ? t`Nam` : t`Nữ`, life]
              .filter(Boolean)
              .join(" · ");
            return (
              // Cùng khuôn dòng với Danh bạ dòng họ: avatar tròn · tên (+ nhãn nhỏ) · "Giới tính · năm" · dòng phụ · ngày tạo;
              // hành động ở bên phải, giữa chiều cao dòng.
              <li
                key={p.id}
                className="relative transition-colors hover:bg-muted/40 sm:flex sm:items-center"
              >
                <button
                  type="button"
                  onClick={() => open(p.id)}
                  className="flex min-w-0 flex-1 items-start gap-3 p-3 text-left sm:flex-1"
                >
                  <PersonAvatar
                    gender={p.gender}
                    size={44}
                    className={p.is_living ? "" : "opacity-80"}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">
                      {p.full_name}
                    </span>
                    <span className="block text-sm text-muted-foreground">
                      {meta}
                    </span>
                    {/* MỘT hàng chip dồn sang phải: nơi sinh · số con · trạng thái · ngày tạo (mọi thông tin phụ; như các danh sách khác của Đại gia phả). */}
                    <span className="mt-1.5 flex flex-wrap items-center justify-end gap-1.5 [&>*]:shrink-0">
                      {!p.hidden && (
                        <PersonRoleChip role={roles?.[p.id]} />
                      )}
                      {p.birth_place && (
                        <Chip
                          tone="neutral"
                          icon={<IconMapPin className="h-3 w-3" />}
                        >
                          {p.birth_place}
                        </Chip>
                      )}
                      {p.children_count > 0 && (
                        <Chip
                          tone="teal"
                          icon={<IconTree className="h-3 w-3" />}
                        >
                          {p.children_count}
                        </Chip>
                      )}
                      {p.is_living && (
                        <Chip
                          tone="violet"
                          iconOnly
                          icon={<IconUser className="h-3 w-3" />}
                        >
                          <Trans>Còn sống</Trans>
                        </Chip>
                      )}
                      {p.hidden && (
                        <Chip
                          tone="danger"
                          iconOnly
                          icon={<IconAlertTriangle className="h-3 w-3" />}
                        >
                          <Trans>Đã ẩn</Trans>
                        </Chip>
                      )}
                      {!p.source && (
                        <Chip
                          tone="warning"
                          iconOnly
                          icon={<IconAlertTriangle className="h-3 w-3" />}
                        >
                          <Trans>Chưa kiểm chứng</Trans>
                        </Chip>
                      )}
                      <Chip
                        tone="neutral"
                        icon={<IconClock className="h-3 w-3" />}
                      >
                        {new Date(p.created_at).toLocaleDateString(currentIntlTag())}
                      </Chip>
                    </span>
                  </span>
                </button>
                <div className="-mt-1 flex items-center justify-end gap-0.5 px-3 pb-2 sm:mt-0 sm:shrink-0 sm:pb-0">
                  <button
                    type="button"
                    onClick={() => onPick(p.id)}
                    aria-label={t`Xem cây quanh ${p.full_name}`}
                    title={t`Xem cây quanh người này`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-primary"
                  >
                    <IconTree className="h-4 w-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Pagination
        page={page}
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
