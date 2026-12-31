import { SegmentedRadio } from "@/components/form/SegmentedRadio";
import { FilterGroup } from "@/components/form/FilterGroup";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { HeritageHubRow } from "@/components/HeritageHubRow";
import { useHubEmbedded } from "@/components/hubEmbed";
import { FilterableSelect } from "@/components/FilterableSelect";
import { DividedList } from "@/components/DividedList";
import { ListItemRow } from "@/components/ListItemRow";
import { Fab } from "@/components/Fab";
import { Breadcrumb } from "@/components/Breadcrumb";
import {
  HERITAGE_CATEGORY_ICON,
} from "@/components/heritageCategoryStyle";
import { CollapsibleFilters } from "@/components/CollapsibleFilters";
import { EmptyState } from "@/components/EmptyState";
import { useConfirm } from "@/components/ConfirmDialog";
import { useToast } from "@/components/Toast";
import {
  IconPlus,
  IconPencil,
  IconScroll,
  IconSearch,
  IconTag,
  IconTrash,
} from "@/components/icons";
import { PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { SearchInput } from "@/components/SearchInput";
import { CustomCard } from "@/pages/Customs";
import { listCustomEntries } from "@/lib/queries/customs";
import { useAuth } from "@/hooks/useAuth";
import { MemoryRoomCtaButton } from "@/components/MemoryRoomCta";
import {
  canEditClan,
  effectiveRole,
  useClanContext,
} from "@/hooks/useClanContext";
import {
  LIST_PAGE_SIZE_OPTIONS,
  useClientPaging,
} from "@/hooks/useClientPaging";
import { unaccent } from "@/lib/unaccent";
import { useUrlState } from "@/hooks/useUrlState";
import {
  HERITAGE_CATEGORY_LABEL,
  deleteHeritageItem,
  listHeritageItems,
  type HeritageCategory,
} from "@/lib/queries/heritage";

import { t } from "@lingui/core/macro";
const CATEGORIES = Object.keys(HERITAGE_CATEGORY_LABEL) as HeritageCategory[];

export default function Heritage() {
  const embedded = useHubEmbedded();
  const { clan } = useClanContext();
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const canEdit = canEditClan(clan);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const toast = useToast();
  const isMember = effectiveRole(clan) !== null;

  // 2 tab: "clan" = di sản riêng của họ · "sotay" = Sổ tay Văn hoá chung.
  const [tabRaw] = useUrlState("tab", "clan");
  const tab = tabRaw === "sotay" ? "sotay" : "clan";

  const [search, setSearch] = useState("");
  const [debounced] = useUrlState("q", "");
  const [catRaw] = useUrlState("loai", "");
  const category = (
    CATEGORIES.includes(catRaw as HeritageCategory) ? catRaw : ""
  ) as HeritageCategory | "";

  useEffect(() => setSearch(debounced), []); // seed from URL on mount
  useEffect(() => {
    const h = setTimeout(() => {
      if (search !== debounced) patchAndResetPage({ q: search });
    }, 300);
    return () => clearTimeout(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const { data: items, isLoading } = useQuery({
    queryKey: ["heritage", clan.id, userId, debounced, category],
    queryFn: () =>
      listHeritageItems(clan.id, {
        search: debounced,
        category: category || null,
      }),
    enabled: !!userId,
    // Danh sách di sản: luôn coi là cũ (ghi đè staleTime 4h toàn cục) → mỗi
    // lần đổi tab lọc / mở trang đều gọi lại, không hiển thị cache rỗng cũ.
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
  } = useClientPaging(items ?? []);

  return (
    <div className="space-y-3">
      {!embedded && <Breadcrumb
        items={[
          { label: clan.name, to: `/clans/${clan.id}` },
          { label: t`Di sản dòng họ` },
        ]}
      />}
      {!embedded && <PageHeader
        icon={<IconScroll className="h-7 w-7" />}
        title={t`Di sản dòng họ`}
        description={t`Từ đường, tục lệ, giai thoại, tư liệu — gìn giữ giá trị tinh thần của dòng họ.`}
      />}

      {/* Nguồn (Của dòng họ / Sổ tay Văn hoá) và loại di sản nằm trong ngăn kéo bên phải
          (phễu trong ô tìm kiếm) — như Danh bạ. */}
      <CollapsibleFilters
        activeCount={
          (tab !== "clan" ? 1 : 0) + (tab === "clan" && category ? 1 : 0)
        }
        onReset={() => patchAndResetPage({ tab: null, loai: null, sp: null })}
        title={t`Lọc di sản`}
        actions={
          isMember ? (
            <MemoryRoomCtaButton clanId={clan.id} className="h-9" />
          ) : undefined
        }
        search={(toggle) => (
          <SearchInput
            label={tab === "clan" ? t`Tìm di sản` : t`Tìm bài phong tục`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              tab === "clan"
                ? t`Tìm theo tên / nội dung…`
                : t`Tìm theo tên / mô tả bài…`
            }
            rightSlot={toggle}
          />
        )}
      >
        <div className="flex flex-col gap-3">
          <SegmentedRadio
            name="heritage-source"
            label={t`Nguồn`}
            showLabel
            value={tab}
            options={[["clan", t`Của dòng họ`], ["sotay", t`Sổ tay Văn hoá`]] as const}
            onChange={(value) => patchAndResetPage({ tab: value === "clan" ? null : value, sp: null })}
          />
          {tab === "clan" && (
            <FilterGroup>
              <FilterableSelect
              value={category}
              onChange={(value) => patchAndResetPage({ loai: value })}
              aria-label={t`Lọc theo loại`}
              icon={<IconTag />}
              className="h-11 w-full text-base"
              options={CATEGORIES.map((c) => ({ value: c, label: HERITAGE_CATEGORY_LABEL[c] }))}
              emptyLabel={t`Mọi loại`}
              filterLabel={t`Lọc theo loại`}
              />
            </FilterGroup>
          )}
        </div>
        </CollapsibleFilters>

      {tab === "clan" && canEdit && (
        <Fab
          to={`/clans/${clan.id}/heritage/new`}
          panel={{ id: "heritage-new" }}
          label={t`Thêm di sản`}
        />
      )}

      {tab === "sotay" && <SoTayTab search={debounced} />}

      {tab === "clan" && (
        <>
          {isLoading && (
            <div className="rounded-xl border bg-card p-4 shadow-sm">
              <p className="text-muted-foreground">{t`Đang tải…`}</p>
            </div>
          )}

          {items && items.length === 0 && (
            <EmptyState
              icon={<IconSearch className="h-10 w-10" />}
              title={
                debounced || category
                  ? t`Không có mục nào khớp`
                  : t`Chưa có mục di sản nào`
              }
              description={
                debounced || category
                  ? t`Thử bỏ bớt bộ lọc.`
                  : canEdit
                    ? t`Bấm 'Thêm' để ghi lại tục lệ, từ đường, giai thoại đầu tiên của họ.`
                    : t`Chưa có dữ liệu.`
              }
              primary={
                canEdit && !debounced && !category
                  ? {
                      label: t`Thêm`,
                      to: `/clans/${clan.id}/heritage/new`,
                      panel: { id: "heritage-new" as const },
                      icon: <IconPlus className="h-4 w-4 mr-1.5" />,
                    }
                  : undefined
              }
            />
          )}

          {items && items.length > 0 && (
            <DividedList as="ul" inset="icon" className="border shadow-sm [&>*+*]:before:left-[72px]">
              {paged.map((i) => {
                return (
                  <ListItemRow key={i.id} to={ `/clans/${clan.id}/heritage/${i.id}` }
                    panel="heritage-view" panelParams={{ pid: i.id }} chevron
                    actions={canEdit ? [
                      { label: t`Sửa`, icon: <IconPencil />, onSelect: () => navigate(`/clans/${clan.id}/heritage/${i.id}/edit`) },
                      { label: t`Xoá`, icon: <IconTrash />, onSelect: async () => {
                        const ok = await confirm({ title: t`Xoá mục di sản này?`, description: t`Xoá cả ảnh và ghi âm kèm theo.`, confirmLabel: t`Xoá`, destructive: true });
                        if (!ok) return;
                        try { await deleteHeritageItem(i.id); await qc.invalidateQueries({ queryKey: ["heritage", clan.id] }); toast.success(t`Đã xoá`); }
                        catch (e) { toast.error(t`Không xoá được`, { description: (e as Error).message }); }
                      } },
                    ] : undefined}
                    label={t`Thao tác với ${i.title}`}>
                    <HeritageHubRow
                        tone={i.category === "custom" ? "green" : "rose"}
                        icon={(() => { const CategoryIcon = HERITAGE_CATEGORY_ICON[i.category]; return <CategoryIcon className="size-5" />; })()}
                        title={i.title}
                        lines={[
                          [HERITAGE_CATEGORY_LABEL[i.category], i.location_name].filter(Boolean).join(" · "),
                          [i.photo_count ? t`${i.photo_count} ảnh` : "", i.audio_count ? t`${i.audio_count} ghi âm` : "", i.video_count ? `${i.video_count} video` : "", i.people_count ? t`${i.people_count} người` : ""].filter(Boolean).join(" · "),
                        ]}
                      />
                  </ListItemRow>
                );
              })}
            </DividedList>
          )}

          {items && items.length > 0 && (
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
        </>
      )}
    </div>
  );
}

/**
 * Tab "Sổ tay Văn hoá" trong trang Di sản của họ — hiển thị nội dung
 * phong tục CHUNG của hệ thống (bảng custom_entries, chỉ bài published),
 * có phân trang. Bấm một bài mở trang Sổ tay.
 */
function SoTayTab({ search }: { search: string }) {
  const { data: entries, isLoading } = useQuery({
    queryKey: ["customs-embed"],
    queryFn: () => listCustomEntries({}),
    staleTime: 5 * 60 * 1000,
  });

  const PAGE_SIZE = 8;
  const [pageRaw, setPage] = useUrlState("sp", "");
  const q = unaccent(search.trim()).toLowerCase();
  const all = (entries ?? []).filter(
    (e) =>
      !q ||
      unaccent(`${e.title} ${e.short_description ?? ""}`)
        .toLowerCase()
        .includes(q),
  );
  const totalPages = Math.max(1, Math.ceil(all.length / PAGE_SIZE));
  const page = Math.min(Math.max(1, Number(pageRaw) || 1), totalPages);
  const paged = all.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        {t`Nội dung chung về phong tục – nghi lễ Việt Nam từ Sổ tay Văn hoá của hệ thống.`}{" "}
        <Link to="/so-tay" className="text-primary hover:underline">
          {t`Mở Sổ tay đầy đủ →`}
        </Link>
      </p>

      {isLoading && <p className="text-muted-foreground">{t`Đang tải…`}</p>}

      {!isLoading && all.length === 0 && (
        <EmptyState
          icon={<IconScroll className="h-10 w-10" />}
          title={q ? t`Không có bài nào khớp` : t`Sổ tay đang được biên soạn`}
          description={
            q ? t`Thử bỏ bớt từ khoá.` : t`Chưa có bài phong tục nào.`
          }
        />
      )}

      {all.length > 0 && (
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {paged.map((e) => (
            <CustomCard key={e.id} entry={e} />
          ))}
        </ul>
      )}

      {all.length > PAGE_SIZE && (
        <Pagination
          page={page}
          totalPages={totalPages}
          total={all.length}
          pageSize={PAGE_SIZE}
          unit={t`bài`}
          onPageChange={(p) => setPage(p <= 1 ? "" : String(p))}
        />
      )}
    </div>
  );
}
