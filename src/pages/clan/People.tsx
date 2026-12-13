import { PersonRoleChip, PersonRoleChips } from "@/components/PersonRoleChip";
import { rootRoleText } from "@/lib/personRoleText";
import { formatDate, formatDateTime, formatRelative } from "@/lib/formatDate";
import {
  useMutation,
  useQuery,
  useQueryClient,
  keepPreviousData,
} from "@tanstack/react-query";
import { Callout } from "@/components/ui/callout";
import { Link, useSearchParams } from "react-router-dom";
import { useEffect, useState } from "react";

import { track } from "@/lib/analytics";
import { invalidateClanData } from "@/lib/cache";
import { displayGen } from "@/lib/displayGeneration";
import { ViewModeSelect } from "@/components/ViewModeSelect";
import { FilterableSelect } from "@/components/FilterableSelect";
import { PanelLink } from "@/components/panel/PanelLink";
import { usePanel } from "@/components/panel/usePanel";
import { FabGroup } from "@/components/FabGroup";
import { RecordDates } from "@/components/RecordDates";
import {
  deletePersonsBulk,
  listMatchingPersonIds,
  previewDeletePersons,
  updatePersonsBranchBulk,
} from "@/lib/queries/persons";
import { BranchesSection } from "@/components/BranchesSection";
import { AddressPicker } from "@/components/AddressPicker";
import { EMPTY_PERSON_ADDRESS } from "@/components/PersonAddressCard";
import { FilterDrawer } from "@/components/FilterDrawer";
import { Input } from "@/components/ui/input";
import {
  savePersonAddressesBulk,
  type PersonAddressInput,
} from "@/lib/queries/personAddresses";
import { useConfirm } from "@/components/ConfirmDialog";
import { useToast } from "@/components/Toast";
import { Alert, AlertDescription } from "@/components/ui/alert";

import {
  IconBook,
  IconClock,
  IconLayers,
  IconMale,
  IconFemale,
  IconCake,
  IconStar,
  IconSend,
  IconCopy,
  IconFileTree,
  IconGrid,
  IconList,
  IconMapPin,
  IconPlus,
  IconSearch,
  IconSheet,
  IconTrash,
  IconTree,
  IconUsers,
  IconX,
} from "@/components/icons";
import { Chip } from "@/components/Chip";
import { ContributeLinkPanel } from "@/components/community/ContributeLinkPanel";
import { CollapsibleFilters } from "@/components/CollapsibleFilters";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { PersonAvatar } from "@/components/PersonAvatar";
import { MemoryRoomCtaButton } from "@/components/MemoryRoomCta";
import { RefreshButton } from "@/components/RefreshButton";
import { SearchInput } from "@/components/SearchInput";
import { Button } from "@/components/ui/button";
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
  type PersonCommunityInfo,
} from "@/lib/queries/community";
import { getClanStats } from "@/lib/queries/clan-stats";
import { queryKeys } from "@/lib/queries/keys";
import { savePersonNav } from "@/lib/personNav";
import { getClanCompletion, type ClanCompletion } from "@/lib/queries/todo";
import { getSignedPhotoUrlMap, PHOTO_URL_STALE_MS } from "@/lib/photoUpload";
import {
  clanHasRoot,
  listPersons,
  type PersonRow,
} from "@/lib/queries/persons";
import {
  getRelativesIndex,
  type RelativesIndex,
} from "@/lib/queries/relatives-index";
import { KinshipContent } from "@/pages/clan/Kinship";
import { KhoeButton } from "@/components/KhoeButton";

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
  // Chế độ xem: "people" (danh bạ) | "kinship" (tra cứu xưng hô). Lưu ở
  // URL (?view=kinship) — route cũ /kinship redirect sang đây. Xưng hô
  // cần biết quan hệ nên chỉ mở cho thành viên.
  const isMember = effectiveRole(clan) !== null;
  const view: "people" | "kinship" =
    isMember && sp.get("view") === "kinship" ? "kinship" : "people";

  const setPage = (n: number) => patch({ page: n <= 1 ? null : String(n) });
  const setPageSize = (n: number) =>
    patch({ ps: n === 50 ? null : String(n), page: null });
  const setBranchId = (v: string) => patch({ branch: v || null, page: null });
  const setGeneration = (v: string) => patch({ gen: v || null, page: null });
  const setSort = (v: "name" | "generation" | "birth") =>
    patch({ sort: v === "generation" ? null : v, page: null });

  // The text box keeps its own live value (seeded from the URL); only
  // the debounced value is pushed to the URL + used for the query.
  const [search, setSearch] = useState(debounced);
  const [viewMode, setViewMode] = useState<ViewMode>(() => readViewMode());
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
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

  // Đặt cùng một nơi ở cho nhiều người (cả nhà ở chung) → hiện trên Bản đồ.
  const [addrOpen, setAddrOpen] = useState(false);
  const [bulkAddr, setBulkAddr] =
    useState<PersonAddressInput>(EMPTY_PERSON_ADDRESS);
  const bulkAddressM = useMutation({
    mutationFn: () => savePersonAddressesBulk([...selected], bulkAddr),
    onSuccess: async (n) => {
      await invalidateClanData(qc, clan.id);
      toast.success(
        bulkAddr.province_code || bulkAddr.ward_code || bulkAddr.street_detail
          ? t`Đã đặt nơi ở cho ${n} người`
          : t`Đã xoá nơi ở của ${n} người`,
        { description: t`Bản đồ sẽ cập nhật ngay.` },
      );
      setAddrOpen(false);
      setBulkAddr(EMPTY_PERSON_ADDRESS);
      setSelected(new Set());
    },
    onError: (e) =>
      toast.error(t`Không lưu được nơi ở`, {
        description: (e as Error).message,
      }),
  });

  const [deleteProgress, setDeleteProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const bulkDeleteM = useMutation({
    mutationFn: async () => {
      setDeleteProgress({ done: 0, total: selected.size });
      try {
        return await deletePersonsBulk(clan.id, [...selected], {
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

  function toggleSelected(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  function toggleAllOnPage(rows: PersonRow[] | undefined, on: boolean) {
    if (!rows) return;
    setSelected((prev) => {
      const next = new Set(prev);
      for (const r of rows) {
        if (on) next.add(r.id);
        else next.delete(r.id);
      }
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

  // Member-only RPC; skip for non-members of public clans to avoid
  // a 403 in the console (they don't see the strip anyway).
  const { data: completion } = useQuery({
    queryKey: queryKeys.clanCompletion(clan.id, userId),
    queryFn: () => getClanCompletion(clan.id),
    enabled: !!userId && effectiveRole(clan) !== null,
    staleTime: 60_000,
  });

  // Chưa có Thuỷ tổ thì cây không biết bắt đầu từ ai → nhắc người trong họ.
  const { data: hasRoot } = useQuery({
    queryKey: ["persons", clan.id, "has-root"],
    queryFn: () => clanHasRoot(clan.id),
    enabled: !!userId && effectiveRole(clan) !== null,
    staleTime: 60_000,
  });
  const missingRoot = hasRoot === false && (completion?.total ?? 0) > 0;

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
  const pendingCommunity = communityInfo
    ? [...communityInfo.values()].reduce((n, i) => n + i.pending, 0)
    : 0;

  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const canEdit = canEditClan(clan);
  const { open: openPanel } = usePanel();

  // Nút nổi "Thêm" (không chiếm chỗ trong trang). Các thao tác khác nằm trong ngăn kéo Tuỳ chọn của ô tìm.
  const actionButtons = (
    <>
      {canEdit && (
        <FabGroup
          label={t`Thêm`}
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
      {/* Header row — title + icon refresh + add + import buttons.
          All wrap onto a second line on viewports too narrow for
          one row. h-10 across so they line up. */}
      <PageHeader
        icon={<IconUsers className="h-7 w-7" />}
        title={t`Danh bạ`}
        description={
          view === "kinship" ? (
            t`Chọn hai người trong họ để xem cách xưng hô theo truyền thống Việt.`
          ) : (
            <span className="max-sm:hidden">{t`Danh sách thành viên với lọc, tìm kiếm và import hàng loạt.`}</span>
          )
        }
      />

      {/* Tiến độ hồ sơ. Tra cứu xưng hô nằm trong ngăn kéo (phễu) của ô tìm kiếm. */}
      {isMember &&
        view === "people" &&
        completion &&
        completion.total > 0 &&
        completion.percent !== null && (
          <CompactCompletion clanId={clan.id} completion={completion} />
        )}

      {/* Có đóng góp cộng đồng chờ duyệt → nhắc admin ngay ở Danh bạ. */}
      {canEdit && view === "people" && pendingCommunity > 0 && (
        <Link
          to={`/clans/${clan.id}/dong-gop?tt=pending`}
          className="flex min-h-11 items-center gap-2 rounded-xl border bg-card px-3 text-sm shadow-sm hover:border-primary"
        >
          <IconClock className="h-4 w-4 shrink-0 text-primary" />
          {t`${pendingCommunity} đóng góp nội dung đang chờ duyệt — xem và đưa vào gia phả →`}
        </Link>
      )}

      {isMember && view === "people" && missingRoot && (
        <Alert>
          <AlertDescription>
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
          </AlertDescription>
        </Alert>
      )}

      {view === "kinship" ? (
        <>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="-ml-2"
            onClick={() => patch({ view: null })}
          >
            {t`← Về danh bạ`}
          </Button>
          <KinshipContent clanId={clan.id} userId={userId} />
        </>
      ) : (
        <>
          {/* Hàng tìm kiếm (icon Tuỳ chọn + làm mới trong ô); kiểu xem nằm trong ngăn kéo Tuỳ chọn như mọi màn. */}
          <CollapsibleFilters
            onReset={() => {
              setBranchId("");
              setGeneration("");
              setSort("generation");
            }}
            search={(toggle) => (
              <SearchInput
                label={t`Tìm theo tên`}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t`Tìm theo tên, biệt danh, nơi sinh, tiểu sử…`}
                className="pr-[4.75rem]"
                rightSlot={
                  <>
                    <RefreshButton
                      clanId={clan.id}
                      cachedVersion={clan.data_version}
                      compact
                      className="h-8 w-8 border-0 bg-transparent hover:bg-muted"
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
            {(close) => (
              <div className="flex flex-col gap-3">
                <ViewModeSelect
                  value={viewMode}
                  onChange={setViewMode}
                  options={[
                    { value: "list", label: t`Danh sách` },
                    { value: "grid", label: t`Thẻ` },
                  ]}
                />
                {isMember && (
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 w-full justify-start"
                    onClick={() => patch({ view: "kinship" })}
                  >
                    <IconUsers className="mr-2 h-4 w-4" /> {t`Tra cứu xưng hô`}
                  </Button>
                )}
                {isMember && (
                  <Button
                    asChild
                    variant="outline"
                    className="h-11 w-full justify-start"
                  >
                    <Link to={`/clans/${clan.id}/relations`}>
                      <IconTree className="mr-2 h-4 w-4" /> {t`Tra cứu quan hệ`}
                    </Link>
                  </Button>
                )}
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
                    ? Array.from({ length: maxGen }, (_, i) => i + 1).map(
                        (g) => (
                          <option key={g} value={g}>
                            <Trans>Đời {g - clan.generation_offset}</Trans>
                          </option>
                        ),
                      )
                    : null}
                </Select>
                <Select
                  icon={<IconList />}
                  value={sort}
                  onChange={(e) => setSort(e.target.value as typeof sort)}
                  aria-label={t`Sắp xếp`}
                  className="w-full"
                >
                  <option value="generation">{t`Sắp: Đời`}</option>
                  <option value="name">{t`Sắp: Tên`}</option>
                  <option value="birth">{t`Sắp: Năm sinh`}</option>
                </Select>
                {canEdit && (
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 w-full justify-start"
                    onClick={() => {
                      close();
                      openPanel("merge-persons");
                    }}
                  >
                    <IconCopy className="mr-2 h-4 w-4" /> {t`Gộp người trùng`}
                  </Button>
                )}
                {isMember && <MemoryRoomCtaButton clanId={clan.id} />}
              </div>
            )}
          </CollapsibleFilters>
          {actionButtons}

          {/* Results — guard against the (rare but real) state where the
          query is briefly disabled (e.g. while a sibling useAuth() is
          still settling), so `data` is undefined and `isLoading` is
          false at the same time. */}
          {/* Bulk-action toolbar — shows when ≥ 1 person is selected. */}
          {canEdit && selected.size > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-primary/5 px-3 py-2 text-sm">
              <span className="font-medium">
                {deleteProgress
                  ? t`Đang xoá ${deleteProgress.done} / ${deleteProgress.total} người…`
                  : `Đã chọn ${selected.size}${total > 0 ? ` / ${total}` : ""} người`}
              </span>
              {/* Chỉ icon cho gọn — nhãn nằm ở title / aria-label. */}
              <div className="flex items-center gap-1.5">
                <Button
                  size="icon-sm"
                  variant="ghost"
                  onClick={() => setBranchOpen(true)}
                  aria-label={t`Đổi chi / quản lý chi`}
                  title={t`Đổi chi / quản lý chi`}
                >
                  <IconGrid className="h-4 w-4" />
                </Button>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  onClick={() => setAddrOpen(true)}
                  aria-label={t`Đặt nơi ở`}
                  title={t`Đặt nơi ở`}
                >
                  <IconMapPin className="h-4 w-4" />
                </Button>
                <Button
                  size="icon-sm"
                  variant="destructive-ghost"
                  disabled={bulkDeleteM.isPending}
                  aria-label={t`Xoá`}
                  title={t`Xoá`}
                  onClick={async () => {
                    // Báo trước hậu quả: người còn lại mất cha mẹ trên cây, xoá cả Thuỷ tổ…
                    let impact = "";
                    let severe = false;
                    try {
                      const p = await previewDeletePersons(clan.id, [
                        ...selected,
                      ]);
                      const lines: string[] = [];
                      if (p.includes_root) {
                        severe = true;
                        lines.push(
                          t`Trong nhóm có Thuỷ tổ: cây sẽ không vẽ được cho tới khi đặt Thuỷ tổ mới.`,
                        );
                      }
                      if (p.orphaned_children > 0) {
                        lines.push(
                          t`${p.orphaned_children} người ở lại sẽ mất cha mẹ trên cây (con của ${p.parents_with_children_left} người trong nhóm xoá).`,
                        );
                      }
                      impact = lines.join(" ");
                    } catch {
                      /* không xem trước được thì vẫn cho xoá, chỉ thiếu phần cảnh báo */
                    }
                    const ok = await confirm({
                      title: severe
                        ? t`Xoá ${selected.size} người, gồm cả Thuỷ tổ?`
                        : t`Xoá ${selected.size} người?`,
                      description: `${impact ? impact + " " : ""}${t`Mỗi người được xoá mềm và có thể khôi phục từ Nhật ký trong 30 ngày.`}`,
                      confirmLabel: t`Xoá`,
                      destructive: true,
                    });
                    if (ok) bulkDeleteM.mutate();
                  }}
                >
                  <IconTrash className="h-4 w-4" />
                </Button>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  onClick={() => setSelected(new Set())}
                  aria-label={t`Bỏ chọn`}
                  title={t`Bỏ chọn`}
                >
                  <IconX className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
          <FilterDrawer
            open={branchOpen}
            onClose={() => setBranchOpen(false)}
            title={t`Chi họ`}
          >
            <section className="space-y-2">
              <h3 className="text-sm font-semibold">
                <Trans>Đặt chi cho {selected.size} người đã chọn</Trans>
              </h3>
              <FilterableSelect
                icon={<IconGrid />}
                value={bulkBranch}
                onChange={setBulkBranch}
                aria-label={t`Chi áp cho lựa chọn`}
                options={(branches ?? []).map((b) => ({
                  value: b.id,
                  label: b.name,
                }))}
                emptyLabel={t`(không có chi)`}
                filterLabel={t`Chi áp cho lựa chọn`}
              />
              <Button
                type="button"
                className="w-full"
                onClick={() => bulkChangeBranchM.mutate()}
                disabled={bulkChangeBranchM.isPending || selected.size === 0}
              >
                <IconTree className="h-4 w-4 mr-1.5" />
                {bulkChangeBranchM.isPending
                  ? t`Đang đổi…`
                  : t`Đổi chi cho ${selected.size} người`}
              </Button>
            </section>
            <section className="space-y-2 border-t pt-4">
              <h3 className="text-sm font-semibold">{t`Quản lý chi`}</h3>
              <BranchesSection clanId={clan.id} canEdit={canEdit} />
            </section>
          </FilterDrawer>
          <FilterDrawer
            open={addrOpen}
            onClose={() => setAddrOpen(false)}
            title={t`Nơi ở cho ${selected.size} người`}
            onReset={() => setBulkAddr(EMPTY_PERSON_ADDRESS)}
          >
            <Callout>
              <Trans>
                Đặt <strong>cùng một nơi ở</strong> cho {selected.size} người đã
                chọn (ví dụ cả nhà), ghi đè địa chỉ cũ. Để trống rồi lưu thì{" "}
                <strong>xoá</strong> nơi ở của họ.
              </Trans>
            </Callout>
            <AddressPicker
              idPrefix="bulk-addr"
              value={{
                province_code: bulkAddr.province_code,
                ward_code: bulkAddr.ward_code,
              }}
              onChange={(a) => setBulkAddr({ ...bulkAddr, ...a })}
            />
            <Input
              icon={<IconMapPin />}
              maxLength={300}
              value={bulkAddr.street_detail ?? ""}
              onChange={(e) =>
                setBulkAddr({
                  ...bulkAddr,
                  street_detail: e.target.value || null,
                })
              }
              placeholder={t`Số nhà, thôn / xóm (tuỳ chọn)`}
              aria-label={t`Số nhà, thôn / xóm`}
            />
            <Button
              type="button"
              className="w-full"
              disabled={bulkAddressM.isPending || selected.size === 0}
              onClick={() => bulkAddressM.mutate()}
            >
              {bulkAddressM.isPending
                ? t`Đang lưu…`
                : t`Lưu cho ${selected.size} người`}
            </Button>
          </FilterDrawer>
          {(bulkChangeBranchM.error || bulkDeleteM.error) && (
            <Alert variant="destructive">
              <AlertDescription>
                {
                  ((bulkChangeBranchM.error ?? bulkDeleteM.error) as Error)
                    .message
                }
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
                title={t`Không tìm thấy ai khớp bộ lọc`}
                description={t`Thử bỏ bớt từ khoá, đổi chi hoặc đời để mở rộng kết quả.`}
                primary={{
                  label: t`Xoá bộ lọc`,
                  onClick: () => {
                    setSearch("");
                    patch({ q: null, branch: null, gen: null, page: null });
                  },
                }}
              />
            ) : (
              <EmptyState
                icon={<IconUsers className="h-10 w-10" />}
                title={t`Chưa có ai trong dòng họ`}
                description={t`Thêm thuỷ tổ trước, các thế hệ con cháu nối vào dễ hơn. Nếu đã có dữ liệu sẵn ở file Excel, dùng nhập hàng loạt.`}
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
            <ul className="divide-y rounded-xl border bg-card shadow-sm overflow-hidden">
              {canEdit && (
                <li className="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-1.5 bg-muted/30">
                  <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={
                        data.rows.length > 0 &&
                        data.rows.every((r) => selected.has(r.id))
                      }
                      onChange={(e) =>
                        toggleAllOnPage(data.rows, e.target.checked)
                      }
                      className="h-4 w-4 accent-primary"
                    />
                    {t`Chọn cả trang (${data.rows.length})`}
                  </label>
                  {total > data.rows.length && selected.size < total && (
                    <button
                      type="button"
                      onClick={() => selectAllMatchingM.mutate()}
                      disabled={selectAllMatchingM.isPending}
                      className="text-sm text-primary hover:underline underline-offset-2"
                    >
                      {selectAllMatchingM.isPending
                        ? t`Đang chọn…`
                        : t`Chọn cả ${total} kết quả`}
                    </button>
                  )}
                </li>
              )}
              {data.rows.map((p) => (
                <PersonListItem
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
                  onInvite={
                    isMember && clan.kind !== "historical"
                      ? setInvitePerson
                      : undefined
                  }
                />
              ))}
            </ul>
          ) : (
            <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {data.rows.map((p) => (
                <PersonGridCard
                  key={p.id}
                  person={p}
                  clanId={clan.id}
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
                />
              ))}
            </ul>
          )}

          <Pagination
            page={page}
            totalPages={totalPages}
            total={total}
            pageSize={pageSize}
            unit={t`người`}
            isFetching={isFetching}
            onPageChange={setPage}
            pageSizeOptions={PAGE_SIZE_OPTIONS}
            onPageSizeChange={setPageSize}
          />
        </>
      )}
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

// ---------------------------------------------------------------------------

function lifespan(person: PersonRow): string {
  const by = person.birth_date?.slice(0, 4);
  const dy = person.death_date?.slice(0, 4);
  if (!person.is_living) {
    if (by && dy) return `${by}–${dy}`;
    if (dy) return `?–${dy}`;
    if (by) return `${by}–?`;
    return t`đã mất`;
  }
  return by ? t`sinh ${by}` : "";
}

function genderLabel(g: "M" | "F"): string {
  return g === "M" ? t`♂ Nam` : t`♀ Nữ`;
}

function spouseLabel(g: "M" | "F"): string {
  return g === "M" ? t`Vợ` : t`Chồng`;
}

interface RelativeNames {
  father: string | null;
  mother: string | null;
  spouses: string[];
}

function lookupRelatives(
  personId: string,
  index: RelativesIndex | undefined,
): RelativeNames {
  if (!index) return { father: null, mother: null, spouses: [] };
  const fId = index.fatherOf.get(personId);
  const mId = index.motherOf.get(personId);
  const sIds = index.spousesOf.get(personId) ?? [];
  return {
    father: fId ? (index.byId.get(fId)?.full_name ?? null) : null,
    mother: mId ? (index.byId.get(mId)?.full_name ?? null) : null,
    spouses: sIds
      .map((id) => index.byId.get(id)?.full_name)
      .filter((n): n is string => !!n),
  };
}

/** Dòng "Tạo … • Cập nhật …" cho một người — ẩn khi không có ngày
 *  (vd: khách xem qua view công khai không nhận được metadata này). */
function PersonDates({
  person,
  className,
}: {
  person: PersonRow;
  className: string;
}) {
  return (
    <RecordDates
      createdAt={person.created_at}
      updatedAt={person.updated_at}
      className={className}
    />
  );
}

function PersonListItem({
  person,
  clanId,
  clanName,
  genOffset,
  canCreateQr,
  showKhoe,
  relatives,
  photoUrl,
  selectable,
  selected,
  onToggleSelect,
  canCopy,
  community,
  showPending,
  onInvite,
}: {
  person: PersonRow;
  clanId: string;
  clanName: string;
  genOffset: number;
  canCreateQr: boolean;
  showKhoe?: boolean;
  relatives: RelativesIndex | undefined;
  photoUrl: string | null;
  selectable?: boolean;
  selected?: boolean;
  onToggleSelect?: () => void;
  canCopy?: boolean;
  community?: PersonCommunityInfo;
  showPending?: boolean;
  /** Người đã mất còn thiếu thông tin → nút "Mời góp thông tin" (tạo link + ảnh "Hồ sơ còn thiếu"). */
  onInvite?: (p: PersonRow) => void;
}) {
  const rel = lookupRelatives(person.id, relatives);
  const missing =
    onInvite && !person.is_living && person.birth_place !== undefined
      ? personFacts(person)
          .filter((f) => !f.done)
          .map((f) => f.label)
      : [];
  const life = lifespan(person);
  const dispGen = displayGen(person.generation, genOffset);
  const created = formatDate(person.created_at);
  const updated = formatRelative(person.updated_at);
  const createdFull = formatDateTime(person.created_at) ?? "";
  const updatedFull = formatDateTime(person.updated_at) ?? "";
  return (
    <li className="relative transition-colors hover:bg-muted/40">
      <div className="flex items-start gap-2">
        {selectable && (
          <label className="pl-3 pt-[26px] cursor-pointer">
            <input
              type="checkbox"
              checked={!!selected}
              onChange={onToggleSelect}
              className="h-4 w-4 accent-primary"
              aria-label={t`Chọn ${person.full_name}`}
            />
          </label>
        )}
        <PanelLink
          to={`/clans/${clanId}/people/${person.id}`}
          panel="person-view"
          panelParams={{ pid: person.id }}
          className="flex flex-1 min-w-0 flex-wrap items-start gap-x-3 gap-y-1.5 p-3"
        >
          <PersonAvatar
            gender={person.gender}
            photoUrl={photoUrl}
            size={44}
            className={person.is_living ? "" : "opacity-80"}
          />
          {/* Avatar, ô chọn và các nút cùng một đường ngang với tên; hàng chip ở dòng dưới, rộng hết mục. */}
          <div className="contents">
            <div
              className={`flex min-h-11 min-w-0 flex-1 basis-0 flex-col justify-center ${canCopy || showKhoe || missing.length > 0 ? "sm:pr-36" : ""}`}
            >
              <p className="break-words font-medium">{person.full_name}</p>
              {(rel.father || rel.mother || rel.spouses.length > 0) && (
                <div className="text-xs text-muted-foreground mt-0.5 space-y-0.5">
                  {(rel.father || rel.mother) && (
                    <p className="break-words">
                      {rel.father && (
                        <>
                          <span className="font-medium">{t`Cha:`}</span>{" "}
                          {rel.father}
                        </>
                      )}
                      {rel.father && rel.mother && (
                        <span className="mx-1.5 text-muted-foreground/60">
                          ·
                        </span>
                      )}
                      {rel.mother && (
                        <>
                          <span className="font-medium">{t`Mẹ:`}</span>{" "}
                          {rel.mother}
                        </>
                      )}
                    </p>
                  )}
                  {rel.spouses.length > 0 && (
                    <p className="break-words">
                      <span className="font-medium">
                        {spouseLabel(person.gender)}:
                      </span>{" "}
                      {rel.spouses.join(", ")}
                    </p>
                  )}
                </div>
              )}
            </div>
            {/* Hàng chip LUÔN ở dưới cùng, căn phải, một dòng (chật thì vuốt ngang) — tên cha mẹ có trọn bề ngang, không bị cắt. */}
            <div className="flex w-full min-w-0 items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&>:first-child]:ml-auto [&>*]:shrink-0 [&::-webkit-scrollbar]:hidden">
              {person.is_root && (
                <Chip tone="violet" icon={<IconStar />}>
                  {rootRoleText()}
                </Chip>
              )}
              <PersonRoleChip role={person.role} />
              <Chip
                tone={person.gender === "M" ? "info" : "rose"}
                icon={person.gender === "M" ? <IconMale /> : <IconFemale />}
              >
                {person.gender === "M" ? t`Nam` : t`Nữ`}
              </Chip>
              {life && (
                <Chip tone="neutral" icon={<IconCake />}>
                  {life}
                </Chip>
              )}
              {dispGen !== null && (
                <Chip tone="indigo" icon={<IconLayers />}>
                  {t`Đời ${dispGen}`}
                </Chip>
              )}
              <CommunityBadges info={community} showPending={showPending} />
              {/* Chỉ hiện ngày tạo cho gọn; rê chuột thấy cả ngày giờ cập nhật. */}
              {(created || updated) && (
                <span
                  title={[
                    created && t`Tạo ${createdFull}`,
                    updated && t`Cập nhật ${updatedFull}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                >
                  <Chip tone="neutral" icon={<IconClock />}>
                    {created || updated}
                  </Chip>
                </span>
              )}
            </div>
          </div>
        </PanelLink>
      </div>
      {/* Hành động của người: MỘT hàng ngang. Máy tính: góc trên bên phải, ngang dòng tên, để hàng chip dưới cùng rộng hết
          mục; điện thoại: dòng riêng ở đáy. Không bao giờ đè lên chip. */}
      {(canCopy || showKhoe || missing.length > 0) && (
        <div className="-mt-1 flex items-center justify-end gap-0.5 px-3 pb-2 sm:absolute sm:right-2 sm:top-[18px] sm:m-0 sm:p-0">
          {missing.length > 0 && (
            <button
              type="button"
              onClick={() => onInvite!(person)}
              aria-label={t`Mời người thân góp thông tin về ${person.full_name}`}
              title={t`Mời góp thông tin — còn thiếu: ${missing.join(", ")}`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-primary hover:bg-muted"
            >
              <IconSend className="h-4 w-4" />
            </button>
          )}
          {showKhoe && (
            <Link
              to={`/clans/${clanId}/relations?p=${person.id}`}
              aria-label={t`Tra cứu quan hệ của ${person.full_name}`}
              title={t`Tra cứu quan hệ`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-primary"
            >
              <IconTree className="h-4 w-4" />
            </Link>
          )}
          {showKhoe && (
            <KhoeButton
              iconOnly
              variant="ghost"
              clanId={clanId}
              clanName={clanName}
              genOffset={genOffset}
              canCreateQr={canCreateQr}
              person={{
                id: person.id,
                full_name: person.full_name,
                generation: person.generation,
                photo_path: person.photo_path,
              }}
              className="h-8 w-8 p-0 text-muted-foreground hover:bg-muted hover:text-primary"
            />
          )}
          {canCopy && (
            <PanelLink
              to={`/clans/${clanId}/people/new?from=${person.id}`}
              panel="person-new"
              panelParams={{ pfrom: person.id }}
              aria-label={t`Sao chép ${person.full_name}`}
              title={t`Sao chép thành người mới`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-primary"
            >
              <IconCopy className="h-4 w-4" />
            </PanelLink>
          )}
        </div>
      )}
    </li>
  );
}

/** Các mục hồ sơ của người đã mất (năm sinh / mất, ngày giỗ, quê, nơi an táng) — dùng cho nút "Mời góp thông tin". */
function personFacts(p: PersonRow): { label: string; done: boolean }[] {
  return [
    { label: t`Năm sinh`, done: !!p.birth_date },
    { label: t`Năm mất`, done: !!p.death_date },
    { label: t`Ngày giỗ (âm lịch)`, done: !!p.death_anniv_lunar_day },
    { label: t`Quê quán`, done: !!p.birth_place },
    { label: t`Nơi an táng`, done: !!p.burial_place },
  ];
}

/**
 * Chip đóng góp cộng đồng của một người: số đóng góp (+ số chờ duyệt cho editor+). LUÔN một dòng, không xuống
 * hàng (`whitespace-nowrap`, `shrink-0`) nên nhiều đóng góp cũng không làm vỡ bố cục. Dòng Danh bạ đặt ở góc
 * trên bên phải; thẻ lưới đặt ở đáy thẻ.
 */
function CommunityBadges({
  info,
  showPending,
}: {
  info: PersonCommunityInfo | undefined;
  showPending?: boolean;
}) {
  if (!info || info.total === 0) return null;
  const pending = showPending ? info.pending : 0;
  return (
    <span className="flex shrink-0 items-center gap-1 whitespace-nowrap">
      <Chip tone="rose" icon={<IconBook />}>
        {t`${info.total} đóng góp`}
      </Chip>
      {pending > 0 && (
        <Chip tone="warning" icon={<IconClock />}>
          {t`${pending} chờ duyệt`}
        </Chip>
      )}
    </span>
  );
}

/** Thẻ lưới: chỉ chip số lượng, căn phải ở đáy thẻ. */
function CommunityHint({
  info,
  showPending,
}: {
  info: PersonCommunityInfo | undefined;
  showPending?: boolean;
}) {
  if (!info || info.total === 0) return null;
  return (
    <div className="mt-1.5 flex justify-end">
      <CommunityBadges info={info} showPending={showPending} />
    </div>
  );
}

function PersonGridCard({
  person,
  clanId,
  genOffset,
  relatives,
  photoUrl,
  selectable,
  selected,
  onToggleSelect,
  canCopy,
  canRelate,
  community,
}: {
  person: PersonRow;
  clanId: string;
  genOffset: number;
  relatives: RelativesIndex | undefined;
  photoUrl: string | null;
  canRelate?: boolean;
  selectable?: boolean;
  selected?: boolean;
  onToggleSelect?: () => void;
  canCopy?: boolean;
  community?: PersonCommunityInfo;
}) {
  const rel = lookupRelatives(person.id, relatives);
  const life = lifespan(person);
  const dispGen = displayGen(person.generation, genOffset);

  return (
    <li className="relative">
      {selectable && (
        <label className="absolute top-2 left-2 z-10 cursor-pointer rounded bg-card/80 p-0.5 backdrop-blur">
          <input
            type="checkbox"
            checked={!!selected}
            onChange={onToggleSelect}
            className="h-4 w-4 accent-primary block"
            aria-label={t`Chọn ${person.full_name}`}
          />
        </label>
      )}
      {canCopy && (
        <PanelLink
          to={`/clans/${clanId}/people/new?from=${person.id}`}
          panel="person-new"
          panelParams={{ pfrom: person.id }}
          aria-label={t`Sao chép ${person.full_name}`}
          title={t`Sao chép thành người mới`}
          className="absolute top-2 right-2 z-10 inline-flex h-9 w-9 items-center justify-center rounded-md bg-card/80 text-muted-foreground hover:text-primary backdrop-blur"
        >
          <IconCopy className="h-4 w-4" />
        </PanelLink>
      )}
      {canRelate && (
        <Link
          to={`/clans/${clanId}/relations?p=${person.id}`}
          aria-label={t`Tra cứu quan hệ của ${person.full_name}`}
          title={t`Tra cứu quan hệ`}
          className={`absolute right-2 z-10 inline-flex h-9 w-9 items-center justify-center rounded-md bg-card/80 text-muted-foreground backdrop-blur hover:text-primary ${
            canCopy ? "top-12" : "top-2"
          }`}
        >
          <IconTree className="h-4 w-4" />
        </Link>
      )}
      <PanelLink
        to={`/clans/${clanId}/people/${person.id}`}
        panel="person-view"
        panelParams={{ pid: person.id }}
        className={`flex flex-col items-center text-center gap-2 rounded-xl border bg-card shadow-sm p-3 hover:border-primary transition-colors h-full ${
          selected ? "border-primary ring-1 ring-primary/30" : ""
        }`}
      >
        <PersonAvatar
          gender={person.gender}
          photoUrl={photoUrl}
          size={64}
          className={person.is_living ? "" : "opacity-80"}
        />
        <div className="min-w-0 w-full">
          <p className="font-medium text-sm leading-tight truncate">
            {person.full_name}
          </p>
          <PersonRoleChips isRoot={person.is_root} role={person.role} />
          <p className="text-xs text-muted-foreground mt-1 truncate">
            {genderLabel(person.gender)}
            {life ? ` · ${life}` : ""}
          </p>
          {dispGen !== null && (
            <p className="text-xs text-muted-foreground truncate">
              <Trans>Đời {dispGen}</Trans>
            </p>
          )}
          {rel.spouses.length > 0 && (
            <p className="text-xs text-muted-foreground mt-1 truncate">
              <span className="font-medium">{spouseLabel(person.gender)}:</span>{" "}
              {rel.spouses[0]}
              {rel.spouses.length > 1 ? ` +${rel.spouses.length - 1}` : ""}
            </p>
          )}
          <PersonDates
            person={person}
            className="text-[10px] text-muted-foreground/80 mt-1 truncate"
          />
          <CommunityHint info={community} />
        </div>
      </PanelLink>
    </li>
  );
}

// Single-line inline strip — fills the width above the search row.
// Intentionally NO card chrome: too much visual weight here competes
// with the action buttons and the filter row. Whole strip is the
// link so the target area is generous.
function CompactCompletion({
  clanId,
  completion,
}: {
  clanId: string;
  completion: ClanCompletion;
}) {
  const { percent, withGaps } = completion;
  if (percent === null) return null;
  const tone =
    percent >= 90
      ? "bg-emerald-500"
      : percent >= 50
        ? "bg-primary"
        : "bg-amber-500";
  return (
    <Link
      to={`/clans/${clanId}/todo`}
      aria-label={t`Hồ sơ đầy đủ ${percent}%, ${withGaps} người còn thiếu thông tin. Mở việc cần làm`}
      className="flex items-center gap-x-3 rounded-md border bg-card px-3 py-1.5 text-sm hover:border-primary transition-colors"
    >
      <span className="shrink-0">
        <span className="max-sm:hidden">{t`Hồ sơ đầy đủ`}</span>
        <span className="sm:hidden">{t`Hồ sơ`}</span>{" "}
        <span className="tabular-nums font-semibold">{percent}%</span>
      </span>
      <div className="h-1.5 min-w-[40px] flex-1 overflow-hidden rounded-full bg-muted">
        <div
          className={`h-full ${tone} transition-[width] duration-500`}
          style={{ width: `${percent}%` }}
        />
      </div>
      {withGaps > 0 ? (
        <span className="shrink-0 text-xs text-muted-foreground">
          <span className="tabular-nums">{withGaps}</span>{" "}
          <span className="max-sm:hidden">
            {t`người còn thiếu thông tin`} ·{" "}
          </span>
          <span className="text-primary">{t`Bổ sung →`}</span>
        </span>
      ) : (
        <span className="shrink-0 text-xs text-emerald-600">{t`Tất cả đã đầy đủ ✓`}</span>
      )}
    </Link>
  );
}
