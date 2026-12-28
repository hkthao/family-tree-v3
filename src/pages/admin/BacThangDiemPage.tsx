import { FilterGroup } from "@/components/form/FilterGroup";
import { t } from "@lingui/core/macro";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";

import { Chip } from "@/components/Chip";
import { CollapsibleFilters } from "@/components/CollapsibleFilters";
import { EmptyState } from "@/components/EmptyState";
import { Fab } from "@/components/Fab";
import {
  IconCamera,
  IconCheck,
  IconLayers,
  IconLock,
  IconList,
  IconMaximize,
  IconRefresh,
} from "@/components/icons";
import { IconTile } from "@/components/IconTile";
import { LadderBackgroundPanel } from "@/components/ladder/LadderBackgroundPanel";
import { Pagination } from "@/components/Pagination";
import { PanelLink } from "@/components/panel/PanelLink";
import { usePanel } from "@/components/panel/usePanel";
import { SearchInput } from "@/components/SearchInput";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Select } from "@/components/ui/select";
import {
  LIST_PAGE_SIZE_OPTIONS,
  useClientPaging,
  useSearchBox,
  useUrlFilter,
} from "@/hooks/useClientPaging";
import { matchesName } from "@/lib/unaccent";
import { formatDate } from "@/lib/formatDate";
import {
  MAX_LADDER_POINTS,
  readLadderDraftPoints,
} from "@/lib/ladder/themeLayout";
import {
  LADDER_BACKGROUNDS_KEY,
  ladderImageUrl,
  listLadderBackgrounds,
  type LadderBackground,
} from "@/lib/queries/ladderBackgrounds";
import { AdminShell } from "@/pages/admin/AdminShell";

const pointCount = (raw: LadderBackground["points_doc"]) =>
  readLadderDraftPoints(raw)?.points.length ?? 0;

export default function BacThangDiemPage() {
  return (
    <AdminShell
      guide="admin-diem-bac-thang"
      icon={<IconLayers className="h-7 w-7" />}
      title={t`Điểm đặt người trên bậc thang`}
      description={t`Quản lý hình nền và vị trí đặt người trên từng bậc.`}
    >
      <BackgroundList />
    </AdminShell>
  );
}

function BackgroundList() {
  const query = useQuery({
    queryKey: [...LADDER_BACKGROUNDS_KEY, "admin"],
    queryFn: () => listLadderBackgrounds(false),
  });
  const panel = usePanel();
  const [searchParams] = useSearchParams();
  const { q, text, setText } = useSearchBox();
  const [visibility, setVisibility] = useUrlFilter<string>("hien", "");
  const [points, setPoints] = useUrlFilter<string>("cham", "");
  const [order, setOrder] = useUrlFilter<string>("xep", "");
  const filterCount = Number(!!visibility) + Number(!!points) + Number(!!order);
  const rows = query.data ?? [];
  const needle = q.trim();
  const filtered = rows.filter((row) => {
    const complete =
      pointCount(row.points_doc) === MAX_LADDER_POINTS &&
      pointCount(row.points_ngang) === MAX_LADDER_POINTS;
    return (
      [row.name_vi, row.name_en ?? ""].some((name) =>
        matchesName(name, needle),
      ) &&
      (!visibility || row.visible === (visibility === "yes")) &&
      (!points || complete === (points === "yes"))
    );
  });
  if (order === "recent") {
    filtered.sort(
      (a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at),
    );
  }
  if (order === "name") {
    filtered.sort((a, b) => a.name_vi.localeCompare(b.name_vi, "vi"));
  }
  const paging = useClientPaging(filtered, 10);
  const reset = () => {
    setText("");
    paging.patchAndResetPage({ q: null, hien: null, cham: null, xep: null });
  };
  const editing = panel.current === "ladder-bg-edit";
  const opened = editing || panel.current === "ladder-bg-view";
  const selected = rows.find((row) => row.id === panel.params.pid);

  return (
    <>
      <CollapsibleFilters
        activeCount={filterCount}
        onReset={reset}
        title={t`Lọc hình nền`}
        search={(toggle) => (
          <SearchInput
            label={t`Tìm theo tên hình nền`}
            placeholder={t`Tìm theo tên…`}
            value={text}
            onChange={(e) => setText(e.target.value)}
            rightSlot={toggle}
          />
        )}
      >
          <FilterGroup>
        
          <Select
            aria-label={t`Trạng thái hiển thị`}
            icon={<IconLayers />}
            value={visibility}
            onChange={(e) => setVisibility(e.target.value)}
          >
            <option value="">{t`Mọi trạng thái hiển thị`}</option>
            <option value="yes">{t`Đang hiện`}</option>
            <option value="no">{t`Đang ẩn`}</option>
          </Select>
          <Select
            aria-label={t`Tiến độ chấm điểm`}
            icon={<IconCheck />}
            value={points}
            onChange={(e) => setPoints(e.target.value)}
          >
            <option value="">{t`Mọi tiến độ chấm điểm`}</option>
            <option value="yes">{t`Đã chấm đủ`}</option>
            <option value="no">{t`Chưa chấm đủ`}</option>
          </Select>
          <Select
            aria-label={t`Sắp xếp`}
            icon={<IconList />}
            value={order}
            onChange={(e) => setOrder(e.target.value)}
          >
            <option value="">{t`Theo thứ tự hiển thị`}</option>
            <option value="recent">{t`Cập nhật gần đây`}</option>
            <option value="name">{t`Theo tên hình`}</option>
          </Select>
        
      
          </FilterGroup>
        </CollapsibleFilters>

      {query.isPending ? (
        <p
          role="status"
          className="rounded-xl border bg-card p-4"
        >{t`Đang tải…`}</p>
      ) : query.isError ? (
        <Callout tone="danger">
          <p>{t`Không tải được danh sách hình nền.`}</p>
          <Button
            size="sm"
            variant="outline"
            onClick={() => void query.refetch()}
          >
            <IconRefresh className="h-4 w-4" /> {t`Thử lại`}
          </Button>
        </Callout>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<IconLayers className="h-10 w-10" />}
          title={
            needle || filterCount
              ? t`Không tìm thấy hình nền phù hợp`
              : t`Chưa có hình nền`
          }
          description={
            needle || filterCount
              ? t`Thử đổi từ tìm kiếm hoặc đặt lại bộ lọc.`
              : t`Bấm dấu cộng để thêm hình nền.`
          }
          secondary={
            needle || filterCount
              ? {
                  label: t`Đặt lại`,
                  onClick: reset,
                  icon: <IconRefresh className="h-4 w-4" />,
                }
              : undefined
          }
        />
      ) : (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-sm">
          {paging.paged.map((row) => {
            const doc = pointCount(row.points_doc);
            const ngang = pointCount(row.points_ngang);
            const href = new URLSearchParams(searchParams);
            href.set("panel", "ladder-bg-view");
            href.set("pid", row.id);
            return (
              <li key={row.id}>
                <PanelLink
                  to={`?${href}`}
                  panel="ladder-bg-view"
                  panelParams={{ pid: row.id }}
                  className="block min-w-0 p-3 hover:bg-soft"
                >
                  <div className="flex items-center gap-3">
                    {row.image_doc ? (
                      <img
                        src={ladderImageUrl(row.image_doc)}
                        alt=""
                        loading="lazy"
                        className="h-16 w-12 shrink-0 rounded-md object-cover"
                      />
                    ) : (
                      <IconTile icon={IconCamera} tone="neutral" />
                    )}
                    <div className="min-w-0">
                      <p className="break-words text-base font-semibold">
                        {row.name_vi}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {formatDate(row.updated_at)}
                      </p>
                    </div>
                  </div>
                  <div className="mt-2 flex gap-2 overflow-x-auto whitespace-nowrap [&::-webkit-scrollbar]:hidden">
                    <span className="ml-auto">
                      <Chip
                        tone="info"
                        icon={<IconMaximize />}
                      >{t`Dọc ${doc}/${MAX_LADDER_POINTS}`}</Chip>
                    </span>
                    <Chip
                      tone="teal"
                      icon={<IconMaximize />}
                    >{t`Ngang ${ngang}/${MAX_LADDER_POINTS}`}</Chip>
                    {!row.visible && (
                      <Chip
                        tone="warning"
                        icon={<IconLock />}
                      >{t`Đang ẩn`}</Chip>
                    )}
                    {row.builtin && (
                      <Chip icon={<IconLayers />}>{t`Có sẵn`}</Chip>
                    )}
                  </div>
                </PanelLink>
              </li>
            );
          })}
        </ul>
      )}

      <Pagination
        page={paging.page}
        totalPages={paging.totalPages}
        total={paging.total}
        pageSize={paging.pageSize}
        unit={t`hình`}
        onPageChange={paging.setPage}
        pageSizeOptions={LIST_PAGE_SIZE_OPTIONS}
        onPageSizeChange={paging.setPageSize}
      />
      {query.isSuccess && (
        <Fab
          label={t`Thêm hình nền`}
          onClick={() => panel.open("ladder-bg-edit")}
        />
      )}
      {opened &&
        query.isSuccess &&
        (selected || (editing && !panel.params.pid) ? (
          <LadderBackgroundPanel
            key={`${panel.current}:${selected?.id ?? ""}`}
            row={selected}
            readOnly={!editing}
            close={panel.close}
            onEdit={() =>
              panel.open("ladder-bg-edit", { pid: selected?.id }, true)
            }
            onCancel={() =>
              selected
                ? panel.open("ladder-bg-view", { pid: selected.id }, true)
                : panel.close()
            }
          />
        ) : (
          <Callout tone="danger">
            <p>{t`Hình nền này đã bị xoá hoặc không còn tồn tại.`}</p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={panel.close}
            >{t`Đóng`}</Button>
          </Callout>
        ))}
    </>
  );
}
