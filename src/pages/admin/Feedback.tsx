import { ADMIN_ROW_CLASS, AdminRowContent } from "@/pages/admin/AdminRowContent";
import { FilterGroup } from "@/components/form/FilterGroup";
import { TextAreaField } from "@/components/form/TextAreaField";
import { FormSection } from "@/components/form/FormSection";
import { FieldRow } from "@/components/form/FieldRow";
import { TextField } from "@/components/form/TextField";
import { AdminDrawerActions } from "@/pages/admin/AdminDrawerActions";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { Chip, type ChipTone } from "@/components/Chip";
import { DividedList } from "@/components/DividedList";
import { ListItemRow } from "@/components/ListItemRow";
import { CollapsibleFilters } from "@/components/CollapsibleFilters";
import { EmptyState } from "@/components/EmptyState";
import {
  IconBell,
  IconBellOff,
  IconCalendar,
  IconCheck,
  IconFlame,
  IconHelp,
  IconMail,
  IconPencil,
  IconScroll,
  IconSearch,
  IconSparkles,
  IconTag,
  IconUser,
} from "@/components/icons";
import { Pagination } from "@/components/Pagination";
import { SearchInput } from "@/components/SearchInput";
import { SidePanel } from "@/components/SidePanel";
import { useToast } from "@/components/Toast";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ReadOnlyFieldset } from "@/components/ui/readonly-fieldset";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { LIST_PAGE_SIZE_OPTIONS, useClientPaging, useSearchBox } from "@/hooks/useClientPaging";
import { useUrlState } from "@/hooks/useUrlState";
import {
  getFeedbackSenders,
  listFeedback,
  updateFeedback,
  type FeedbackCategory,
  type FeedbackRow,
  type FeedbackSender,
  type FeedbackStatus,
} from "@/lib/queries/feedback";
import { queryKeys } from "@/lib/queries/keys";
import { unaccent } from "@/lib/unaccent";
import { RefreshIconButton } from "@/pages/admin/shared";

import { t } from "@lingui/core/macro";
import { msg } from "@lingui/core/macro";
import { lazyMessages } from "@/lib/i18n/lazy";
const FEEDBACK_STATUS_LABEL: Record<FeedbackStatus, string> = lazyMessages({
  new: msg`Mới`,
  seen: msg`Đã xem`,
  resolved: msg`Đã xử lý`,
  spam: "Spam",
}) as Record<FeedbackStatus, string>;

const FEEDBACK_CATEGORY_LABEL: Record<FeedbackCategory, string> = lazyMessages({
  bug: msg`Lỗi`,
  idea: msg`Ý kiến`,
  question: msg`Câu hỏi`,
  other: msg`Khác`,
}) as Record<FeedbackCategory, string>;

/** Màu chip + icon trạng thái: mới = vàng (cần xem); xử lý xong = xanh; spam = xám. */
const STATUS_STYLE: Record<
  FeedbackStatus,
  { tone: ChipTone; icon: React.ComponentType<{ className?: string }> }
> = {
  new: { tone: "warning", icon: IconBell },
  seen: { tone: "info", icon: IconCheck },
  resolved: { tone: "success", icon: IconCheck },
  spam: { tone: "neutral", icon: IconBellOff },
};

const CATEGORY_STYLE: Record<
  FeedbackCategory,
  { tone: ChipTone; icon: React.ComponentType<{ className?: string }> }
> = {
  bug: { tone: "danger", icon: IconFlame },
  idea: { tone: "info", icon: IconSparkles },
  question: { tone: "violet", icon: IconHelp },
  other: { tone: "neutral", icon: IconMail },
};

const STATUSES = ["all", "new", "seen", "resolved", "spam"] as const;

/** Trạng thái ngăn kéo: xem (chỉ đọc) hoặc sửa (đổi trạng thái / ghi chú nội bộ). */
type PanelState = { mode: "view" | "edit"; row: FeedbackRow } | null;

const formatTime = (iso: string) =>
  new Date(iso).toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

export function FeedbackTab() {
  const qc = useQueryClient();
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: queryKeys.adminFeedback(),
    queryFn: () => listFeedback(),
    staleTime: 30_000,
  });
  // Phân giải người gửi (tên + email) cho mọi feedback có user_id để admin
  // biết là ai mà hỗ trợ (vd mở khoá giới hạn dòng họ).
  const senderIds = (data ?? []).map((r) => r.user_id);
  const { data: senders } = useQuery({
    queryKey: ["feedback-senders", senderIds],
    queryFn: () => getFeedbackSenders(senderIds),
    enabled: senderIds.some(Boolean),
  });

  const { q, text, setText } = useSearchBox();
  const [statusRaw] = useUrlState("status", "new");
  const statusFilter = (
    (STATUSES as readonly string[]).includes(statusRaw) ? statusRaw : "new"
  ) as FeedbackStatus | "all";
  const [panel, setPanel] = useState<PanelState>(null);
  const closePanel = () => setPanel(null);

  const filtered = useMemo(() => {
    const needle = unaccent(q.trim());
    return (data ?? []).filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (!needle) return true;
      return unaccent(
        `${r.message} ${r.contact ?? ""} ${r.page_path ?? ""} ${r.admin_note ?? ""}`,
      ).includes(needle);
    });
  }, [data, q, statusFilter]);
  const paging = useClientPaging(filtered);

  const counts = useMemo(() => {
    const c: Record<FeedbackStatus, number> = { new: 0, seen: 0, resolved: 0, spam: 0 };
    for (const r of data ?? []) c[r.status]++;
    return c;
  }, [data]);

  if (isLoading) {
    return (
      <div className="rounded-xl border bg-card p-4 shadow-sm">
        <p className="text-muted-foreground">{t`Đang tải…`}</p>
      </div>
    );
  }
  if (error) {
    return (
      <Alert variant="destructive">
        <AlertDescription>{(error as Error).message}</AlertDescription>
      </Alert>
    );
  }

  const senderOf = (r: FeedbackRow) => (r.user_id ? senders?.get(r.user_id) : undefined);

  return (
    <div className="space-y-3">
      {/* Trạng thái nằm trong ngăn kéo của phễu (mặc định chỉ xem "Mới") — như Danh bạ. */}
      <CollapsibleFilters
        activeCount={statusFilter !== "new" ? 1 : 0}
        onReset={() => paging.patchAndResetPage({ status: null })}
        title={t`Lọc góp ý`}
        search={(toggle) => (
          <SearchInput
            label={t`Tìm trong nội dung / liên hệ / ghi chú`}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t`Tìm góp ý, email…`}
            rightSlot={
              <>
                <RefreshIconButton onClick={() => refetch()} busy={isFetching} compact />
                {toggle}
              </>
            }
          />
        )}
      >
          <FilterGroup>
        
          <Select
            value={statusFilter}
            onChange={(e) => paging.patchAndResetPage({ status: e.target.value })}
            aria-label={t`Lọc theo trạng thái`}
            icon={<IconTag />}
            className="w-full"
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s === "all" ? t`Tất cả` : FEEDBACK_STATUS_LABEL[s]} ({s === "all" ? (data?.length ?? 0) : counts[s]})
              </option>
            ))}
          </Select>
          {(data?.length ?? 0) >= 500 && (
            <p className="field-row-hint">{t`Đang giới hạn 500 góp ý mới nhất.`}</p>
          )}
        
      
          </FilterGroup>
        </CollapsibleFilters>

      {filtered.length === 0 && (
        <EmptyState
          icon={<IconSearch className="h-10 w-10" />}
          title={
            data?.length === 0 ? t`Chưa có góp ý nào` : t`Không có góp ý nào khớp`
          }
          description={
            data?.length === 0
              ? t`Chờ người dùng gửi.`
              : t`Thử đổi trạng thái hoặc bỏ bớt từ khoá.`
          }
        />
      )}

      {filtered.length > 0 && (
        <DividedList as="ul" inset="icon" className="border shadow-sm">
          {paging.paged.map((r) => (
            <FeedbackRowItem
              key={r.id}
              row={r}
              sender={senderOf(r)}
              onOpen={() => setPanel({ mode: "view", row: r })}
              onEdit={() => setPanel({ mode: "edit", row: r })}
            />
          ))}
        </DividedList>
      )}

      {filtered.length > 0 && (
        <Pagination
          page={paging.page}
          totalPages={paging.totalPages}
          total={paging.total}
          pageSize={paging.pageSize}
          onPageChange={paging.setPage}
          pageSizeOptions={LIST_PAGE_SIZE_OPTIONS}
          onPageSizeChange={paging.setPageSize}
        />
      )}

      <SidePanel
        open={panel !== null}
        title={panel?.mode === "edit" ? t`Xử lý góp ý` : t`Góp ý`}
        subtitle={(panel ? formatTime(panel.row.created_at) : undefined) ?? t`Ý kiến người dùng.`}
        onClose={closePanel}
        guard={panel?.mode === "edit"}
      >
        {panel && (
          <FeedbackForm
            key={`${panel.mode}-${panel.row.id}`}
            row={panel.row}
            sender={senderOf(panel.row)}
            readOnly={panel.mode === "view"}
            onEdit={() => setPanel({ mode: "edit", row: panel.row })}
            onCancel={() =>
              setPanel(panel.mode === "edit" ? { mode: "view", row: panel.row } : null)
            }
            onSaved={() => {
              closePanel();
              qc.invalidateQueries({ queryKey: queryKeys.adminFeedback() });
            }}
          />
        )}
      </SidePanel>
    </div>
  );
}

function FeedbackRowItem({
  row,
  sender,
  onOpen,
  onEdit,
}: {
  row: FeedbackRow;
  sender?: FeedbackSender;
  onOpen: () => void;
  onEdit: () => void;
}) {
  const st = STATUS_STYLE[row.status];
  const cat = CATEGORY_STYLE[row.category];
  const StatusIcon = st.icon;
  const CatIcon = cat.icon;
  const who = row.user_id
    ? (sender?.display_name || sender?.email || t`Người dùng`)
    : t`Khách (chưa đăng nhập)`;
  return (
    <ListItemRow onClick={onOpen} multiline chevron label={t`Thao tác với góp ý`} actions={[
      { label: t`Sửa`, icon: <IconPencil />, onSelect: onEdit },
    ]} tapClassName={ADMIN_ROW_CLASS}>
        <AdminRowContent
          icon={<CatIcon />}
          aside={
            <>
              <Chip tone={cat.tone} icon={<CatIcon />}>{FEEDBACK_CATEGORY_LABEL[row.category]}</Chip>
              <Chip tone={st.tone} icon={<StatusIcon />}>{FEEDBACK_STATUS_LABEL[row.status]}</Chip>
            </>
          }
        >
          <span className="line-clamp-2 whitespace-pre-line font-medium">{row.message}</span>
          <span className="block truncate text-sm text-muted-foreground tabular-nums">{who} · {formatTime(row.created_at)}</span>
        </AdminRowContent>
    </ListItemRow>
  );
}

function FeedbackForm({
  row,
  sender,
  readOnly,
  onEdit,
  onCancel,
  onSaved,
}: {
  row: FeedbackRow;
  sender?: FeedbackSender;
  readOnly: boolean;
  onEdit: () => void;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [status, setStatus] = useState<FeedbackStatus>(row.status);
  const [note, setNote] = useState(row.admin_note ?? "");
  const [reply, setReply] = useState(row.admin_reply ?? "");

  const changed =
    status !== row.status ||
    note.trim() !== (row.admin_note ?? "").trim() ||
    reply.trim() !== (row.admin_reply ?? "").trim();

  const saveM = useMutation({
    mutationFn: () =>
      updateFeedback(row.id, {
        ...(status !== row.status ? { status } : {}),
        admin_note: note.trim() || null,
        ...(reply.trim() !== (row.admin_reply ?? "").trim()
          ? { admin_reply: reply.trim() || null }
          : {}),
      }),
    onSuccess: () => {
      toast.success(t`Đã cập nhật góp ý`);
      onSaved();
    },
    onError: (e) => toast.error(t`Không lưu được`, { description: (e as Error).message }),
  });

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (changed) saveM.mutate();
      }}
    >
      <ReadOnlyFieldset readOnly={readOnly}>
        <FormSection footer={readOnly && !row.admin_note ? t`Chưa có ghi chú nội bộ.` : undefined}>
        <TextAreaField id="fb-msg" label={t`Nội dung`} icon={<IconMail />}><Textarea id="fb-msg" value={row.message} readOnly /></TextAreaField>
        <>
          <>
            <TextField id="fb-cat" label={t`Phân loại`} icon={<IconTag />} value={FEEDBACK_CATEGORY_LABEL[row.category]} readOnly />
          </>
          <>
            <TextField id="fb-time" label={t`Thời gian`} icon={<IconCalendar />} value={formatTime(row.created_at)} readOnly />
          </>
        </>
        {row.contact && (
          <>
            <TextField id="fb-contact" label={t`Liên lạc`} icon={<IconMail />} value={row.contact} readOnly />
          </>
        )}
        <>
          <TextField
            id="fb-sender"
            label={t`Người gửi`}
            icon={<IconUser />}
            value={
              row.user_id
                ? [sender?.display_name, sender?.email].filter(Boolean).join(" · ") || t`(đang tải…)`
                : t`Khách (chưa đăng nhập)`
            }
            readOnly
          />
          {/* Mở thẳng Người dùng, lọc sẵn theo email để xem dòng họ + chỉnh giới hạn. */}
          {sender?.email && (
            <Link
              to={`/admin/nguoi-dung?q=${encodeURIComponent(sender.email)}`}
              className="flex min-h-11 items-center px-4 text-[15px] font-semibold text-primary hover:underline"
            >
              {t`Quản lý người dùng này ↗`}
            </Link>
          )}
        </>
        {row.clan_id && (
          <>
            <TextField id="fb-clan" label={t`Dòng họ`} value={row.clan_id} readOnly className="font-mono" />
            <Link to={`/clans/${row.clan_id}`} className="flex min-h-11 items-center px-4 text-[15px] font-semibold text-primary hover:underline">
              {t`Mở dòng họ ↗`}
            </Link>
          </>
        )}
        {(row.page_path || row.app_version) && (
          <>
            {row.page_path && (
              <>
                <TextField id="fb-page" label="Trang" value={row.page_path} readOnly className="font-mono" />
              </>
            )}
            {row.app_version && (
              <>
                <TextField id="fb-ver" label={t`Phiên bản`} value={row.app_version} readOnly className="font-mono" />
              </>
            )}
          </>
        )}
        {row.user_agent && <TextField id="fb-agent" label="UA" value={row.user_agent} readOnly className="font-mono" />}
        <FieldRow id="fb-status" label={t`Trạng thái`} icon={<IconCheck />}>
          <Select
            id="fb-status"
            value={status}
            onChange={(e) => setStatus(e.target.value as FeedbackStatus)}
          >
            {(Object.keys(FEEDBACK_STATUS_LABEL) as FeedbackStatus[]).map((s) => (
              <option key={s} value={s}>
                {FEEDBACK_STATUS_LABEL[s]}
              </option>
            ))}
          </Select>
        </FieldRow>
        <TextAreaField id="fb-reply" label={t`Phản hồi cho người gửi (người gửi sẽ thấy)`} icon={<IconMail />}>
          <Textarea
            id="fb-reply"
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            placeholder={t`Vd: Cảm ơn bạn, lỗi này đã được sửa ở bản mới nhất.`}
            maxLength={2000}
          />
        </TextAreaField>
        <TextAreaField id="fb-note" label={t`Ghi chú nội bộ (chỉ admin xem)`} icon={<IconScroll />} note={!row.user_id ? t`Góp ý này gửi khi chưa đăng nhập nên người gửi không xem lại được phản hồi.` : undefined}>
          <Textarea
            id="fb-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t`Ghi chú nội bộ…`}
            maxLength={4000}
          />
        </TextAreaField>
        </FormSection>
      </ReadOnlyFieldset>

      <AdminDrawerActions
        readOnly={readOnly}
        onEdit={onEdit}
        onCancel={onCancel}
        saving={saveM.isPending}
        canSave={changed}
      />
    </form>
  );
}
