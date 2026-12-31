import { PageHeader } from "@/components/PageHeader";
import { ListItemRow } from "@/components/ListItemRow";
import { DividedList } from "@/components/DividedList";
import { FilterGroup } from "@/components/form/FilterGroup";
import { TextAreaField } from "@/components/form/TextAreaField";
import { FormSection } from "@/components/form/FormSection";
import { TextField } from "@/components/form/TextField";
import { SelectRow } from "@/components/form/SelectRow";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { AppHeader } from "@/components/AppHeader";
import { PageGuide } from "@/components/PageGuide";
import { PAGE_GUIDE_FRAME, PAGE_GUIDE_SPACE } from "@/components/pageGuideLayout";
import { Chip, type ChipTone } from "@/components/Chip";
import { CollapsibleFilters } from "@/components/CollapsibleFilters";
import { useConfirm } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { Fab } from "@/components/Fab";
import {
  IconAward,
  IconBell,
  IconCheck,
  IconHelp,
  IconMail,
  IconPencil,
  IconScroll,
  IconSearch,
  IconTag,
  IconTrash,
} from "@/components/icons";
import { Pagination } from "@/components/Pagination";
import { SearchInput } from "@/components/SearchInput";
import { SidePanel } from "@/components/SidePanel";
import { useToast } from "@/components/Toast";
import { ReadOnlyFieldset } from "@/components/ui/readonly-fieldset";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ViewEditActions } from "@/components/ui/view-edit-actions";
import { useAuth } from "@/hooks/useAuth";
import {
  LIST_PAGE_SIZE_OPTIONS,
  useClientPaging,
} from "@/hooks/useClientPaging";
import {
  deleteMyFeedback,
  listMyFeedback,
  submitFeedback,
  updateMyFeedback,
  type FeedbackCategory,
  type FeedbackStatus,
  type MyFeedbackRow,
} from "@/lib/queries/feedback";
import { unaccent } from "@/lib/unaccent";

import { t } from "@lingui/core/macro";
import { msg } from "@lingui/core/macro";
import { lazyMessages } from "@/lib/i18n/lazy";
import { Trans } from "@lingui/react/macro";
import "@/pages/account-feedback.css";
const CATEGORY_LABEL: Record<FeedbackCategory, string> = lazyMessages({
  bug: msg`Lỗi / sự cố`,
  idea: msg`Đề xuất / ý kiến`,
  question: msg`Câu hỏi`,
  other: msg`Khác`,
}) as Record<FeedbackCategory, string>;
const CATEGORIES = Object.keys(CATEGORY_LABEL) as FeedbackCategory[];

const CATEGORY_STYLE: Record<
  FeedbackCategory,
  { tone: ChipTone; icon: React.ComponentType<{ className?: string }> }
> = {
  bug: { tone: "danger", icon: IconBell },
  idea: { tone: "warning", icon: IconAward },
  question: { tone: "info", icon: IconHelp },
  other: { tone: "neutral", icon: IconMail },
};

/**
 * Trạng thái hiện cho người gửi. "spam" là nhãn nội bộ của quản trị nên gộp
 * vào "Đã xem" — không hiện nguyên văn cho người gửi.
 */
const STATUS_VIEW: Record<FeedbackStatus, { label: string; tone: ChipTone }> = {
  new: { label: "Chờ xem", tone: "warning" },
  seen: { label: "Đã xem", tone: "info" },
  resolved: { label: "Đã xử lý", tone: "success" },
  spam: { label: "Đã xem", tone: "neutral" },
};
const STATUS_FILTERS: Array<{
  value: "" | "new" | "seen" | "resolved";
  label: string;
}> = [
  { value: "", label: "Mọi trạng thái" },
  { value: "new", label: "Chờ xem" },
  { value: "seen", label: "Đã xem" },
  { value: "resolved", label: "Đã xử lý" },
];

const fmt = (iso: string) => new Date(iso).toLocaleDateString("vi-VN");
/** Còn sửa / xoá được khi quản trị chưa xem. */
const isEditable = (r: MyFeedbackRow) => r.status === "new";

type PanelState =
  null | { mode: "new" } | { mode: "view" | "edit"; row: MyFeedbackRow };

/**
 * /gop-y — danh sách góp ý của chính mình (đủ thêm / xem / sửa / xoá), bố cục
 * theo Danh bạ: tìm kiếm + phễu lọc, danh sách chia vạch, phân trang, nút nổi
 * "Gửi góp ý", bấm dòng mở ngăn kéo xem rồi mới sửa. Góp ý chỉ sửa / xoá được
 * khi quản trị chưa xem.
 */
export default function MyFeedback() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const [panel, setPanel] = useState<PanelState>(null);
  const closePanel = () => setPanel(null);

  const {
    data = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["my-feedback"],
    queryFn: () => listMyFeedback(),
    enabled: !!user?.id,
  });

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"" | "new" | "seen" | "resolved">("");
  const [category, setCategory] = useState<FeedbackCategory | "">("");

  const filtered = useMemo(() => {
    const q = unaccent(search.trim()).toLowerCase();
    return data.filter((r) => {
      const view = r.status === "spam" ? "seen" : r.status;
      return (
        (!status || view === status) &&
        (!category || r.category === category) &&
        (!q ||
          unaccent(`${r.message} ${r.admin_reply ?? ""}`)
            .toLowerCase()
            .includes(q))
      );
    });
  }, [data, search, status, category]);
  const paging = useClientPaging(filtered);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["my-feedback"] });

  const delM = useMutation({
    mutationFn: (id: string) => deleteMyFeedback(id),
    onSuccess: () => {
      void invalidate();
      closePanel();
      toast.success(t`Đã xoá góp ý`);
    },
    onError: (e) =>
      toast.error(t`Không xoá được`, { description: (e as Error).message }),
  });

  return (
    <div className={`min-h-dvh bg-background pb-[env(safe-area-inset-bottom)] lg:pl-72 ${PAGE_GUIDE_SPACE}`}>
      <AppHeader pageGuide />
      <main className={`account-feedback app-frame container max-w-none space-y-3 px-4 pb-4 pt-2 lg:pb-6 ${PAGE_GUIDE_FRAME}`}>
        <PageHeader icon={<IconMail className="h-7 w-7" />} title={t`Góp ý của tôi`} description={t`Góp ý, báo lỗi bạn đã gửi và phản hồi.`} helpLink={<PageGuide page="gop-y" />} />
        <Fab onClick={() => setPanel({ mode: "new" })} label={t`Gửi góp ý`} />

        <SidePanel
          open={panel !== null}
          title={
            panel?.mode === "new"
              ? t`Gửi góp ý`
              : panel?.mode === "edit"
                ? t`Sửa góp ý`
                : t`Góp ý của tôi`
          }
          subtitle={
            panel?.mode === "new"
              ? t`Mọi phản hồi đều giúp app tốt hơn. Viết ngắn cũng được.`
              : undefined
          }
          onClose={closePanel}
          guard={panel?.mode !== "view"}
          size="narrow"
          className="account-feedback-panel"
        >
          {panel && (
            <FeedbackForm
              key={
                panel.mode === "new" ? "new" : `${panel.mode}-${panel.row.id}`
              }
              row={panel.mode === "new" ? null : panel.row}
              readOnly={panel.mode === "view"}
              onSaved={() => {
                closePanel();
                void invalidate();
              }}
              onCancel={() =>
                setPanel(
                  panel.mode === "edit"
                    ? { mode: "view", row: panel.row }
                    : null,
                )
              }
              onEdit={() =>
                panel.mode === "view" &&
                setPanel({ mode: "edit", row: panel.row })
              }
              onDelete={
                panel.mode === "edit"
                  ? async () => {
                      const ok = await confirm({
                        title: t`Bạn có chắc muốn xoá góp ý này?`,
                        description: t`Quản trị sẽ không còn thấy nó.`,
                        confirmLabel: t`Xoá`,
                        destructive: true,
                      });
                      if (ok) delM.mutate(panel.row.id);
                    }
                  : undefined
              }
              deleting={delM.isPending}
            />
          )}
        </SidePanel>

        <CollapsibleFilters
          activeCount={(status ? 1 : 0) + (category ? 1 : 0)}
          onReset={() => {
            setStatus("");
            setCategory("");
            paging.patchAndResetPage({});
          }}
          title={t`Lọc góp ý`}
          search={(toggle) => (
            <SearchInput
              label={t`Tìm góp ý`}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                paging.patchAndResetPage({});
              }}
              placeholder={t`Tìm góp ý, phản hồi…`}
              rightSlot={toggle}
            />
          )}
        >
          <FilterGroup>
          
            <Select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as typeof status);
                paging.patchAndResetPage({});
              }}
              aria-label={t`Lọc theo trạng thái`}
              icon={<IconCheck />}
              className="w-full"
            >
              {STATUS_FILTERS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>
            <Select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value as FeedbackCategory | "");
                paging.patchAndResetPage({});
              }}
              aria-label={t`Lọc theo loại`}
              icon={<IconTag />}
              className="w-full"
            >
              <option value="">{t`Mọi loại`}</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABEL[c]}
                </option>
              ))}
            </Select>
          
        
          </FilterGroup>
        </CollapsibleFilters>

        {isLoading && (
          <div className="rounded-xl border bg-card p-4 shadow-sm">
            <p className="text-muted-foreground">{t`Đang tải…`}</p>
          </div>
        )}
        {error && <ErrorState error={error} onRetry={() => void refetch()} />}

        {!isLoading && !error && data.length === 0 && (
          <EmptyState
            icon={<IconScroll className="h-10 w-10" />}
            title={t`Bạn chưa gửi góp ý nào`}
            description={t`Bấm “Gửi góp ý” để viết góp ý hoặc báo lỗi. Trạng thái xử lý và phản hồi của quản trị sẽ hiện ở đây.`}
          />
        )}
        {!isLoading && data.length > 0 && filtered.length === 0 && (
          <EmptyState
            icon={<IconSearch className="h-10 w-10" />}
            title={t`Không có góp ý nào khớp`}
            description={t`Thử bỏ bớt bộ lọc hoặc từ khoá.`}
          />
        )}

        {filtered.length > 0 && (
          <DividedList as="ul" inset="icon" className="account-feedback-list rounded-2xl border shadow-sm">
            {paging.paged.map((r) => (
              <FeedbackRowItem
                key={r.id}
                row={r}
                onOpen={() => setPanel({ mode: "view", row: r })}
                onEdit={() => setPanel({ mode: "edit", row: r })}
                onDelete={async () => {
                  const ok = await confirm({ title: t`Bạn có chắc muốn xoá góp ý này?`, description: t`Quản trị sẽ không còn thấy nó.`, confirmLabel: t`Xoá`, destructive: true });
                  if (ok) delM.mutate(r.id);
                }}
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
            unit={t`góp ý`}
            onPageChange={paging.setPage}
            pageSizeOptions={LIST_PAGE_SIZE_OPTIONS}
            onPageSizeChange={paging.setPageSize}
          />
        )}
      </main>
    </div>
  );
}

function FeedbackRowItem({
  row,
  onOpen,
  onEdit,
  onDelete,
}: {
  row: MyFeedbackRow;
  onOpen: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const st = STATUS_VIEW[row.status];
  const ItemIcon = CATEGORY_STYLE[row.category].icon;
  return (
    <ListItemRow onClick={onOpen} tapClassName="account-feedback-row min-h-[64px] items-start gap-3 px-3 py-2.5" label={t`Thao tác với góp ý`} actions={isEditable(row) ? [
      { label: t`Sửa`, icon: <IconPencil />, onSelect: onEdit },
      { label: t`Xoá`, icon: <IconTrash />, onSelect: onDelete },
    ] : undefined}>
        <span className={`feedback-icon feedback-icon-${row.category}`} aria-hidden="true"><ItemIcon className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <p className="line-clamp-1 whitespace-pre-wrap break-words font-medium">
            {row.message}
          </p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {st.label} · {fmt(row.created_at)}{row.admin_reply ? ` · ${t`Có phản hồi`}` : ""}
          </p>
        </div>
    </ListItemRow>
  );
}

function FeedbackForm({
  row,
  readOnly,
  onSaved,
  onCancel,
  onEdit,
  onDelete,
  deleting,
}: {
  /** null = gửi mới. */
  row: MyFeedbackRow | null;
  readOnly: boolean;
  onSaved: () => void;
  onCancel: () => void;
  onEdit: () => void;
  onDelete?: () => void;
  deleting?: boolean;
}) {
  const toast = useToast();
  const [message, setMessage] = useState(row?.message ?? "");
  const [category, setCategory] = useState<FeedbackCategory>(
    row?.category ?? "idea",
  );
  const [contact, setContact] = useState(row?.contact ?? "");

  const save = useMutation({
    mutationFn: () => {
      const payload = {
        message: message.trim(),
        category,
        contact: contact.trim() || null,
      };
      return row
        ? updateMyFeedback(row.id, payload)
        : submitFeedback({
            ...payload,
            pageUrl:
              typeof window === "undefined" ? null : window.location.href,
          });
    },
    onSuccess: () => {
      toast.success(row ? t`Đã cập nhật góp ý` : t`Đã gửi góp ý`, {
        description: row
          ? undefined
          : t`Cảm ơn bạn — chúng tôi sẽ xem sớm nhất.`,
      });
      onSaved();
    },
    onError: (e) =>
      toast.error(t`Không lưu được`, { description: (e as Error).message }),
  });

  const st = row ? STATUS_VIEW[row.status] : null;

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (message.trim() && !save.isPending) save.mutate();
      }}
    >
      <ReadOnlyFieldset readOnly={readOnly}>
        <FormSection>
          <SelectRow
            id="fb-category"
            label={t`Loại phản hồi`}
            icon={<IconTag />}
            value={category}
            onChange={(e) => setCategory(e.target.value as FeedbackCategory)}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABEL[c]}
              </option>
            ))}
          </SelectRow>
          <TextAreaField id="fb-message" label={t`Nội dung`} icon={<IconScroll />}>
            <Textarea
              id="fb-message"
              required
              maxLength={5000}
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={t`Vd: Khi bấm 'Lưu' thì hiện trang trắng, hoặc app thiếu chỗ ghi 'tên thường gọi'…`}
            />
          </TextAreaField>
          <TextField
            id="fb-contact"
            label={t`Cách liên lạc lại (tuỳ chọn)`}
            icon={<IconMail />}
            maxLength={200}
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder={t`Email / số điện thoại / Zalo`}
            note={t`Chỉ quản trị xem được; không hiện cho người khác trong họ.`}
          />
        </FormSection>
      </ReadOnlyFieldset>

      {row && st && (
        <div className="space-y-2 rounded-xl border bg-muted/30 p-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <Chip
              tone={st.tone}
              icon={row.status === "new" ? <IconBell /> : <IconCheck />}
            >
              {st.label}
            </Chip>
            <span className="text-xs text-muted-foreground">
              <Trans>
              Gửi ngày {fmt(row.created_at)}
              </Trans>
            </span>
          </div>
          {row.admin_reply ? (
            <div className="space-y-1 rounded-lg border border-primary/20 bg-primary/5 p-2.5">
              <p className="text-xs font-medium text-primary">
                Phản hồi từ quản trị
                {row.replied_at ? ` · ${fmt(row.replied_at)}` : ""}
              </p>
              <p className="whitespace-pre-wrap break-words text-sm">
                {row.admin_reply}
              </p>
            </div>
          ) : row.status === "resolved" ? (
            <p className="text-xs text-muted-foreground">
              Quản trị đã xử lý
              {row.resolved_at ? t` ngày ${fmt(row.resolved_at)}` : ""}.
            </p>
          ) : row.status === "new" ? (
            <p className="text-xs text-muted-foreground">
              {t`Quản trị chưa xem. Bạn vẫn sửa hoặc xoá được góp ý này.`}
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              {t`Quản trị đã xem nên góp ý này không sửa hoặc xoá được nữa.`}
            </p>
          )}
        </div>
      )}

      <ViewEditActions
        readOnly={readOnly}
        canEdit={!row || isEditable(row)}
        onEdit={onEdit}
        onCancel={onCancel}
        cancelLabel={t`Huỷ`}
        onDelete={onDelete}
        deleteDisabled={deleting}
        saving={save.isPending}
        canSave={message.trim().length > 0}
        saveLabel={row ? t`Lưu` : t`Gửi`}
      />
    </form>
  );
}
