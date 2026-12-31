import { FilterGroup } from "@/components/form/FilterGroup";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { HeritageHubRow } from "@/components/HeritageHubRow";
import { useHubEmbedded } from "@/components/hubEmbed";
import { DividedList } from "@/components/DividedList";
import { ListItemRow } from "@/components/ListItemRow";
import { FilterableSelect } from "@/components/FilterableSelect";
import { Fab } from "@/components/Fab";
import { Breadcrumb } from "@/components/Breadcrumb";
import { EmptyState } from "@/components/EmptyState";
import { useConfirm } from "@/components/ConfirmDialog";
import { useToast } from "@/components/Toast";
import {
  IconBuildings,
  IconGrave,
  IconPlus,
  IconPencil,
  IconSearch,
  IconTrash,
} from "@/components/icons";
import { CollapsibleFilters } from "@/components/CollapsibleFilters";
import { PageHeader } from "@/components/PageHeader";
import {
  RESTING_PLACE_KIND_STYLE as KIND_STYLE,
} from "@/components/restingPlaceStyle";
import { Pagination } from "@/components/Pagination";
import { SearchInput } from "@/components/SearchInput";
import { useAuth } from "@/hooks/useAuth";
import { canEditClan, useClanContext } from "@/hooks/useClanContext";
import {
  LIST_PAGE_SIZE_OPTIONS,
  useClientPaging,
} from "@/hooks/useClientPaging";
import { useUrlState } from "@/hooks/useUrlState";
import { listCemeteries } from "@/lib/queries/cemeteries";
import {
  directionsUrl,
  deleteRestingPlace,
  listRestingPlaces,
  RESTING_PLACE_KIND_LABEL,
  RESTING_PLACE_STATUS_LABEL,
  type RestingPlaceKind,
} from "@/lib/queries/restingPlaces";

import { t } from "@lingui/core/macro";
const KINDS = Object.keys(RESTING_PLACE_KIND_LABEL) as RestingPlaceKind[];

export default function RestingPlaces() {
  const embedded = useHubEmbedded();
  const { clan } = useClanContext();
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const canEdit = canEditClan(clan);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const toast = useToast();

  const [search, setSearch] = useState("");
  const [debounced] = useUrlState("q", "");
  const [kindRaw] = useUrlState("kind", "");
  const kind = (KINDS.includes(kindRaw as RestingPlaceKind) ? kindRaw : "") as
    RestingPlaceKind | "";
  const [cemeteryId] = useUrlState("cemetery", "");

  const { data: cemeteries } = useQuery({
    queryKey: ["cemeteries", clan.id, userId],
    queryFn: () => listCemeteries(clan.id),
    enabled: !!userId,
  });

  useEffect(() => setSearch(debounced), []); // seed input from URL on mount
  useEffect(() => {
    const h = setTimeout(() => {
      if (search !== debounced) patchAndResetPage({ q: search });
    }, 300);
    return () => clearTimeout(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const { data: places, isLoading } = useQuery({
    queryKey: ["resting-places", clan.id, userId, debounced, kind, cemeteryId],
    queryFn: () =>
      listRestingPlaces(clan.id, {
        search: debounced,
        kind: kind || null,
        cemeteryId: cemeteryId || null,
      }),
    enabled: !!userId,
    // Mộ phần do người khác trong họ thêm (máy khác, nhập hàng loạt) không làm mất hiệu lực cache của máy này; staleTime 4h
    // mặc định + cache lưu trình duyệt khiến "Mọi hình thức" dính danh sách RỖNG cũ trong khi lọc theo loại (khoá mới) lại ra.
    staleTime: 0,
    refetchOnMount: "always",
  });

  const {
    page,
    totalPages,
    pageSize,
    total,
    paged,
    setPage,
    setPageSize,
    patchAndResetPage,
  } = useClientPaging(places ?? []);

  return (
    <div className="space-y-3">
      {!embedded && <Breadcrumb
        items={[
          { label: clan.name, to: `/clans/${clan.id}` },
          { label: t`Mộ phần & tro cốt` },
        ]}
      />}
      {!embedded && <PageHeader
        icon={<IconGrave className="h-7 w-7" />}
        title={t`Mộ phần & tro cốt`}
        description={t`Nơi an nghỉ của các cụ: mộ phần, tro cốt gửi chùa / tháp họ.`}
      />}
      {canEdit && (
        <Fab
          label={t`Thêm mộ phần`}
          to={`/clans/${clan.id}/graves/new`}
          panel={{ id: "grave-new" }}
        />
      )}

      <div className="space-y-2">
        <CollapsibleFilters
          activeCount={(kind ? 1 : 0) + (cemeteryId ? 1 : 0)}
          onReset={() => patchAndResetPage({ kind: null, cemetery: null })}
          search={(toggle) => (
            <SearchInput
              label={t`Tìm mộ phần`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t`Tìm theo tên / nghĩa trang / chùa…`}
              rightSlot={toggle}
            />
          )}
        >
          <FilterGroup>
          
            <FilterableSelect
              value={kind}
              onChange={(v) => patchAndResetPage({ kind: v })}
              aria-label={t`Lọc theo hình thức`}
              icon={<IconGrave />}
              options={KINDS.map((k) => ({
                value: k,
                label: RESTING_PLACE_KIND_LABEL[k],
              }))}
              emptyLabel={t`Mọi hình thức`}
              filterLabel={t`Lọc theo hình thức`}
              className="h-11 text-base"
            />
            {(cemeteries ?? []).length > 0 && (
              <FilterableSelect
                value={cemeteryId}
                onChange={(value) => patchAndResetPage({ cemetery: value })}
                aria-label={t`Lọc theo cơ sở`}
                icon={<IconBuildings />}
                className="h-11 w-full text-base"
                options={(cemeteries ?? []).map((c) => ({ value: c.id, label: c.name }))}
                emptyLabel={t`Mọi cơ sở`}
                filterLabel={t`Lọc theo cơ sở`}
              />
            )}
          
        
          </FilterGroup>
        </CollapsibleFilters>
      </div>

      {isLoading && (
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-muted-foreground">{t`Đang tải…`}</p>
        </div>
      )}

      {places && places.length === 0 && (
        <EmptyState
          icon={<IconSearch className="h-10 w-10" />}
          title={
            debounced || kind
              ? t`Không có mục nào khớp`
              : t`Chưa có mộ phần / tro cốt`
          }
          description={
            debounced || kind
              ? t`Thử bỏ bớt bộ lọc.`
              : canEdit
                ? t`Bấm 'Thêm' để ghi nơi an nghỉ đầu tiên.`
                : t`Chưa có dữ liệu.`
          }
          primary={
            canEdit && !debounced && !kind
              ? {
                  label: t`Thêm`,
                  to: `/clans/${clan.id}/graves/new`,
                  panel: { id: "grave-new" as const },
                  icon: <IconPlus className="h-4 w-4 mr-1.5" />,
                }
              : undefined
          }
        />
      )}

      {places && places.length > 0 && (
        <DividedList as="ul" inset="icon" className="border shadow-sm [&>*+*]:before:left-[72px]">
          {paged.map((p) => {
            const dir = directionsUrl(p.latitude, p.longitude);
            return (
              <ListItemRow key={p.id} to={`/clans/${clan.id}/graves/${p.id}`} panel="grave-view" panelParams={{ pid: p.id }} chevron
                label={t`Thao tác với ${p.name || p.location_name || RESTING_PLACE_KIND_LABEL[p.kind]}`}
                actions={canEdit ? [
                  { label: t`Sửa`, icon: <IconPencil />, onSelect: () => navigate(`/clans/${clan.id}/graves/${p.id}/edit`) },
                  { label: t`Xoá`, icon: <IconTrash />, onSelect: async () => {
                    const ok = await confirm({ title: t`Xoá nơi an nghỉ này?`, description: t`Xoá bản ghi mộ phần / tro cốt (không xoá hồ sơ người).`, confirmLabel: t`Xoá`, destructive: true });
                    if (!ok) return;
                    try { await deleteRestingPlace(p.id); await qc.invalidateQueries({ queryKey: ["resting-places", clan.id] }); toast.success(t`Đã xoá`); }
                    catch (e) { toast.error(t`Không xoá được`, { description: (e as Error).message }); }
                  } },
                ] : undefined}>
                  <HeritageHubRow
                    tone="amber"
                    icon={(() => { const KindIcon = KIND_STYLE[p.kind].icon; return <KindIcon className="size-5" />; })()}
                    title={p.name || p.location_name || RESTING_PLACE_KIND_LABEL[p.kind]}
                    lines={[
                      [RESTING_PLACE_KIND_LABEL[p.kind], p.cemetery_name ?? p.location_name].filter(Boolean).join(" · "),
                      [RESTING_PLACE_STATUS_LABEL[p.status], t`${p.occupant_count} người an nghỉ`, dir ? t`Có vị trí` : ""].filter(Boolean).join(" · "),
                    ]}
                  />
              </ListItemRow>
            );
          })}
        </DividedList>
      )}

      {places && places.length > 0 && (
        <Pagination
          page={page}
          totalPages={totalPages}
          total={total}
          pageSize={pageSize}
          unit={t`mục`}
          onPageChange={setPage}
          pageSizeOptions={LIST_PAGE_SIZE_OPTIONS}
          onPageSizeChange={setPageSize}
        />
      )}
    </div>
  );
}
