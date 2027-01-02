import { DividedList } from "@/components/DividedList";
import { IconHelp, IconSliders, IconUpDown } from "@/components/icons";
import { PageHeader } from "@/components/PageHeader";
import { FilterGroup } from "@/components/form/FilterGroup";
import { FormSection } from "@/components/form/FormSection";
import { RichSelect } from "@/components/ui/rich-select";
import {
  TAB_BAR_IN_FRAME,
  TabFrame,
  UnderlineTabs,
} from "@/components/ui/underline-tabs";
import { useStageTop } from "@/hooks/useStageTop";
import { BacThangContent } from "@/pages/clan/BacThang";
import { RelationsContent } from "@/pages/clan/Relations";
import {
  useMutation,
  useQuery,
  useQueryClient,
  keepPreviousData,
} from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { useEffect, useState } from "react";

import { track } from "@/lib/analytics";
import { invalidateClanData } from "@/lib/cache";
import { ViewModeSelect } from "@/components/ViewModeSelect";
import { FilterableSelect } from "@/components/FilterableSelect";
import { PanelLink } from "@/components/panel/PanelLink";
import { FabGroup } from "@/components/FabGroup";
import {
  deletePersonsBulk,
  listMatchingPersonIds,
  previewDeletePersons,
  updatePersonsBranchBulk,
} from "@/lib/queries/persons";
import { BranchesSection } from "@/components/BranchesSection";
import { FilterDrawer } from "@/components/FilterDrawer";
import { useConfirm } from "@/components/ConfirmDialog";
import { useToast } from "@/components/Toast";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { SelectionBar } from "@/components/SelectionBar";

import {
  IconLayers,
  IconFileTree,
  IconGrid,
  IconList,
  IconPlus,
  IconSearch,
  IconSheet,
  IconTree,
  IconUsers,
} from "@/components/icons";
import { ContributeLinkPanel } from "@/components/community/ContributeLinkPanel";
import { CollapsibleFilters } from "@/components/CollapsibleFilters";
import { EmptyState } from "@/components/EmptyState";
import { PageGuide } from "@/components/PageGuide";
import { Pagination } from "@/components/Pagination";
import { PersonListRow, PersonGridCard } from "@/pages/clan/PersonListRow";
import { MemoryRoomCtaButton } from "@/components/MemoryRoomCta";
import { RefreshButton } from "@/components/RefreshButton";
import { SearchInput } from "@/components/SearchInput";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Select } from "@/components/ui/select";
import { useAuth } from "@/hooks/useAuth";
import { useUrlPatch } from "@/hooks/useUrlState";
import {
  canEditClan,
  effectiveRole,
  useClanContext,
} from "@/hooks/useClanContext";
import { listBranches } from "@/lib/queries/branches";
import {
  getCommunityInfoByPerson,
} from "@/lib/queries/community";
import { getClanStats } from "@/lib/queries/clan-stats";
import { queryKeys } from "@/lib/queries/keys";
import { savePersonNav } from "@/lib/personNav";
import { getSignedPhotoUrlMap, PHOTO_URL_STALE_MS } from "@/lib/photoUpload";
import {
  clanHasRoot,
  listPersons,
  type PersonRow,
} from "@/lib/queries/persons";
import {
  getRelativesIndex,
} from "@/lib/queries/relatives-index";
import { KinshipContent } from "@/pages/clan/Kinship";

import { t } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";
const PAGE_SIZE_OPTIONS = [15, 30, 50, 100];
const VIEW_KEY = "family-tree:people-view-mode";
type ViewMode = "list" | "grid";

function readViewMode(): ViewMode {
  try {
    return localStorage.getItem(VIEW_KEY) === "grid" ? "grid" : "list";
  } catch {
    return "list";
  }
}

export default function People() {
  const stageRootRef = useStageTop();
  const { clan } = useClanContext();
  const { user } = useAuth();
  const [sp, setParams] = useSearchParams();
  const [hasSelection, setHasSelection] = useState(false);
  const isMember = effectiveRole(clan) !== null;
  const requested = sp.get("view");
  const view =
    isMember &&
    (requested === "kinship" ||
      requested === "relations" ||
      requested === "ladder")
      ? requested
      : "people";
  const tabs = [
    { id: "people", label: t`Danh sách`, icon: <IconList /> },
    { id: "relations", label: t`Quan hệ`, icon: <IconTree /> },
    { id: "ladder", label: t`Bậc thang`, icon: <IconLayers /> },
    { id: "kinship", label: t`Xưng hô`, icon: <IconUsers /> },
  ];

  return (
    <div ref={stageRootRef} className="space-y-3">
      <PageHeader
        icon={<IconUsers className="h-7 w-7" />}
        title={t`Danh bạ`}
        description={t`Mọi người trong dòng họ: tìm, lọc, thêm mới.`}
        helpLink={<PageGuide page="people" tab={view} tabs={tabs} options={{ canEdit: canEditClan(clan), hasSelection }} row={{ className: "inline-flex items-center gap-1 text-sm text-primary hover:underline", content: <><IconHelp aria-hidden="true" className="size-4" />{t`Xem hướng dẫn`}</>, label: t`Mở hướng dẫn` }} />}
      />
      <TabFrame
        bar={
          isMember && (
            <UnderlineTabs
              ariaLabel={t`Danh bạ`}
              className={TAB_BAR_IN_FRAME}
              tabs={tabs}
              value={view}
              onChange={(id) => {
                if (id === view) return;
                const next = new URLSearchParams(sp);
                if (id === "people") next.delete("view");
                else next.set("view", id);
                setParams(next);
              }}
            />
          )
        }
      >
        {view === "relations" && <RelationsContent />}
        {view === "ladder" && <BacThangContent />}
        {view === "kinship" && (
          <KinshipContent clanId={clan.id} userId={user?.id ?? ""} />
        )}
        {view === "people" && (
          <PeopleList onSelectionChange={setHasSelection} />
        )}
      </TabFrame>
    </div>
  );
}

function PeopleList({
  onSelectionChange,
}: {
  onSelectionChange: (hasSelection: boolean) => void;
}) {
  const { clan } = useClanContext();
  const { user } = useAuth();
  const userId = user?.id ?? "";

  // Filters / paging live in the URL so Back from a person detail
  // restores the search + filters instead of resetting them. See
  // useUrlState.ts. A single action that also resets the page writes
  // both params in one patch() call to avoid clobbering.
  const [sp] = useSearchParams();
  const patch = useUrlPatch();
  const page = Math.max(1, Number(sp.get("page")) || 1);
  const pageSize = Math.max(1, Number(sp.get("ps")) || 15);
  const debounced = sp.get("q") ?? "";
  const branchId = sp.get("branch") ?? "";
  const generation = sp.get("gen") ?? "";
  const sortRaw = sp.get("sort") ?? "generation";
  const sort: "name" | "generation" | "birth" =
    sortRaw === "name" || sortRaw === "birth" ? sortRaw : "generation";
  const isMember = effectiveRole(clan) !== null;

  const setPage = (n: number) => patch({ page: n <= 1 ? null : String(n) });
  const setPageSize = (n: number) =>
    patch({ ps: String(n), page: null });
  const setBranchId = (v: string) => patch({ branch: v || null, page: null });
  const setGeneration = (v: string) => patch({ gen: v || null, page: null });
  const setSort = (v: "name" | "generation" | "birth") =>
    patch({ sort: v === "generation" ? null : v, page: null });

  // The text box keeps its own live value (seeded from the URL); only
  // the debounced value is pushed to the URL + used for the query.
  const [search, setSearch] = useState(debounced);
  const [viewMode, setViewMode] = useState<ViewMode>(() => readViewMode());
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const hasSelection = selected.size > 0;
  useEffect(() => {
    onSelectionChange(hasSelection);
    return () => onSelectionChange(false);
  }, [hasSelection, onSelectionChange]);
  const [bulkBranch, setBulkBranch] = useState<string>("");
  const [branchOpen, setBranchOpen] = useState(false);

  // Persist viewMode globally — same preference across clans.
  useEffect(() => {
    try {
      localStorage.setItem(VIEW_KEY, viewMode);
    } catch {
      // private mode — ignore
    }
  }, [viewMode]);

  // Debounce search input → URL. Skip the initial run (search === URL
  // value) so a Back that restored ?page=2 isn't reset to page 1.
  useEffect(() => {
    const h = setTimeout(() => {
      if (search !== debounced) patch({ q: search || null, page: null });
    }, 300);
    return () => clearTimeout(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  // Drop the selection when the *result set* changes (different
  // filter / sort). Page changes preserve the selection now that the
  // toolbar shows "Đã chọn N/total" + an explicit "Chọn tất cả X kết
  // quả" action, so cross-page selection is intentional and visible.
  useEffect(() => {
    setSelected(new Set());
  }, [debounced, branchId, generation, sort]);

  // Đo lượt dùng tìm kiếm danh bạ (khi từ khoá đủ dài, sau debounce).
  useEffect(() => {
    if (debounced.trim().length >= 2) track("people_searched");
  }, [debounced]);

  const qc = useQueryClient();
  const confirm = useConfirm();
  const toast = useToast();
  const bulkChangeBranchM = useMutation({
    mutationFn: () =>
      updatePersonsBranchBulk(
        [...selected],
        bulkBranch === "" ? null : bulkBranch,
      ),
    onSuccess: async (res) => {
      await invalidateClanData(qc, clan.id);
      const branchName =
        bulkBranch === ""
          ? t`không có chi`
          : (branches?.find((b) => b.id === bulkBranch)?.name ?? "");
      toast.success(t`Đã đổi chi cho ${res.updated} người`, {
        description: t`Mới: ${branchName}`,
      });
      setSelected(new Set());
      setBranchOpen(false);
    },
    onError: (e) =>
      toast.error(t`Không đổi được chi`, { description: (e as Error).message }),
  });
  // Pull every id matching the current filter (across pages) so the
  // user can bulk-select past the current visible window. Lazy: only
  // fires when the user clicks "Chọn tất cả N kết quả".
  const selectAllMatchingM = useMutation({
    mutationFn: () =>
      listMatchingPersonIds(clan.id, {
        search: debounced,
        branchId: branchId || null,
        generation: generation ? Number(generation) : null,
        source,
      }),
    onSuccess: (ids) => {
      setSelected(new Set(ids));
      toast.success(t`Đã chọn ${ids.length} người khớp bộ lọc`);
    },
    onError: (e) =>
      toast.error(t`Không chọn được`, { description: (e as Error).message }),
  });

  const [deleteProgress, setDeleteProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const bulkDeleteM = useMutation({
    mutationFn: async (ids: string[]) => {
      setDeleteProgress({ done: 0, total: ids.length });
      try {
        return await deletePersonsBulk(clan.id, ids, {
          onProgress: (done, total) => setDeleteProgress({ done, total }),
        });
      } finally {
        setDeleteProgress(null);
      }
    },
    onSuccess: async (res) => {
      await invalidateClanData(qc, clan.id);
      toast.success(t`Đã xoá ${res.deleted} người`, {
        description: t`Có thể khôi phục từ nhật ký.`,
      });
      setSelected(new Set());
    },
    onError: (e) =>
      toast.error(t`Không xoá được`, { description: (e as Error).message }),
  });

  async function deleteWithPreview(ids: string[], names: string) {
    let impact = "";
    let severe = false;
    try {
      const p = await previewDeletePersons(clan.id, ids);
      const lines: string[] = [];
      if (p.includes_root) { severe = true; lines.push(t`Trong nhóm có Thuỷ tổ: cây sẽ không vẽ được cho tới khi đặt Thuỷ tổ mới.`); }
      if (p.orphaned_children > 0) lines.push(t`${p.orphaned_children} người ở lại sẽ mất cha mẹ trên cây (con của ${p.parents_with_children_left} người trong nhóm xoá).`);
      impact = lines.join(" ");
    } catch { /* vẫn cho xoá nếu không xem trước được */ }
    const ok = await confirm({ title: severe ? t`Xoá ${names}, gồm cả Thuỷ tổ?` : t`Xoá ${names}?`, description: `${impact ? impact + " " : ""}${t`Mỗi người được xoá mềm và có thể khôi phục từ Nhật ký trong 30 ngày.`}`, confirmLabel: t`Xoá`, destructive: true });
    if (ok) bulkDeleteM.mutate(ids);
  }

  function toggleSelected(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }


  // Non-members of a public clan read through the masked view; everyone
  // else (admin/editor/viewer + platform admin) reads the raw table.
  const source =
    effectiveRole(clan) === null ? "persons_public_safe" : "persons";

  const params = {
    page,
    pageSize,
    search: debounced,
    branchId: branchId || null,
    generation: generation ? Number(generation) : null,
    sort,
    source,
  } as const;

  const { data, isFetching } = useQuery({
    queryKey: queryKeys.persons(clan.id, userId, params),
    queryFn: () => listPersons(clan.id, params),
    enabled: !!userId,
    placeholderData: keepPreviousData,
  });

  // Ghi thứ tự đang xem để trang chi tiết có nút "Người trước / Người sau".
  useEffect(() => {
    if (!data) return;
    const { page: _p, ...rest } = params;
    savePersonNav({
      clanId: clan.id,
      params: rest,
      ids: data.rows.map((r) => r.id),
      pageLo: data.page,
      pageHi: data.page,
      total: data.total,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  // Branches list for filter dropdown
  const { data: branches } = useQuery({
    queryKey: queryKeys.branches(clan.id, userId),
    queryFn: () => listBranches(clan.id),
    enabled: !!userId,
  });

  // Stats — used to know max_generation so we can offer 1..N in the filter
  const { data: stats } = useQuery({
    queryKey: queryKeys.clanStats(clan.id, userId),
    queryFn: () => getClanStats(clan.id),
    enabled: !!userId,
  });
  const maxGen = stats?.max_generation ?? null;

  // Chưa có Thuỷ tổ thì cây không biết bắt đầu từ ai → nhắc người trong họ.
  const { data: hasRoot } = useQuery({
    queryKey: ["persons", clan.id, "has-root"],
    queryFn: () => clanHasRoot(clan.id),
    enabled: !!userId && effectiveRole(clan) !== null,
    staleTime: 60_000,
  });

  // Clan-wide relatives lookup (father / mother / spouses by id).
  // Only members + platform admin should see relatives; non-members of a
  // public clan get hidden relatives because the query reads `persons`
  // (RLS will already block them). Skip the call entirely for guests.
  const { data: relatives } = useQuery({
    queryKey: queryKeys.relativesIndex(clan.id, userId),
    queryFn: () => getRelativesIndex(clan.id),
    enabled: !!userId && source === "persons",
  });

  // Batch-resolve signed URLs for the photos visible on this page.
  // Keyed by the sorted set of paths so re-renders share the cache.
  const photoPaths = [
    ...new Set(
      (data?.rows ?? [])
        .map((p) => p.photo_path)
        .filter((p): p is string => !!p),
    ),
  ].sort();
  const { data: photoUrls } = useQuery({
    queryKey: ["signed-photos-batch", clan.id, photoPaths],
    queryFn: () => getSignedPhotoUrlMap(photoPaths),
    enabled: photoPaths.length > 0,
    staleTime: PHOTO_URL_STALE_MS,
  });

  // Đóng góp cộng đồng theo từng người — admin đọc lướt ngay ở Danh bạ rồi mở hồ sơ để cập nhật.
  const { data: communityInfo } = useQuery({
    queryKey: ["community-info-by-person", clan.id, userId],
    queryFn: () => getCommunityInfoByPerson(clan.id),
    enabled: !!userId && isMember && clan.kind !== "historical",
    staleTime: 60_000,
  });
  const [invitePerson, setInvitePerson] = useState<PersonRow | null>(null);
  const total = data?.total ?? 0;
  const missingRoot = hasRoot === false && total > 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const canEdit = canEditClan(clan);

  // Nút nổi "Thêm" (không chiếm chỗ trong trang). Các thao tác khác nằm trong ngăn kéo Tuỳ chọn của ô tìm.
  const actionButtons = (
    <>
      {canEdit && (
        <FabGroup
          label={t`Thêm`}
          variant="card"
          actions={[
            {
              label: t`Thêm người`,
              icon: <IconPlus />,
              to: `/clans/${clan.id}/people/new`,
              panel: { id: "person-new" },
              testId: "add-person-link",
            },
            {
              label: t`Nhập từ Excel`,
              icon: <IconSheet />,
              to: `/clans/${clan.id}/import`,
            },
            {
              label: t`Nhập từ GEDCOM`,
              icon: <IconFileTree />,
              to: `/clans/${clan.id}/import-gedcom`,
            },
          ]}
        />
      )}
    </>
  );

  return (
    <div className="space-y-3">
      {isMember && missingRoot && (
        <Callout tone="info">
          <div>
            <Trans>
              <strong>Dòng họ chưa có Thuỷ tổ.</strong> Cần nhập Thuỷ tổ (đời
              đầu tiên) thì cây gia phả mới vẽ đúng.
            </Trans>{" "}
            {canEdit
              ? t`Thêm người mới và đánh dấu là Thuỷ tổ, hoặc sửa một người đã có.`
              : t`Nhờ quản trị viên hoặc người biên tập của dòng họ bổ sung.`}
            {canEdit && (
              <>
                {" "}
                <PanelLink
                  to={`/clans/${clan.id}/people/new`}
                  panel="person-new"
                  className="font-medium text-primary hover:underline"
                >
                  {t`Thêm Thuỷ tổ`}
                </PanelLink>
              </>
            )}
          </div>
        </Callout>
      )}

      {/* Hàng tìm kiếm (icon Tuỳ chọn + làm mới trong ô); kiểu xem nằm trong ngăn kéo Tuỳ chọn như mọi màn. */}
      <CollapsibleFilters
        toggleClassName="!h-11 !w-11"
        onReset={() => {
          setSearch("");
          patch({ q: null, page: null });
          setBranchId("");
          setGeneration("");
          setSort("generation");
        }}
        search={(toggle) => (
          <SearchInput
            label={t`Tìm theo tên`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t`Tìm tên, nơi sinh…`}
            rightSlot={
              <>
                <RefreshButton
                  clanId={clan.id}
                  cachedVersion={clan.data_version}
                  compact
                  className="h-11 w-11 border-0 bg-transparent hover:bg-hover"
                />
                {toggle}
              </>
            }
          />
        )}
        activeCount={
          (branchId ? 1 : 0) +
          (generation ? 1 : 0) +
          (sort !== "generation" ? 1 : 0)
        }
      >
        {() => (
          <>
            <ViewModeSelect
              value={viewMode}
              onChange={setViewMode}
              options={[
                { value: "list", label: t`Danh sách` },
                { value: "grid", label: t`Thẻ` },
              ]}
            />
            <FilterGroup title={t`Lọc`} icon={<IconSliders />} subtitle={t`Chọn ai được hiện trong danh sách.`}>
            <FilterableSelect
              icon={<IconGrid />}
              value={branchId}
              onChange={setBranchId}
              aria-label={t`Lọc theo chi`}
              options={(branches ?? []).map((b) => ({
                value: b.id,
                label: b.name,
              }))}
              emptyLabel={t`Tất cả chi`}
              filterLabel={t`Lọc theo chi`}
            />
            <Select
              icon={<IconUsers />}
              value={generation}
              onChange={(e) => setGeneration(e.target.value)}
              aria-label={t`Lọc theo đời`}
              className="w-full disabled:opacity-50"
              disabled={!maxGen}
            >
              <option value="">{t`Tất cả đời`}</option>
              {maxGen
                ? Array.from({ length: maxGen }, (_, i) => i + 1).map((g) => (
                    <option key={g} value={g}>
                      <Trans>Đời {g - clan.generation_offset}</Trans>
                    </option>
                  ))
                : null}
            </Select>
            </FilterGroup>
            <FilterGroup title={t`Sắp xếp`} icon={<IconUpDown />} subtitle={t`Chọn thứ tự danh sách.`}>
            <Select
              icon={<IconList />}
              value={sort}
              onChange={(e) => setSort(e.target.value as typeof sort)}
              aria-label={t`Sắp xếp`}
              className="w-full"
            >
              <option value="generation">{t`Đời`}</option>
              <option value="name">{t`Tên`}</option>
              <option value="birth">{t`Năm sinh`}</option>
            </Select>
            </FilterGroup>
            {isMember && <MemoryRoomCtaButton clanId={clan.id} />}
            <PageGuide dialogOnly page="people" tab="people" tabs={[{ id: "people", label: t`Danh sách` }]} options={{ canEdit, hasSelection }} />
          </>
        )}
        </CollapsibleFilters>
      {canEdit && actionButtons}
      {!canEdit && data && data.rows.length > 0 && <div className="font-semibold text-muted-foreground">{total} {t`người`}</div>}

      {/* Results — guard against the (rare but real) state where the
      query is briefly disabled (e.g. while a sibling useAuth() is
      still settling), so `data` is undefined and `isLoading` is
      false at the same time. */}
      <FilterDrawer
        open={branchOpen}
        onClose={() => setBranchOpen(false)}
        title={t`Chi họ`} subtitle={t`Chọn chi muốn xem.`}
        footer={
          <Button
            type="button"
            onClick={() => bulkChangeBranchM.mutate()}
            disabled={bulkChangeBranchM.isPending || selected.size === 0}
          >
            <IconTree className="h-4 w-4 mr-1.5" />
            {bulkChangeBranchM.isPending
              ? t`Đang đổi…`
              : t`Đổi chi cho ${selected.size} người`}
          </Button>
        }
      >
        <FormSection title={t`Đặt chi cho ${selected.size} người đã chọn`} icon={<IconTree />} subtitle={t`Chọn chi rồi bấm nút bên dưới.`}>
          <RichSelect
            variant="row"
            searchable
            icon={<IconGrid />}
            id="bulk-branch"
            label={t`Chi áp cho lựa chọn`}
            ariaLabel={t`Chi áp cho lựa chọn`}
            value={bulkBranch}
            onChange={setBulkBranch}
            options={[{ value: "", label: t`(không có chi)` }, ...(branches ?? []).map((b) => ({ value: b.id, label: b.name }))]}
          />
        </FormSection>
        <BranchesSection clanId={clan.id} canEdit={canEdit} />
      </FilterDrawer>
      {(bulkChangeBranchM.error || bulkDeleteM.error) && (
        <Alert variant="destructive">
          <AlertDescription>
            {((bulkChangeBranchM.error ?? bulkDeleteM.error) as Error).message}
          </AlertDescription>
        </Alert>
      )}

      {!data ? (
        <div className="rounded-xl border bg-card shadow-sm p-4">
          <p className="text-muted-foreground">{t`Đang tải…`}</p>
        </div>
      ) : data.rows.length === 0 ? (
        debounced || branchId || generation ? (
          <EmptyState
            icon={<IconSearch className="h-10 w-10" />}
            title={t`Không khớp bộ lọc`}
            description={t`Thử xoá bộ lọc để xem lại danh sách.`}
            primary={{
              label: t`Xoá bộ lọc`,
              onClick: () => {
                setSearch("");
                patch({ q: null, branch: null, gen: null, sort: null, page: null });
              },
            }}
          />
        ) : (
          <EmptyState
            icon={<IconUsers className="h-10 w-10" />}
            title={t`Chưa có ai`}
            description={t`Thêm người đầu tiên vào gia phả.`}
            primary={
              canEdit
                ? {
                    label: t`Thêm người`,
                    to: `/clans/${clan.id}/people/new`,
                    panel: { id: "person-new" as const },
                    icon: <IconPlus className="h-4 w-4 mr-1.5" />,
                  }
                : null
            }
            secondary={
              canEdit
                ? {
                    label: t`Nhập từ Excel`,
                    to: `/clans/${clan.id}/import`,
                    icon: <IconSheet className="h-4 w-4 mr-1.5" />,
                  }
                : null
            }
          />
        )
      ) : viewMode === "list" ? (
        <DividedList as="ul" inset="icon" className={canEdit ? "border shadow-sm [&>*+*]:before:left-[94px]" : "border shadow-sm"}>
          {data.rows.map((p) => (
            <PersonListRow
              key={p.id}
              person={p}
              clanId={clan.id}
              clanName={clan.name}
              genOffset={clan.generation_offset}
              canCreateQr={effectiveRole(clan) !== null}
              showKhoe={isMember}
              relatives={relatives}
              photoUrl={
                p.photo_path ? (photoUrls?.get(p.photo_path) ?? null) : null
              }
              selectable={canEdit}
              selected={selected.has(p.id)}
              onToggleSelect={() => toggleSelected(p.id)}
              canCopy={canEdit}
              community={communityInfo?.get(p.id)}
              showPending={canEdit}
              onInvite={isMember && clan.kind !== "historical" && !p.is_living && personFacts(p).some((fact) => !fact.done) ? setInvitePerson : undefined}
              onDelete={canEdit ? (person) => { void deleteWithPreview([person.id], person.full_name); } : undefined}
              onBranch={canEdit ? (person) => { setSelected(new Set([person.id])); setBulkBranch(person.branch_id ?? ""); setBranchOpen(true); } : undefined}
            />
          ))}
        </DividedList>
      ) : (
        <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {data.rows.map((p) => (
            <PersonGridCard
              key={p.id}
              person={p}
              clanId={clan.id}
              clanName={clan.name}
              canCreateQr={isMember}
              genOffset={clan.generation_offset}
              relatives={relatives}
              photoUrl={
                p.photo_path ? (photoUrls?.get(p.photo_path) ?? null) : null
              }
              selectable={canEdit}
              selected={selected.has(p.id)}
              onToggleSelect={() => toggleSelected(p.id)}
              canCopy={canEdit}
              canRelate={isMember}
              community={communityInfo?.get(p.id)}
              showPending={canEdit}
              onInvite={isMember && clan.kind !== "historical" && !p.is_living && personFacts(p).some((fact) => !fact.done) ? setInvitePerson : undefined}
              onDelete={canEdit ? (person) => { void deleteWithPreview([person.id], person.full_name); } : undefined}
              onBranch={canEdit ? (person) => { setSelected(new Set([person.id])); setBulkBranch(person.branch_id ?? ""); setBranchOpen(true); } : undefined}
            />
          ))}
        </ul>
      )}

      <Pagination
        page={page}
        totalPages={totalPages}
        total={total}
        pageSize={pageSize}
        isFetching={isFetching}
        onPageChange={setPage}
        pageSizeOptions={PAGE_SIZE_OPTIONS}
        onPageSizeChange={setPageSize}
      />
      {canEdit && selected.size > 0 && <SelectionBar count={selected.size} total={total} onSelectAll={() => selectAllMatchingM.mutate()} onClear={() => setSelected(new Set())} onBranch={() => setBranchOpen(true)} onDelete={() => { void deleteWithPreview([...selected], t`${selected.size} người`); }} deleting={bulkDeleteM.isPending} progress={deleteProgress ? t`Đang xoá ${deleteProgress.done} / ${deleteProgress.total}` : undefined} />}
      {invitePerson && (
        <ContributeLinkPanel
          open
          onClose={() => setInvitePerson(null)}
          clanId={clan.id}
          clanName={clan.name}
          personId={invitePerson.id}
          personName={invitePerson.full_name}
          invite={{
            variants: ["hoso", "chung"],
            context: {
              personYears: [
                invitePerson.birth_date?.slice(0, 4) ?? "?",
                invitePerson.death_date?.slice(0, 4) ?? "?",
              ].join(" – "),
              facts: [
                ...personFacts(invitePerson),
                {
                  label: t`Một kỷ niệm về cụ`,
                  done: (communityInfo?.get(invitePerson.id)?.total ?? 0) > 0,
                },
              ],
            },
          }}
        />
      )}
    </div>
  );
}

function personFacts(p: PersonRow): { label: string; done: boolean }[] {
  return [
    { label: t`Năm sinh`, done: !!p.birth_date },
    { label: t`Năm mất`, done: !!p.death_date },
    { label: t`Ngày giỗ (âm lịch)`, done: !!p.death_anniv_lunar_day },
    ...(p.birth_place === undefined ? [] : [{ label: t`Quê quán`, done: !!p.birth_place }]),
    { label: t`Nơi an táng`, done: !!p.burial_place },
  ];
}

// ---------------------------------------------------------------------------

