import { FilterGroup } from "@/components/form/FilterGroup";
import { TextAreaField } from "@/components/form/TextAreaField";
import { ActionRow } from "@/components/form/ActionRow";
import { FormActions } from "@/components/ui/form-actions";
import { SegmentedRadio } from "@/components/form/SegmentedRadio";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DatePicker } from "@/components/ui/date-picker";
import { useMemo, useState } from "react";

import { DetailHeaderCard } from "@/components/DetailHeaderCard";
import { DetailRows } from "@/components/DetailRows";
import { FormSection } from "@/components/form/FormSection";
import { FieldRow } from "@/components/form/FieldRow";
import { TextField } from "@/components/form/TextField";
import { FilterDrawer } from "@/components/FilterDrawer";
import { HeritageHubRow } from "@/components/HeritageHubRow";
import { useHubEmbedded } from "@/components/hubEmbed";
import { Fab } from "@/components/Fab";
import { Breadcrumb } from "@/components/Breadcrumb";
import { CollapsibleFilters } from "@/components/CollapsibleFilters";
import { FilterableSelect } from "@/components/FilterableSelect";
import { EmptyState } from "@/components/EmptyState";
import { IconCheck, IconDownload, IconPencil, IconSearch, IconTag, IconTrash, IconUpload, IconWallet, IconCalendar, IconFile, IconX, IconChevronDown } from "@/components/icons";
import { PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { SearchInput } from "@/components/SearchInput";
import { ListItemRow } from "@/components/ListItemRow";
import { useConfirm } from "@/components/ConfirmDialog";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { ReadOnlyFieldset } from "@/components/ui/readonly-fieldset";
import { Select } from "@/components/ui/select";
import { useAuth } from "@/hooks/useAuth";
import { canEditClan, useClanContext } from "@/hooks/useClanContext";
import {
  LIST_PAGE_SIZE_OPTIONS,
  useClientPaging,
  useSearchBox,
  useUrlFilter,
} from "@/hooks/useClientPaging";
import { unaccent } from "@/lib/unaccent";
import {
  createFundTransaction,
  deleteFundTransaction,
  listFundAudit,
  listFundTransactions,
  summarizeFund,
  updateFundTransaction,
  type FundDirection,
  type FundTransaction,
} from "@/lib/queries/clanFund";

import { t } from "@lingui/core/macro";
import { msg } from "@lingui/core/macro";
import { lazyMessages } from "@/lib/i18n/lazy";
/** Trạng thái ngăn kéo: thêm mới, xem (chỉ đọc) hoặc sửa một giao dịch. */
type PanelState =
  { mode: "new" } | { mode: "view" | "edit"; tx: FundTransaction } | null;

const AUDIT_ACTION_LABEL: Record<"insert" | "update" | "delete", string> =
  lazyMessages({
    insert: msg`Thêm`,
    update: msg`Sửa`,
    delete: msg`Xoá`,
  }) as Record<"insert" | "update" | "delete", string>;

function formatVnd(n: number): string {
  return new Intl.NumberFormat("vi-VN").format(n) + " đ";
}

export default function ClanFund() {
  const embedded = useHubEmbedded();
  const { clan } = useClanContext();
  const { user } = useAuth();
  const canEdit = canEditClan(clan);
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  // Ngăn kéo: thêm mới / xem (chỉ đọc) / sửa. Bấm dòng = xem; "Sửa" mới mở form sửa.
  const [panel, setPanel] = useState<PanelState>(null);
  const closePanel = () => setPanel(null);
  const [showAudit, setShowAudit] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(true);
  const [exporting, setExporting] = useState(false);

  const { data: txs = [], isLoading } = useQuery({
    queryKey: ["clan-fund", clan.id, user?.id ?? ""],
    queryFn: () => listFundTransactions(clan.id),
    enabled: !!user?.id,
  });
  const { data: audit = [] } = useQuery({
    queryKey: ["clan-fund-audit", clan.id],
    queryFn: () => listFundAudit(clan.id),
    enabled: showAudit && !!user?.id,
  });
  const summary = useMemo(() => summarizeFund(txs), [txs]);

  // Từ khoá tìm nằm trên URL (?q=) nên bấm Back vẫn giữ nguyên.
  const {
    q: search,
    text: searchText,
    setText: setSearchText,
  } = useSearchBox();
  const [dirFilter, setDirFilter] = useUrlFilter<FundDirection | "">("dir", "");
  const [fundFilter, setFundFilter] = useUrlFilter<string>("quy", "");
  const filtered = useMemo(() => {
    const q = unaccent(search.trim()).toLowerCase();
    return txs.filter(
      (t) =>
        (!dirFilter || t.direction === dirFilter) &&
        (!fundFilter || t.fund === fundFilter) &&
        (!q ||
          unaccent(`${t.fund} ${t.category ?? ""} ${t.note ?? ""} ${t.amount}`)
            .toLowerCase()
            .includes(q)),
    );
  }, [txs, search, dirFilter, fundFilter]);
  const paging = useClientPaging(filtered);

  const invalidate = () =>
    qc.invalidateQueries({ queryKey: ["clan-fund", clan.id] });

  // Xuất báo cáo Quỹ họ ra PDF (chia sẻ cho cả họ). Dynamic-import để không
  // kéo @react-pdf vào bundle khi chưa dùng.
  const onExportPdf = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const { downloadFundReportPdf } =
        await import("@/lib/pdf/exportFundReport");
      await downloadFundReportPdf(clan);
      toast.success(t`Đã xuất báo cáo Quỹ họ (PDF).`);
    } catch (e) {
      toast.error(t`Không xuất được PDF`, {
        description: (e as Error).message,
      });
    } finally {
      setExporting(false);
    }
  };

  const delM = useMutation({
    mutationFn: (id: string) => deleteFundTransaction(id),
    onSuccess: () => {
      invalidate();
      closePanel();
    },
    onError: (e) =>
      toast.error(t`Không xoá được`, { description: (e as Error).message }),
  });

  return (
    <div className="space-y-3">
      {!embedded && <Breadcrumb
        items={[
          { label: clan.name, to: `/clans/${clan.id}` },
          { label: t`Quỹ họ` },
        ]}
      />}
      {!embedded && <PageHeader
        icon={<IconWallet className="h-7 w-7" />}
        title={t`Quỹ họ`}
        description={t`Sổ thu/chi minh bạch — mọi thành viên đều xem được.`}
      />}

      {/* Tìm kiếm đặt TRÊN thẻ số dư. Lọc thu/chi, quỹ và Xuất PDF nằm trong ngăn kéo Tuỳ chọn (icon trong ô). */}
      <CollapsibleFilters
        activeCount={(dirFilter ? 1 : 0) + (fundFilter ? 1 : 0)}
        onReset={() => {
          paging.patchAndResetPage({ dir: null, quy: null });
        }}
        title={t`Tuỳ chọn sổ quỹ`}
        search={(toggle) => (
          <SearchInput
            label={t`Tìm giao dịch`}
            value={searchText}
            onChange={(e) => {
              setSearchText(e.target.value);
            }}
            placeholder={t`Tìm theo quỹ, mục đích, ghi chú, số tiền…`}
            rightSlot={toggle}
          />
        )}
      >
          <FilterGroup>
        
          <Select
            value={dirFilter}
            onChange={(e) => {
              setDirFilter(e.target.value as FundDirection | "");
            }}
            aria-label={t`Lọc thu / chi`}
            icon={<IconTag />}
            className="w-full"
          >
            <option value="">{t`Cả thu và chi`}</option>
            <option value="in">{t`Chỉ khoản thu`}</option>
            <option value="out">{t`Chỉ khoản chi`}</option>
          </Select>
          <FilterableSelect
            value={fundFilter}
            onChange={setFundFilter}
            icon={<IconWallet />}
            options={summary.byFund.map((f) => ({
              value: f.fund,
              label: f.fund,
            }))}
            emptyLabel={t`Mọi quỹ`}
            filterLabel={t`Lọc theo quỹ`}
            className="h-11 text-base"
          />
        
          </FilterGroup>
        <FilterGroup>
          <ActionRow
            icon={<IconDownload />}
            label={exporting ? t`Đang xuất…` : t`Xuất PDF sổ quỹ`}
            onClick={onExportPdf}
            disabled={exporting || txs.length === 0}
          />
        </FilterGroup>
        </CollapsibleFilters>

      {canEdit && <Fab onClick={() => setPanel({ mode: "new" })} label={t`Ghi giao dịch`} />}

      {/* Số dư + tổng thu/chi */}
      <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        <button type="button" aria-expanded={summaryOpen} onClick={() => setSummaryOpen((v) => !v)} className="flex w-full items-center justify-between border-b px-4 py-2.5 text-left">
        <span className="text-sm font-semibold">{t`Số dư hiện tại`}</span><IconChevronDown aria-hidden="true" className={`size-4 shrink-0 text-muted-foreground transition-transform ${summaryOpen ? "rotate-180" : ""}`} />
        </button>
        {summaryOpen && <>
        <div className="border-b px-4 py-2.5 text-center">
        <p
          className={`mt-1 text-3xl font-bold tabular-nums ${
            summary.balance >= 0
              ? "text-emerald-600 dark:text-emerald-400"
              : "text-destructive"
          }`}
        >
          {formatVnd(summary.balance)}
        </p>
        </div>
        <div className="grid grid-cols-2 text-center">
            <span className="px-2 py-2.5">
              <b className="text-emerald-600 dark:text-emerald-400 tabular-nums">
                {formatVnd(summary.totalIn)}
              </b>
              <span className="block text-sm text-muted-foreground">{t`Tổng thu`}</span>
            </span>
            <span className="relative px-2 py-2.5 before:absolute before:bottom-2 before:left-0 before:top-2 before:border-l">
              <b className="text-destructive tabular-nums">
                {formatVnd(summary.totalOut)}
              </b>
              <span className="block text-sm text-muted-foreground">{t`Tổng chi`}</span>
            </span>
        </div>
        {summary.byFund.length > 0 && (
          <div className="mx-4 border-t text-sm">
            {summary.byFund.map((f) => (
              <div
                key={f.fund}
                className="flex items-center justify-between gap-2 border-b last:border-0 py-2"
              >
                <span className="truncate text-muted-foreground">{f.fund}</span>
                <b className="shrink-0 tabular-nums">{formatVnd(f.balance)}</b>
              </div>
            ))}
          </div>
        )}
        </>}
      </div>

      <FilterDrawer
        open={panel !== null}
        title={
          panel?.mode === "new"
            ? t`Ghi giao dịch`
            : panel?.mode === "edit"
              ? t`Sửa giao dịch`
              : t`Giao dịch`
        }
        subtitle={
          panel?.mode ? t`Khoản thu / chi của quỹ họ.` : undefined
        }
        onClose={closePanel}
        guard={panel?.mode !== "view"}
        presentation="drawer"
        noFooter
      >
        {panel && (
          <FundForm
            key={panel.mode === "new" ? "new" : `${panel.mode}-${panel.tx.id}`}
            clanId={clan.id}
            tx={panel.mode === "new" ? null : panel.tx}
            readOnly={panel.mode === "view"}
            canEdit={canEdit}
            knownFunds={summary.byFund.map((f) => f.fund)}
            onSaved={() => {
              closePanel();
              invalidate();
            }}
            onCancel={() =>
              setPanel(
                panel.mode === "edit" ? { mode: "view", tx: panel.tx } : null,
              )
            }
            onEdit={() =>
              panel.mode === "view" && setPanel({ mode: "edit", tx: panel.tx })
            }
            onDelete={
              panel.mode === "edit"
                ? async () => {
                    const ok = await confirm({
                      title: t`Bạn có chắc muốn xoá giao dịch ${formatVnd(panel.tx.amount)}?`,
                      confirmLabel: t`Xoá`,
                      destructive: true,
                    });
                    if (ok) delM.mutate(panel.tx.id);
                  }
                : undefined
            }
          />
        )}
      </FilterDrawer>

      {isLoading && (
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-muted-foreground">{t`Đang tải…`}</p>
        </div>
      )}

      {!isLoading && txs.length === 0 && (
        <EmptyState
          icon={<IconWallet className="h-10 w-10" />}
          title={t`Chưa có giao dịch`}
          description={
            canEdit
              ? t`Bấm nút '+' để ghi khoản thu/chi đầu tiên.`
              : t`Thủ quỹ/trưởng họ sẽ cập nhật thu chi tại đây.`
          }
        />
      )}

      {!isLoading && txs.length > 0 && filtered.length === 0 && (
        <EmptyState
          icon={<IconSearch className="h-10 w-10" />}
          title={t`Không có giao dịch nào khớp`}
          description={t`Thử bỏ bớt bộ lọc hoặc từ khoá.`}
        />
      )}

      {filtered.length > 0 && (
        <ul className="divide-y overflow-hidden rounded-2xl border bg-card shadow-sm">
          {paging.paged.map((tx) => (
            <FundRow
              key={tx.id}
              tx={tx}
              onOpen={() => setPanel({ mode: "view", tx })}
              canEdit={canEdit}
              onEdit={() => setPanel({ mode: "edit", tx })}
              onDelete={async () => {
                const ok = await confirm({ title: t`Bạn có chắc muốn xoá giao dịch ${formatVnd(tx.amount)}?`, confirmLabel: t`Xoá`, destructive: true });
                if (ok) delM.mutate(tx.id);
              }}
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
          unit={t`giao dịch`}
          onPageChange={paging.setPage}
          pageSizeOptions={LIST_PAGE_SIZE_OPTIONS}
          onPageSizeChange={paging.setPageSize}
        />
      )}

      {/* Nhật ký thay đổi — minh bạch ai thêm/sửa/xoá khi nào. */}
      <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        <button
          type="button"
          aria-expanded={showAudit}
          onClick={() => setShowAudit((v) => !v)}
          className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-semibold"
        >
          {showAudit ? t`Ẩn nhật ký thay đổi` : t`Xem nhật ký thay đổi`}
          <IconChevronDown aria-hidden="true" className={`size-4 shrink-0 text-muted-foreground transition-transform ${showAudit ? "rotate-180" : ""}`} />
        </button>
        {showAudit && (
          <ul className="divide-y border-t px-4 text-sm text-muted-foreground">
            {audit.length === 0 && <li className="py-3">{t`Chưa có thay đổi nào được ghi.`}</li>}
            {audit.map((a) => (
              <li key={a.id} className="py-2.5">
                <b className="text-foreground">
                  {AUDIT_ACTION_LABEL[a.action]}
                </b>
                {a.amount != null ? ` ${formatVnd(a.amount)}` : ""}
                {a.fund ? ` · ${a.fund}` : ""} — {a.actor_name ?? "—"} ·{" "}
                <span className="block text-xs">{new Date(a.at).toLocaleString("vi-VN")}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function FundRow({ tx, onOpen, canEdit, onEdit, onDelete }: { tx: FundTransaction; onOpen: () => void; canEdit: boolean; onEdit: () => void; onDelete: () => void }) {
  const isIn = tx.direction === "in";
  return (
    <ListItemRow onClick={onOpen} label={t`Thao tác với giao dịch ${formatVnd(tx.amount)}`} actions={canEdit ? [
      { label: t`Sửa`, icon: <IconPencil />, onSelect: onEdit },
      { label: t`Xoá`, icon: <IconTrash />, onSelect: onDelete },
    ] : undefined}>
        <HeritageHubRow
          icon={isIn ? <IconDownload /> : <IconUpload />}
          tone={isIn ? "green" : "rose"}
          title={<span className={isIn ? "text-emerald-700 dark:text-emerald-400" : "text-destructive"}>{isIn ? "+" : "−"}{formatVnd(tx.amount)}</span>}
          lines={[tx.note, `${tx.occurred_on.split("-").reverse().join("/")} · ${tx.fund}${tx.category ? ` · ${tx.category}` : ""}`]}
        />
    </ListItemRow>
  );
}

function FundForm({
  clanId,
  tx,
  readOnly,
  canEdit,
  knownFunds,
  onSaved,
  onCancel,
  onEdit,
  onDelete,
}: {
  clanId: string;
  /** null = thêm mới. */
  tx: FundTransaction | null;
  readOnly: boolean;
  canEdit: boolean;
  knownFunds: string[];
  onSaved: () => void;
  onCancel: () => void;
  onEdit: () => void;
  onDelete?: () => void;
}) {
  const toast = useToast();
  const [direction, setDirection] = useState<FundDirection>(
    tx?.direction ?? "in",
  );
  const [amount, setAmount] = useState(tx ? String(tx.amount) : "");
  const [fund, setFund] = useState(tx?.fund ?? knownFunds[0] ?? t`Quỹ chung`);
  const [category, setCategory] = useState(tx?.category ?? "");
  const [occurredOn, setOccurredOn] = useState(tx?.occurred_on ?? "");
  const [note, setNote] = useState(tx?.note ?? "");

  const createM = useMutation({
    mutationFn: () => {
      const input = {
        direction,
        amount: Math.round(Number(amount)),
        fund: fund.trim() || t`Quỹ chung`,
        category: category.trim() || null,
        occurred_on: occurredOn || null,
        note: note.trim() || null,
      };
      return tx
        ? updateFundTransaction(tx.id, input)
        : createFundTransaction(clanId, input);
    },
    onSuccess: () => {
      toast.success(tx ? t`Đã cập nhật giao dịch.` : t`Đã ghi giao dịch.`);
      onSaved();
    },
    onError: (e) =>
      toast.error(t`Không lưu được`, { description: (e as Error).message }),
  });

  const amountOk = Number(amount) > 0;
  const canSubmit = amountOk && !createM.isPending;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (canSubmit) createM.mutate();
      }}
      className="space-y-3"
    >
      <ReadOnlyFieldset readOnly={readOnly}>
        {readOnly && tx ? <>
          <DetailHeaderCard>
            <p className="text-xs font-semibold uppercase tracking-wide text-primary">{tx.direction === "in" ? t`Khoản thu` : t`Khoản chi`}</p>
            <p className={`mt-1 text-xl font-bold tabular-nums ${tx.direction === "in" ? "text-emerald-700 dark:text-emerald-400" : "text-destructive"}`}>{tx.direction === "in" ? "+" : "−"}{formatVnd(tx.amount)}</p>
            <p className="mt-1 text-sm text-muted-foreground">{tx.occurred_on.split("-").reverse().join("/")}</p>
          </DetailHeaderCard>
          <DetailRows rows={[
            { icon: <IconWallet />, label: t`Quỹ`, value: tx.fund },
            { icon: <IconTag />, label: t`Mục đích`, value: tx.category },
          ]} />
          {tx.note && (
            <section className="space-y-2">
              <h2 className="px-3 text-base font-bold">{t`Ghi chú`}</h2>
              <p className="whitespace-pre-wrap rounded-2xl bg-card px-4 py-3 text-[15px]">{tx.note}</p>
            </section>
          )}
        </> : <>
        <FormSection>
          <div className="segment-row">
            <span aria-hidden="true" className="segment-row-icon"><IconWallet /></span>
            <SegmentedRadio name="fund-direction" label={t`Loại giao dịch`} value={direction} options={[["in", t`Thu (đóng góp)`], ["out", t`Chi`]] as const} onChange={setDirection} />
          </div>
          <TextField id="fund-amount" label={t`Số tiền (đ)`} required markRequiredWithStar icon={<IconWallet />} type="number" inputMode="numeric" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Vd: 500000" />
          <TextField id="fund-name" label={t`Quỹ`} icon={<IconWallet />} value={fund} onChange={(e) => setFund(e.target.value)} list="fund-list" placeholder={t`Quỹ chung`} />
          <datalist id="fund-list">{knownFunds.map((f) => <option key={f} value={f} />)}</datalist>
          <TextField id="fund-cat" label={t`Mục đích (tuỳ chọn)`} icon={<IconTag />} value={category} onChange={(e) => setCategory(e.target.value)} placeholder={t`Vd: Đóng góp giỗ Tổ`} />
          <FieldRow id="fund-date" label={t`Ngày (tuỳ chọn)`} icon={<IconCalendar />}><DatePicker id="fund-date" value={occurredOn} onChange={setOccurredOn} /></FieldRow>
          <TextAreaField id="fund-note" label={t`Ghi chú (tuỳ chọn)`} icon={<IconFile />}>
            <textarea id="fund-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t`Người đóng góp / chi tiết khoản chi…`} />
          </TextAreaField>
        </FormSection>
        </>}
      </ReadOnlyFieldset>
      {readOnly ? (
        canEdit && (
          <FormActions>
            <Button type="button" onClick={onEdit}>
              <IconPencil className="mr-1.5 h-4 w-4" />
              {t`Sửa`}
            </Button>
          </FormActions>
        )
      ) : (
        <FormActions>
          <Button type="button" variant="outline" onClick={onCancel}><IconX className="mr-1.5 h-4 w-4" />{t`Huỷ`}</Button>
          {onDelete && <Button type="button" variant="destructive-outline" onClick={onDelete}><IconTrash className="mr-1.5 h-4 w-4" />{t`Xoá`}</Button>}
          <Button type="submit" disabled={!canSubmit}>
            <IconCheck className="mr-1.5 h-4 w-4" />
            {createM.isPending ? t`Đang lưu…` : t`Lưu`}
          </Button>
        </FormActions>
      )}
    </form>
  );
}
