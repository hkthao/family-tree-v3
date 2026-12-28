import { FilterGroup } from "@/components/form/FilterGroup";
import { CheckControl } from "@/components/ui/check-control";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DateTimePicker } from "@/components/ui/date-picker";
import { lazy, Suspense, useMemo, useState } from "react";

import { Chip, type ChipTone } from "@/components/Chip";
import { CollapsibleFilters } from "@/components/CollapsibleFilters";
import { useConfirm } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { Fab } from "@/components/Fab";
import {
  IconBell,
  IconCalendar,
  IconCheck,
  IconClock,
  IconGlobe,
  IconPencil,
  IconScroll,
  IconSearch,
  IconTag,
} from "@/components/icons";
import { Pagination } from "@/components/Pagination";
import { SearchInput } from "@/components/SearchInput";
import { SidePanel } from "@/components/SidePanel";
import { useToast } from "@/components/Toast";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ReadOnlyFieldset } from "@/components/ui/readonly-fieldset";
import { Select } from "@/components/ui/select";
import { postExcerpt } from "@/lib/postMarkdown";
import { ViewEditActions } from "@/components/ui/view-edit-actions";
import { LIST_PAGE_SIZE_OPTIONS, useClientPaging } from "@/hooks/useClientPaging";
import {
  createAnnouncement,
  deleteAnnouncement,
  listAnnouncementsForAdmin,
  updateAnnouncement,
  type Announcement,
  type AnnouncementLevel,
} from "@/lib/queries/announcements";
import { queryKeys } from "@/lib/queries/keys";
import { unaccent } from "@/lib/unaccent";

import { t } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";
import { msg } from "@lingui/core/macro";
import { lazyMessages } from "@/lib/i18n/lazy";
const ANNOUNCEMENT_LEVELS: Array<{ value: AnnouncementLevel; label: string }> = lazyMessages([
  { value: "info", label: "Tin" },
  { value: "update", label: msg`Cập nhật` },
  { value: "warning", label: msg`Cảnh báo` },
  { value: "critical", label: msg`Quan trọng` },
]) as unknown as Array<{ value: AnnouncementLevel; label: string }>;

const LEVEL_TONE: Record<AnnouncementLevel, ChipTone> = {
  info: "info",
  update: "primary",
  warning: "warning",
  critical: "danger",
};

type StatusKey = "draft" | "expired" | "scheduled" | "live";

const STATUS_LABEL: Record<StatusKey, string> = lazyMessages({
  draft: msg`Nháp`,
  expired: msg`Hết hạn`,
  scheduled: msg`Lên lịch`,
  live: msg`Đang đăng`,
}) as Record<StatusKey, string>;

/** Nháp = xám; hết hạn = xám; lên lịch = vàng; đang đăng = xanh. */
const STATUS_TONE: Record<StatusKey, ChipTone> = {
  draft: "neutral",
  expired: "neutral",
  scheduled: "warning",
  live: "success",
};

function statusOf(row: Announcement): StatusKey {
  const now = Date.now();
  if (row.published_at === null) return "draft";
  if (row.expires_at !== null && new Date(row.expires_at).getTime() < now) return "expired";
  if (new Date(row.published_at).getTime() > now) return "scheduled";
  return "live";
}

/** Trạng thái ngăn kéo: tạo mới, xem (chỉ đọc) hoặc sửa một tin. */
type PanelState =
  | { mode: "new" }
  | { mode: "view" | "edit"; row: Announcement }
  | null;

const fmt = (iso: string) => new Date(iso).toLocaleString("vi-VN");

// Trình soạn / xem Markdown nặng → chỉ nạp khi cần.
const MarkdownEditor = lazy(() => import("@/components/markdown/MarkdownEditor"));

export function AnnouncementsAdminTab() {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const toast = useToast();
  const [panel, setPanel] = useState<PanelState>(null);
  const closePanel = () => setPanel(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusKey | "">("");

  const listQ = useQuery({
    queryKey: queryKeys.adminAnnouncements(),
    queryFn: () => listAnnouncementsForAdmin(),
    staleTime: 30_000,
  });

  const filtered = useMemo(() => {
    const needle = unaccent(search.trim());
    return (listQ.data ?? []).filter(
      (r) =>
        (!statusFilter || statusOf(r) === statusFilter) &&
        (!needle || unaccent(`${r.title} ${r.body}`).includes(needle)),
    );
  }, [listQ.data, search, statusFilter]);
  const paging = useClientPaging(filtered);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: queryKeys.adminAnnouncements() });
    qc.invalidateQueries({ queryKey: queryKeys.announcements() });
    qc.invalidateQueries({ queryKey: queryKeys.publicAnnouncements() });
    qc.invalidateQueries({ queryKey: queryKeys.announcementsUnreadCount() });
  };

  const deleteM = useMutation({
    mutationFn: (id: string) => deleteAnnouncement(id),
    onSuccess: () => {
      invalidate();
      closePanel();
      toast.success(t`Đã xoá tin`);
    },
    onError: (e) => toast.error(t`Không xoá được`, { description: (e as Error).message }),
  });

  return (
    <div className="space-y-3">
      <Fab onClick={() => setPanel({ mode: "new" })} label={t`Tin mới`} />

      <CollapsibleFilters
        activeCount={statusFilter ? 1 : 0}
        onReset={() => {
          setStatusFilter("");
          paging.patchAndResetPage({});
        }}
        title={t`Lọc thông báo`}
        search={(toggle) => (
          <SearchInput
            label={t`Tìm thông báo`}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              paging.patchAndResetPage({});
            }}
            placeholder={t`Tìm theo tiêu đề / nội dung…`}
            rightSlot={toggle}
          />
        )}
      >
          <FilterGroup>
        
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as StatusKey | "");
              paging.patchAndResetPage({});
            }}
            aria-label={t`Lọc theo trạng thái`}
            icon={<IconTag />}
            className="w-full"
          >
            <option value="">{t`Mọi trạng thái`}</option>
            {(Object.keys(STATUS_LABEL) as StatusKey[]).map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </Select>
        
      
          </FilterGroup>
        </CollapsibleFilters>

      {listQ.isLoading && (
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-muted-foreground">{t`Đang tải…`}</p>
        </div>
      )}
      {listQ.error && (
        <Alert variant="destructive">
          <AlertDescription>{(listQ.error as Error).message}</AlertDescription>
        </Alert>
      )}

      {!listQ.isLoading && filtered.length === 0 && (
        <EmptyState
          icon={<IconSearch className="h-10 w-10" />}
          title={
            listQ.data?.length ? t`Không có thông báo nào khớp` : t`Chưa có thông báo nào`
          }
          description={
            listQ.data?.length ? t`Thử bỏ bớt bộ lọc hoặc từ khoá.` : t`Bấm nút '+' để viết tin đầu tiên.`
          }
        />
      )}

      {filtered.length > 0 && (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-sm">
          {paging.paged.map((row) => (
            <AnnouncementRow
              key={row.id}
              row={row}
              onOpen={() => setPanel({ mode: "view", row })}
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
          unit="tin"
          onPageChange={paging.setPage}
          pageSizeOptions={LIST_PAGE_SIZE_OPTIONS}
          onPageSizeChange={paging.setPageSize}
        />
      )}

      <SidePanel
        open={panel !== null}
        title={
          panel?.mode === "new" ? t`Tin mới` : panel?.mode === "edit" ? t`Sửa tin` : t`Thông báo`
        }
        subtitle={panel && panel.mode !== "new" ? panel.row.title : undefined}
        onClose={closePanel}
        size="lg"
        guard={panel?.mode !== "view"}
      >
        {panel && (
          <AnnouncementForm
            key={panel.mode === "new" ? "new" : `${panel.mode}-${panel.row.id}`}
            row={panel.mode === "new" ? null : panel.row}
            readOnly={panel.mode === "view"}
            onEdit={() => panel.mode === "view" && setPanel({ mode: "edit", row: panel.row })}
            onCancel={() =>
              setPanel(panel.mode === "edit" ? { mode: "view", row: panel.row } : null)
            }
            onSaved={() => {
              closePanel();
              invalidate();
            }}
            onDelete={
              panel.mode === "edit"
                ? async () => {
                    const ok = await confirm({
                      title: t`Bạn có chắc muốn xoá "${panel.row.title}"?`,
                      description: t`Hành động này không thể hoàn tác.`,
                      confirmLabel: t`Xoá`,
                      destructive: true,
                    });
                    if (ok) deleteM.mutate(panel.row.id);
                  }
                : undefined
            }
          />
        )}
      </SidePanel>
    </div>
  );
}

function AnnouncementRow({ row, onOpen }: { row: Announcement; onOpen: () => void }) {
  const status = statusOf(row);
  const level = ANNOUNCEMENT_LEVELS.find((l) => l.value === row.level)?.label ?? row.level;
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="block w-full p-3 text-left transition-colors hover:bg-soft"
      >
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{row.title}</p>
          <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">
            {postExcerpt(row.body, 200)}
          </p>
          {(row.published_at || row.expires_at) && (
            <p className="mt-0.5 text-xs text-muted-foreground/80">
              {row.published_at && t`Đăng ${fmt(row.published_at)}`}
              {row.published_at && row.expires_at && " · "}
              {row.expires_at && t`Hết hạn ${fmt(row.expires_at)}`}
            </p>
          )}
          <div className="mt-2 flex flex-wrap justify-end gap-1.5">
            <Chip tone={LEVEL_TONE[row.level]} icon={<IconBell />}>
              {level}
            </Chip>
            <Chip
              tone={STATUS_TONE[status]}
              icon={
                status === "live" ? (
                  <IconCheck />
                ) : status === "scheduled" ? (
                  <IconCalendar />
                ) : status === "expired" ? (
                  <IconClock />
                ) : (
                  <IconPencil />
                )
              }
            >
              {STATUS_LABEL[status]}
            </Chip>
            {row.is_public && (
              <Chip tone="primary" icon={<IconGlobe />}>
                Public
              </Chip>
            )}
          </div>
        </div>
      </button>
    </li>
  );
}

function AnnouncementForm({
  row,
  readOnly,
  onEdit,
  onCancel,
  onSaved,
  onDelete,
}: {
  row: Announcement | null;
  readOnly: boolean;
  onEdit: () => void;
  onCancel: () => void;
  onSaved: () => void;
  onDelete?: () => void;
}) {
  const toast = useToast();
  const [title, setTitle] = useState(row?.title ?? "");
  const [body, setBody] = useState(row?.body ?? "");
  const [level, setLevel] = useState<AnnouncementLevel>(row?.level ?? "info");
  const [isPublic, setIsPublic] = useState(row?.is_public ?? false);
  const [publishedAt, setPublishedAt] = useState<string>(
    row?.published_at ? toLocalInput(row.published_at) : "",
  );
  const [expiresAt, setExpiresAt] = useState<string>(
    row?.expires_at ? toLocalInput(row.expires_at) : "",
  );
  const [publishNow, setPublishNow] = useState(false);

  const saveM = useMutation({
    mutationFn: async () => {
      const draft = {
        title: title.trim(),
        body: body.trim(),
        level,
        is_public: isPublic,
        published_at: publishNow
          ? new Date().toISOString()
          : publishedAt
            ? new Date(publishedAt).toISOString()
            : null,
        expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
      };
      if (row) {
        await updateAnnouncement(row.id, draft);
      } else {
        await createAnnouncement(draft);
      }
    },
    onSuccess: () => {
      toast.success(row ? t`Đã cập nhật tin` : t`Đã tạo tin`);
      onSaved();
    },
    onError: (e) => toast.error(t`Không lưu được`, { description: (e as Error).message }),
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (title.trim() && body.trim()) saveM.mutate();
      }}
      className="space-y-3"
    >
      <ReadOnlyFieldset readOnly={readOnly}>
        <div className="space-y-2">
          <Label htmlFor="ann-title" required>
            {t`Tiêu đề`}
          </Label>
          <Input
            id="ann-title"
            icon={<IconScroll />}
            required
            maxLength={200}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="ann-body" required>
            {t`Nội dung`}
          </Label>
          <Suspense fallback={<p className="text-sm text-muted-foreground">…</p>}>
            <MarkdownEditor
              value={body}
              onChange={(v) => setBody(v.slice(0, 20000))}
              height={420}
              preview="edit"
              placeholder={t`Nội dung thông báo (hỗ trợ Markdown: ## tiêu đề, - danh sách, > trích dẫn, **đậm**)`}
            />
          </Suspense>
        </div>

        <div className="space-y-2">
          <Label htmlFor="ann-level">{t`Mức độ`}</Label>
          <Select
            id="ann-level"
            icon={<IconBell />}
            value={level}
            onChange={(e) => setLevel(e.target.value as AnnouncementLevel)}
          >
            {ANNOUNCEMENT_LEVELS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>
        </div>

        <label className="flex items-start gap-3">
          <CheckControl
            type="checkbox"
            checked={isPublic}
            onChange={(e) => setIsPublic(e.target.checked)}
            className="mt-0.5"
          />
          <span>
            <span className="font-medium">{t`Public — hiện ở /changelog`}</span>
            <span className="block text-sm text-muted-foreground">
              {t`Anon đọc được. Bật khi đây là cập nhật muốn quảng bá ra ngoài.`}
            </span>
          </span>
        </label>

        <div className="space-y-2">
          <Label htmlFor="ann-published">{t`Lịch đăng`}</Label>
          <DateTimePicker
            id="ann-published"
            value={publishedAt}
            onChange={(v) => {
              setPublishedAt(v);
              setPublishNow(false);
            }}
            disabled={publishNow}
          />
          <label className="flex items-start gap-3">
            <CheckControl
              type="checkbox"
              checked={publishNow}
              onChange={(e) => setPublishNow(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              <span className="font-medium">{t`Đăng ngay`}</span>
              <span className="block text-sm text-muted-foreground">
                <Trans>
                Đăng khi bấm Lưu. Để trống lịch đăng và bỏ chọn = lưu nháp.
                </Trans>
              </span>
            </span>
          </label>
        </div>
        <div className="space-y-2">
          <Label htmlFor="ann-expires">{t`Hết hạn (tuỳ chọn)`}</Label>
          <DateTimePicker
            id="ann-expires"
            value={expiresAt}
            onChange={setExpiresAt}
          />
        </div>
      </ReadOnlyFieldset>

      <ViewEditActions
        readOnly={readOnly}
        onEdit={onEdit}
        onCancel={onCancel}
        onDelete={onDelete}
        saving={saveM.isPending}
        canSave={!!title.trim() && !!body.trim()}
        saveLabel={row ? t`Lưu` : t`Tạo`}
      />
    </form>
  );
}

function toLocalInput(iso: string): string {
  // YYYY-MM-DDTHH:mm — datetime-local input. Drop seconds + tz.
  const d = new Date(iso);
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
