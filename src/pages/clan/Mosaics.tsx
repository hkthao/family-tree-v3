import { DrawerFormActions } from "@/components/form/DrawerFormActions";
import { FieldRow } from "@/components/form/FieldRow";
import { TextField } from "@/components/form/TextField";
import { FormSection } from "@/components/form/FormSection";
import { CheckRow } from "@/components/form/CheckRow";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { ViewModeSelect } from "@/components/ViewModeSelect";
import { MAX_SLOTS, normalizeSlots } from "@/components/mosaic/jigsaw";
import { Breadcrumb } from "@/components/Breadcrumb";
import { Chip } from "@/components/Chip";
import { CollapsibleFilters } from "@/components/CollapsibleFilters";
import { EmptyState } from "@/components/EmptyState";
import { Fab } from "@/components/Fab";
import {
  IconPuzzle,
  IconGrid,
  IconScroll,
  IconSearch,
  IconUsers,
  IconX,
  IconCheck,
} from "@/components/icons";
import { PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { SearchInput } from "@/components/SearchInput";
import { FilterDrawer } from "@/components/FilterDrawer";
import { HeritageHubRow } from "@/components/HeritageHubRow";
import { useHubEmbedded } from "@/components/hubEmbed";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { canEditClan, useClanContext } from "@/hooks/useClanContext";
import {
  LIST_PAGE_SIZE_OPTIONS,
  useClientPaging,
  useSearchBox,
} from "@/hooks/useClientPaging";
import {
  createMosaic,
  listMosaicSummaries,
  seedMosaicFromMembers,
  setMosaicDashboard,
  type MosaicSummary,
} from "@/lib/queries/mosaics";
import { unaccent } from "@/lib/unaccent";

import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
const VIEW_KEY = "family-tree:mosaics-view-mode";
type ViewMode = "list" | "grid";

function readViewMode(): ViewMode {
  try {
    return localStorage.getItem(VIEW_KEY) === "grid" ? "grid" : "list";
  } catch {
    return "list";
  }
}

export default function Mosaics() {
  const embedded = useHubEmbedded();
  const { clan } = useClanContext();
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const canEdit = canEditClan(clan);
  const [creating, setCreating] = useState(false);
  // Từ khoá tìm nằm trên URL (?q=) nên bấm Back vẫn giữ nguyên.
  const {
    q: search,
    text: searchText,
    setText: setSearchText,
  } = useSearchBox();
  const [viewMode, setViewMode] = useState<ViewMode>(() => readViewMode());
  useEffect(() => {
    try {
      localStorage.setItem(VIEW_KEY, viewMode);
    } catch {
      /* bỏ qua */
    }
  }, [viewMode]);

  const { data, isLoading } = useQuery({
    queryKey: ["mosaics", clan.id, userId, "summary"],
    queryFn: () => listMosaicSummaries(clan.id),
    enabled: !!userId,
    staleTime: 0,
    refetchOnMount: "always",
  });

  const filtered = useMemo(() => {
    const q = unaccent(search.trim()).toLowerCase();
    return (data ?? []).filter(
      (m) =>
        !q ||
        unaccent(`${m.title} ${m.description ?? ""}`)
          .toLowerCase()
          .includes(q),
    );
  }, [data, search]);
  const paging = useClientPaging(filtered, 20);

  return (
    <div className="space-y-3">
      {!embedded && <Breadcrumb
        items={[
          { label: clan.name, to: `/clans/${clan.id}` },
          { label: t`Ảnh ghép` },
        ]}
      />}
      {!embedded && <PageHeader
        icon={<IconPuzzle className="h-7 w-7" />}
        title={t`Ảnh ghép`}
        description={t`Mỗi thành viên góp một tấm ảnh — tất cả ghép lại thành một bức tranh chung của dòng họ.`}
      />}

      {/* Tìm kiếm + icon Tuỳ chọn trong ô; cách xem (danh sách / thẻ) nằm trong ngăn kéo, cùng kiểu mọi màn danh sách. */}
      <CollapsibleFilters
        activeCount={viewMode !== "list" ? 1 : 0}
        onReset={() => setViewMode("list")}
        search={(toggle) => (
          <SearchInput
            label={t`Tìm bức ảnh`}
            value={searchText}
            onChange={(e) => {
              setSearchText(e.target.value);
            }}
            placeholder={t`Tìm theo tên, mô tả…`}
            rightSlot={toggle}
          />
        )}
      >
        <ViewModeSelect
          value={viewMode}
          onChange={setViewMode}
          options={[
            { value: "list", label: t`Danh sách` },
            { value: "grid", label: t`Thẻ` },
          ]}
        />
      </CollapsibleFilters>

      {canEdit && <Fab onClick={() => setCreating(true)} label={t`Tạo bức ghép`} />}

      {isLoading ? (
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-muted-foreground">{t`Đang tải…`}</p>
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={
            search.trim() ? (
              <IconSearch className="h-10 w-10" />
            ) : (
              <IconPuzzle className="h-10 w-10" />
            )
          }
          title={
            search.trim()
              ? t`Không có bức nào khớp`
              : t`Chưa có bức ảnh ghép nào`
          }
          description={
            search.trim()
              ? t`Thử bỏ bớt từ khoá.`
              : canEdit
                ? t`Bấm nút '+' để tạo bức đầu tiên, rồi mời cả nhà góp ảnh.`
                : t`Quản trị/biên tập viên sẽ tạo bức ảnh ghép để cả nhà góp ảnh.`
          }
        />
      ) : viewMode === "list" ? (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-sm">
          {paging.paged.map((m) => (
            <MosaicListItem key={m.id} mosaic={m} clanId={clan.id} />
          ))}
        </ul>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {paging.paged.map((m) => (
            <MosaicGridCard key={m.id} mosaic={m} clanId={clan.id} />
          ))}
        </ul>
      )}

      {filtered.length > 0 && (
        <Pagination
          page={paging.page}
          totalPages={paging.totalPages}
          total={paging.total}
          pageSize={paging.pageSize}
          unit={t`bức`}
          onPageChange={paging.setPage}
          pageSizeOptions={LIST_PAGE_SIZE_OPTIONS}
          onPageSizeChange={paging.setPageSize}
        />
      )}

      <FilterDrawer
        open={creating}
        title={t`Tạo bức ảnh ghép`}
        onClose={() => setCreating(false)}
        guard
        noFooter
      >
        {creating && (
          <NewMosaicForm clanId={clan.id} onCancel={() => setCreating(false)} />
        )}
      </FilterDrawer>
    </div>
  );
}

/** Ảnh xem trước: lưới 2×2 các mảnh đầu, ô thiếu để màu nền. */
function Preview({
  urls: rawUrls,
  className,
}: {
  urls?: string[];
  className: string;
}) {
  // Dữ liệu cache cũ có thể chưa có `previews`.
  const urls = rawUrls ?? [];
  return (
    <div
      className={`grid shrink-0 grid-cols-2 grid-rows-2 gap-px overflow-hidden rounded-lg border bg-muted ${className}`}
    >
      {[0, 1, 2, 3].map((i) =>
        urls[i] ? (
          <img
            key={i}
            src={urls[i]}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover"
          />
        ) : (
          <div key={i} className={["bg-stone-300 dark:bg-stone-700", "bg-rose-100 dark:bg-rose-950", "bg-emerald-100 dark:bg-emerald-950", "bg-stone-300 dark:bg-stone-700"][i]} />
        ),
      )}
    </div>
  );
}

function StatusChip({ mosaic }: { mosaic: MosaicSummary }) {
  return (
    <Chip tone={mosaic.status === "open" ? "success" : "neutral"}>
      {mosaic.status === "open" ? t`Đang nhận mảnh` : t`Đã đóng`}
    </Chip>
  );
}

function MosaicListItem({
  mosaic,
  clanId,
}: {
  mosaic: MosaicSummary;
  clanId: string;
}) {
  return (
    <li>
      <Link
        to={`/clans/${clanId}/mosaics/${mosaic.id}`}
        className="block transition-colors hover:bg-soft"
      >
        <HeritageHubRow icon={<Preview urls={mosaic.previews} className="size-11 rounded-xl" />} tone="rose" title={mosaic.title}
          lines={[mosaic.description, <Trans key="count">{mosaic.tileCount}/{mosaic.slots} mảnh · {mosaic.status === "open" ? t`Đang nhận` : t`Đã đóng`}</Trans>]} />
      </Link>
    </li>
  );
}

function MosaicGridCard({
  mosaic,
  clanId,
}: {
  mosaic: MosaicSummary;
  clanId: string;
}) {
  return (
    <li>
      <Link
        to={`/clans/${clanId}/mosaics/${mosaic.id}`}
        className="flex h-full flex-col items-center gap-2 rounded-xl border bg-card p-3 text-center shadow-sm transition-colors hover:border-primary"
      >
        <Preview urls={mosaic.previews} className="h-24 w-24" />
        <div className="w-full min-w-0">
          <p className="truncate text-sm font-medium leading-tight">
            {mosaic.title}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            <Trans>
              {mosaic.tileCount}/{mosaic.slots} mảnh
            </Trans>
          </p>
        </div>
        <StatusChip mosaic={mosaic} />
      </Link>
    </li>
  );
}

function NewMosaicForm({
  clanId,
  onCancel,
}: {
  clanId: string;
  onCancel: () => void;
}) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [slots, setSlots] = useState(24);
  const [perMember, setPerMember] = useState(1);
  const [seed, setSeed] = useState(true);
  const [onDash, setOnDash] = useState(false);

  const createM = useMutation({
    mutationFn: async () => {
      // Lưới hơi ngang (~4:3); số ô làm tròn lên cho đủ hàng cuối.
      const cols = Math.min(
        12,
        Math.max(3, Math.round(Math.sqrt((slots * 4) / 3))),
      );
      const created = await createMosaic(clanId, {
        title: title.trim() || t`Ảnh đại gia đình`,
        description: description.trim() || null,
        max_per_member: perMember,
        slots: normalizeSlots(slots, cols),
        cols,
      });
      if (onDash) {
        try {
          await setMosaicDashboard(clanId, created.id, true);
        } catch {
          /* không chặn tạo bức */
        }
      }
      if (seed) {
        try {
          await seedMosaicFromMembers(created.id);
        } catch {
          /* nạp lỗi không chặn tạo bức */
        }
      }
      return created;
    },
    onSuccess: (m) => {
      qc.invalidateQueries({ queryKey: ["mosaics", clanId] });
      navigate(`/clans/${clanId}/mosaics/${m.id}`);
    },
    onError: (e) =>
      toast.error(t`Không tạo được bức ảnh`, {
        description: (e as Error).message,
      }),
  });

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        createM.mutate();
      }}
    >
      <FormSection>
        <TextField id="mosaic-title" label={t`Tên bức ảnh`} icon={<IconPuzzle />} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t`VD: Đại gia đình Tết 2027`} />
      </FormSection>
      <FormSection>
        <FieldRow id="mosaic-desc" label={t`Mô tả (tuỳ chọn)`} icon={<IconScroll />}>
          <textarea id="mosaic-desc" rows={2} placeholder={t`Vài dòng giới thiệu bức ảnh…`} value={description} onChange={(e) => setDescription(e.target.value)} />
        </FieldRow>
      </FormSection>
      <FormSection>
        <TextField id="mosaic-slots" label={t`Số mảnh`} icon={<IconGrid />} type="number" inputMode="numeric" min={4} max={MAX_SLOTS} value={slots} onChange={(e) => setSlots(Math.min(MAX_SLOTS, Math.max(4, Number(e.target.value) || 4)))} />
        <TextField id="mosaic-per" label={t`Mỗi người góp`} icon={<IconUsers />} type="number" inputMode="numeric" min={1} max={50} value={perMember} onChange={(e) => setPerMember(Math.min(50, Math.max(1, Number(e.target.value) || 1)))} />
      </FormSection>
      <FormSection>
        <CheckRow label={t`Hiển thị ở Tổng quan`} checked={onDash} onChange={(e) => setOnDash(e.target.checked)} />
        <CheckRow label={t`Nạp sẵn avatar thành viên`} checked={seed} onChange={(e) => setSeed(e.target.checked)} />
      </FormSection>
      <DrawerFormActions>
        <Button type="button" variant="outline" onClick={onCancel}>
          <IconX className="size-[18px]" />{t`Huỷ`}
        </Button>
        <Button type="submit" disabled={createM.isPending}>
          <IconCheck className="size-[18px]" />{createM.isPending ? t`Đang tạo…` : t`Tạo`}
        </Button>
      </DrawerFormActions>
    </form>
  );
}
