import { CheckControl } from "@/components/ui/check-control";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { ChipRow } from "@/components/ChipRow";
import { Chip } from "@/components/Chip";
import { CollapsibleFilters } from "@/components/CollapsibleFilters";
import { FilterableSelect } from "@/components/FilterableSelect";
import { useConfirm } from "@/components/ConfirmDialog";
import { Breadcrumb } from "@/components/Breadcrumb";
import { EmptyState } from "@/components/EmptyState";
import { Fab } from "@/components/Fab";
import { GALLERY_PRESETS } from "@/components/gallery/palettes";
import {
  IconArrowRight,
  IconCube,
  IconGlobe,
  IconList,
  IconLink,
  IconPencil,
  IconSearch,
} from "@/components/icons";
import { PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { RecordDates } from "@/components/RecordDates";
import { SearchInput } from "@/components/SearchInput";
import { SidePanel } from "@/components/SidePanel";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { FormActions } from "@/components/ui/form-actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ReadOnlyFieldset } from "@/components/ui/readonly-fieldset";
import { Textarea } from "@/components/ui/textarea";
import { ViewEditActions } from "@/components/ui/view-edit-actions";
import { useAuth } from "@/hooks/useAuth";
import { canEditClan, useClanContext } from "@/hooks/useClanContext";
import {
  LIST_PAGE_SIZE_OPTIONS,
  useClientPaging,
  useSearchBox,
  useUrlFilter,
} from "@/hooks/useClientPaging";
import {
  createMemoryRoom,
  deleteMemoryRoom,
  listMemoryRooms,
  seedRoomFromMembers,
  updateMemoryRoom,
  type MemoryRoom,
} from "@/lib/queries/memoryRooms";
import { unaccent } from "@/lib/unaccent";

import { t } from "@lingui/core/macro";
/** Trạng thái ngăn kéo: tạo phòng, xem (chỉ đọc) hoặc sửa thông tin một phòng. */
type PanelState =
  { mode: "new" } | { mode: "view" | "edit"; room: MemoryRoom } | null;

const themeName = (theme: string) =>
  theme.trim().startsWith("{")
    ? t`Tuỳ chỉnh`
    : (GALLERY_PRESETS.find((p) => p.id === theme)?.name ?? theme);
const themeWall = (theme: string) =>
  GALLERY_PRESETS.find((p) => p.id === theme)?.pal.wall ?? "#EAEAEE";

export default function MemoryRooms() {
  const { clan } = useClanContext();
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const canEdit = canEditClan(clan);
  const qc = useQueryClient();
  const confirm = useConfirm();
  const toast = useToast();

  const [panel, setPanel] = useState<PanelState>(null);
  const closePanel = () => setPanel(null);
  // Từ khoá tìm nằm trên URL (?q=) nên bấm Back vẫn giữ nguyên.
  const {
    q: search,
    text: searchText,
    setText: setSearchText,
  } = useSearchBox();

  const { data: rooms, isLoading } = useQuery({
    queryKey: ["memory-rooms", clan.id, userId],
    queryFn: () => listMemoryRooms(clan.id),
    enabled: !!userId,
  });

  const [sort, setSort] = useUrlFilter<"name" | "recent">("sx", "name");
  const filtered = useMemo(() => {
    const q = unaccent(search.trim()).toLowerCase();
    const found = (rooms ?? []).filter(
      (r) =>
        !q ||
        unaccent(`${r.name} ${r.description ?? ""}`)
          .toLowerCase()
          .includes(q),
    );
    return [...found].sort((a, b) =>
      sort === "recent"
        ? b.updated_at.localeCompare(a.updated_at)
        : a.name.localeCompare(b.name, "vi"),
    );
  }, [rooms, search, sort]);
  const paging = useClientPaging(filtered, 20);

  const invalidate = () =>
    qc.invalidateQueries({ queryKey: ["memory-rooms", clan.id] });

  const deleteM = useMutation({
    mutationFn: (id: string) => deleteMemoryRoom(id),
    onSuccess: () => {
      invalidate();
      closePanel();
      toast.success(t`Đã xoá phòng`);
    },
    onError: (e) =>
      toast.error(t`Không xoá được`, { description: (e as Error).message }),
  });

  return (
    <div className="space-y-3">
      <Breadcrumb
        items={[
          { label: clan.name, to: `/clans/${clan.id}` },
          { label: t`Phòng ký ức` },
        ]}
      />
      <PageHeader
        icon={<IconCube className="h-7 w-7" />}
        title={t`Phòng ký ức`}
        description={t`Các phòng trưng bày ảnh 3D của dòng họ — đi dạo và ngắm như một triển lãm.`}
        actionsBelow
        actions={
          canEdit ? (
            <Fab
              onClick={() => setPanel({ mode: "new" })}
              label={t`Tạo phòng`}
            />
          ) : undefined
        }
      />

      <CollapsibleFilters
        activeCount={sort !== "name" ? 1 : 0}
        onReset={() => paging.patchAndResetPage({ sx: null })}
        search={(toggle) => (
          <SearchInput
            label={t`Tìm phòng`}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder={t`Tìm theo tên phòng…`}
            rightSlot={toggle}
          />
        )}
      >
        <FilterableSelect
          value={sort}
          onChange={(v) => setSort(v as "name" | "recent")}
          icon={<IconList />}
          options={[
            { value: "name", label: t`Tên A → Z` },
            { value: "recent", label: t`Mới cập nhật` },
          ]}
          emptyLabel={t`Sắp xếp`}
          filterLabel={t`Sắp xếp`}
          className="h-11 text-base"
          required
        />
      </CollapsibleFilters>

      {isLoading && (
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-muted-foreground">{t`Đang tải…`}</p>
        </div>
      )}

      {!isLoading && filtered.length === 0 && (
        <EmptyState
          icon={
            search.trim() ? (
              <IconSearch className="h-10 w-10" />
            ) : (
              <IconCube className="h-10 w-10" />
            )
          }
          title={
            search.trim() ? t`Không có phòng nào khớp` : t`Chưa có phòng ký ức`
          }
          description={
            search.trim()
              ? t`Thử bỏ bớt từ khoá.`
              : canEdit
                ? t`Bấm nút '+' để dựng phòng trưng bày ảnh đầu tiên.`
                : t`Quản trị/biên tập viên sẽ tạo phòng trưng bày ảnh.`
          }
        />
      )}

      {filtered.length > 0 && (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-sm">
          {paging.paged.map((r) => (
            <RoomRow
              key={r.id}
              room={r}
              onOpen={() => setPanel({ mode: "view", room: r })}
            />
          ))}
        </ul>
      )}

      {filtered.length > 0 && (
        <Pagination
          page={paging.page}
          totalPages={paging.totalPages}
          total={paging.total}
          pageSize={paging.pageSize}
          unit={t`phòng`}
          onPageChange={paging.setPage}
          pageSizeOptions={LIST_PAGE_SIZE_OPTIONS}
          onPageSizeChange={paging.setPageSize}
        />
      )}

      <SidePanel
        open={panel !== null}
        title={
          panel?.mode === "new"
            ? t`Tạo phòng ký ức`
            : panel?.mode === "edit"
              ? t`Sửa phòng`
              : t`Phòng ký ức`
        }
        subtitle={
          panel?.mode === "new"
            ? t`Phòng trưng bày ảnh 3D của dòng họ.`
            : panel
              ? panel.room.name
              : undefined
        }
        onClose={closePanel}
        guard={panel?.mode !== "view"}
      >
        {panel && (
          <RoomForm
            key={
              panel.mode === "new" ? "new" : `${panel.mode}-${panel.room.id}`
            }
            clanId={clan.id}
            room={panel.mode === "new" ? null : panel.room}
            readOnly={panel.mode === "view"}
            canEdit={canEdit}
            onEdit={() =>
              panel.mode === "view" &&
              setPanel({ mode: "edit", room: panel.room })
            }
            onCancel={() =>
              setPanel(
                panel.mode === "edit"
                  ? { mode: "view", room: panel.room }
                  : null,
              )
            }
            onSaved={() => {
              closePanel();
              invalidate();
            }}
            onDelete={
              panel.mode === "edit"
                ? async () => {
                    const ok = await confirm({
                      title: t`Bạn có chắc muốn xoá phòng "${panel.room.name}"?`,
                      confirmLabel: t`Xoá`,
                      destructive: true,
                    });
                    if (ok) deleteM.mutate(panel.room.id);
                  }
                : undefined
            }
          />
        )}
      </SidePanel>
    </div>
  );
}

function RoomRow({ room, onOpen }: { room: MemoryRoom; onOpen: () => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full items-stretch gap-3 p-3 text-left transition-colors hover:bg-muted/40"
      >
        {/* Có ảnh bìa mới hiện ảnh — không có thì không đặt ô icon thay. */}
        {room.cover_image_url && (
          <img
            src={room.cover_image_url}
            alt=""
            loading="lazy"
            className="min-h-14 w-14 shrink-0 self-stretch rounded-lg border object-cover"
          />
        )}
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 break-words font-medium">{room.name}</p>
          {room.description && (
            <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">
              {room.description}
            </p>
          )}
          <RecordDates
            createdAt={room.created_at}
            updatedAt={room.updated_at}
            className="mt-0.5 text-xs text-muted-foreground/80"
          />
          <ChipRow>
            {room.is_public && (
              <Chip tone="primary" icon={<IconGlobe />}>
                {t`Công khai`}
              </Chip>
            )}
            <Chip
              tone="neutral"
              icon={
                <span
                  className="inline-block rounded-full border"
                  style={{
                    background: themeWall(room.theme),
                    width: 12,
                    height: 12,
                  }}
                />
              }
            >
              {themeName(room.theme)}
            </Chip>
          </ChipRow>
        </div>
      </button>
    </li>
  );
}

function RoomForm({
  clanId,
  room,
  readOnly,
  canEdit,
  onEdit,
  onCancel,
  onSaved,
  onDelete,
}: {
  clanId: string;
  /** null = tạo phòng mới. */
  room: MemoryRoom | null;
  readOnly: boolean;
  canEdit: boolean;
  onEdit: () => void;
  onCancel: () => void;
  onSaved: () => void;
  onDelete?: () => void;
}) {
  const navigate = useNavigate();
  const toast = useToast();
  const [name, setName] = useState(room?.name ?? "");
  const [theme, setTheme] = useState(room?.theme ?? "white");
  const [description, setDescription] = useState(room?.description ?? "");
  const [coverUrl, setCoverUrl] = useState(room?.cover_image_url ?? "");
  const [seed, setSeed] = useState(true);
  const [err, setErr] = useState("");

  const saveM = useMutation({
    mutationFn: async () => {
      if (room) {
        await updateMemoryRoom(room.id, {
          name: name.trim() || t`Phòng ký ức`,
          theme,
          description: description.trim() || null,
          cover_image_url: coverUrl.trim() || null,
        });
        return null;
      }
      const created = await createMemoryRoom(clanId, {
        name: name.trim() || t`Phòng ký ức`,
        theme,
        description: description.trim() || undefined,
        cover_image_url: coverUrl.trim() || null,
      });
      if (seed) {
        try {
          await seedRoomFromMembers(created.id);
        } catch {
          /* seed lỗi không chặn tạo phòng */
        }
      }
      return created;
    },
    onSuccess: (created) => {
      if (created) {
        // Tạo xong vào thẳng phòng như trước.
        navigate(`/clans/${clanId}/memory-room/${created.id}`);
        onSaved();
        return;
      }
      toast.success(t`Đã cập nhật phòng`);
      onSaved();
    },
    onError: (e) => {
      const msg = e instanceof Error ? e.message : String(e);
      console.error("[memory-room save]", e);
      setErr(
        /max_memory_rooms/.test(msg)
          ? t`Đã đạt giới hạn số phòng ký ức của dòng họ này.`
          : t`Không lưu được phòng: ${msg}`,
      );
    },
  });

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        saveM.mutate();
      }}
    >
      <ReadOnlyFieldset readOnly={readOnly}>
        <div className="space-y-1.5">
          <Label htmlFor="room-name">{t`Tên phòng`}</Label>
          <Input
            id="room-name"
            icon={<IconCube />}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t`VD: Ảnh kỷ niệm dòng họ`}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="room-desc">{t`Mô tả (tuỳ chọn)`}</Label>
          <Textarea
            id="room-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t`Vài dòng giới thiệu phòng…`}
          />
        </div>

        <fieldset className="space-y-1.5">
          <legend className="text-sm font-medium">{t`Tông phòng`}</legend>
          <div role="group" className="flex flex-wrap gap-2">
            {GALLERY_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={theme === p.id}
                onClick={() => setTheme(p.id)}
                className={`inline-flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-sm transition ${
                  theme === p.id
                    ? "border-primary ring-1 ring-primary"
                    : "hover:border-primary/60"
                }`}
              >
                <span
                  className="h-4 w-4 rounded-full border"
                  style={{ background: p.pal.wall }}
                />
                {p.name}
              </button>
            ))}
          </div>
          {theme.trim().startsWith("{") && (
            <p className="text-xs text-muted-foreground">
              {t`Phòng đang dùng bảng màu tuỳ chỉnh (đổi ngay trong phòng). Chọn một tông ở đây sẽ thay thế.`}
            </p>
          )}
        </fieldset>

        {/* Xem: ảnh đại diện trống thì bỏ cả mục (không hiện ô gợi ý "Dán URL…"). */}
        {(!readOnly || coverUrl.trim()) && (
          <div className="space-y-1.5">
            <Label htmlFor="room-cover">{t`Ảnh đại diện (tuỳ chọn)`}</Label>
            <div className="flex items-center gap-2">
              <div className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-md border bg-muted">
                {coverUrl.trim() ? (
                  <img
                    src={coverUrl.trim()}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <IconCube className="h-5 w-5 text-muted-foreground" />
                )}
              </div>
              <Input
                id="room-cover"
                icon={<IconLink />}
                value={coverUrl}
                onChange={(e) => setCoverUrl(e.target.value)}
                placeholder={t`Dán URL ảnh (https://…) — bỏ trống dùng ảnh mặc định`}
                className="min-w-0 flex-1"
              />
            </div>
          </div>
        )}

        {!room && (
          <label className="flex items-start gap-3">
            <CheckControl
              type="checkbox"
              checked={seed}
              onChange={(e) => setSeed(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              <span className="font-medium">{t`Nạp sẵn ảnh thành viên`}</span>
              <span className="block text-sm text-muted-foreground">
                {t`Lấy ảnh từ danh sách thành viên (chỉ người có ảnh).`}
              </span>
            </span>
          </label>
        )}
      </ReadOnlyFieldset>

      {err && <p className="text-sm text-destructive">{err}</p>}

      {readOnly ? (
        <FormActions>
          {canEdit && (
            <Button type="button" variant="outline" onClick={onEdit}>
              <IconPencil className="mr-1.5 h-4 w-4" />
              {t`Sửa`}
            </Button>
          )}
          {/* Phòng là trải nghiệm 3D nên vào phòng là hành động chính. */}
          <Button asChild>
            <Link to={`/clans/${clanId}/memory-room/${room!.id}`}>
              <IconArrowRight className="mr-1.5 h-4 w-4" />
              {t`Vào phòng`}
            </Link>
          </Button>
        </FormActions>
      ) : (
        <ViewEditActions
          readOnly={false}
          onEdit={onEdit}
          onCancel={onCancel}
          onDelete={onDelete}
          saving={saveM.isPending}
          saveLabel={room ? t`Lưu` : t`Tạo phòng`}
        />
      )}
    </form>
  );
}
