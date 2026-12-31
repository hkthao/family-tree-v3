import { FilterGroup } from "@/components/form/FilterGroup";
import { TextAreaField } from "@/components/form/TextAreaField";
import { FormActions } from "@/components/ui/form-actions";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DatePicker } from "@/components/ui/date-picker";
import { useMemo, useState } from "react";

import { DetailHeaderCard } from "@/components/DetailHeaderCard";
import { DetailRows } from "@/components/DetailRows";
import { FormSection } from "@/components/form/FormSection";
import { FieldRow } from "@/components/form/FieldRow";
import { TextField } from "@/components/form/TextField";
import { SelectRow } from "@/components/form/SelectRow";
import { FilterDrawer } from "@/components/FilterDrawer";
import { HeritageHubRow } from "@/components/HeritageHubRow";
import { useHubEmbedded } from "@/components/hubEmbed";
import { Fab } from "@/components/Fab";
import { Breadcrumb } from "@/components/Breadcrumb";
import type { ChipTone } from "@/components/Chip";
import { CollapsibleFilters } from "@/components/CollapsibleFilters";
import { FilterableSelect } from "@/components/FilterableSelect";
import { EmptyState } from "@/components/EmptyState";
import { IconAward, IconCheck, IconPencil, IconSearch, IconTag, IconTrash, IconUser, IconUsers, IconWallet, IconCalendar, IconFile, IconX, IconChevronDown } from "@/components/icons";
import { PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { SearchInput } from "@/components/SearchInput";
import { useConfirm } from "@/components/ConfirmDialog";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { ListItemRow } from "@/components/ListItemRow";
import { ReadOnlyFieldset } from "@/components/ui/readonly-fieldset";
import { canEditClan, useClanContext } from "@/hooks/useClanContext";
import { useAuth } from "@/hooks/useAuth";
import {
  LIST_PAGE_SIZE_OPTIONS,
  useClientPaging,
  useSearchBox,
  useUrlFilter,
} from "@/hooks/useClientPaging";
import { unaccent } from "@/lib/unaccent";
import {
  createHonorEntry,
  deleteHonorEntry,
  HONOR_CATEGORY_LABEL,
  listHonorEntries,
  updateHonorEntry,
  type HonorCategory,
  type HonorEntry,
} from "@/lib/queries/honor";

import { t } from "@lingui/core/macro";
const CATEGORIES: HonorCategory[] = [
  "donation_money",
  "donation_labor",
  "academic",
  "other",
];

function formatVnd(n: number): string {
  return new Intl.NumberFormat("vi-VN").format(n) + " đ";
}

/** Trạng thái ngăn kéo: thêm mới, xem (chỉ đọc) hoặc sửa một ghi nhận. */
type PanelState =
  { mode: "new" } | { mode: "view" | "edit"; entry: HonorEntry } | null;

/** Màu + icon chip theo loại ghi nhận. */
const CAT_STYLE: Record<
  HonorCategory,
  { tone: ChipTone; icon: React.ComponentType<{ className?: string }> }
> = {
  donation_money: { tone: "warning", icon: IconWallet },
  donation_labor: { tone: "primary", icon: IconUsers },
  academic: { tone: "success", icon: IconAward },
  other: { tone: "neutral", icon: IconTag },
};

export default function HonorBook() {
  const embedded = useHubEmbedded();
  const { clan } = useClanContext();
  const { user } = useAuth();
  const canEdit = canEditClan(clan);
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  // Ngăn kéo: thêm mới / xem (chỉ đọc) / sửa. Bấm dòng = xem; "Sửa" mới mở form sửa.
  const [panel, setPanel] = useState<PanelState>(null);
  const [summaryOpen, setSummaryOpen] = useState(true);
  const closePanel = () => setPanel(null);

  const { data: entries = [], isLoading } = useQuery({
    queryKey: ["honor", clan.id, user?.id ?? ""],
    queryFn: () => listHonorEntries(clan.id),
    enabled: !!user?.id,
  });

  const totalMoney = useMemo(
    () =>
      entries
        .filter((e) => e.category === "donation_money" && e.amount)
        .reduce((s, e) => s + (e.amount ?? 0), 0),
    [entries],
  );

  // Từ khoá tìm nằm trên URL (?q=) nên bấm Back vẫn giữ nguyên.
  const {
    q: search,
    text: searchText,
    setText: setSearchText,
  } = useSearchBox();
  const [catFilter, setCatFilter] = useUrlFilter<HonorCategory | "">(
    "loai",
    "",
  );
  const filtered = useMemo(() => {
    const q = unaccent(search.trim()).toLowerCase();
    return entries.filter(
      (e) =>
        (!catFilter || e.category === catFilter) &&
        (!q ||
          unaccent(`${e.honoree_name} ${e.note ?? ""}`)
            .toLowerCase()
            .includes(q)),
    );
  }, [entries, search, catFilter]);
  const paging = useClientPaging(filtered);

  const invalidate = () =>
    qc.invalidateQueries({ queryKey: ["honor", clan.id] });

  const delM = useMutation({
    mutationFn: (id: string) => deleteHonorEntry(id),
    onSuccess: () => {
      invalidate();
      closePanel();
    },
    onError: (e) =>
      toast.error(t`Không xoá được`, { description: (e as Error).message }),
  });
  const askDelete = async (entry: HonorEntry) => {
    const ok = await confirm({ title: t`Bạn có chắc muốn xoá ghi nhận của "${entry.honoree_name}"?`, confirmLabel: t`Xoá`, destructive: true });
    if (ok) delM.mutate(entry.id);
  };

  return (
    <div className="space-y-3">
      {!embedded && <Breadcrumb
        items={[
          { label: clan.name, to: `/clans/${clan.id}` },
          { label: t`Bảng vàng công đức` },
        ]}
      />}
      {!embedded && <PageHeader
        icon={<IconAward className="h-7 w-7" />}
        title={t`Bảng vàng công đức`}
        description={t`Vinh danh tấm lòng đóng góp & thành tích của con cháu dòng họ.`}
      />}

      {/* Loại ghi nhận nằm trong ngăn kéo bên phải (phễu trong ô tìm kiếm) — như Danh bạ. */}
      <CollapsibleFilters
        activeCount={catFilter ? 1 : 0}
        onReset={() => {
          paging.patchAndResetPage({ loai: null });
        }}
        title={t`Lọc công đức`}
        search={(toggle) => (
          <SearchInput
            label={t`Tìm công đức`}
            value={searchText}
            onChange={(e) => {
              setSearchText(e.target.value);
            }}
            placeholder={t`Tìm theo tên người, ghi chú…`}
            rightSlot={toggle}
          />
        )}
      >
          <FilterGroup>
        
          <FilterableSelect
            value={catFilter}
            onChange={(value) => setCatFilter(value as HonorCategory | "")}
            aria-label={t`Lọc theo loại`}
            icon={<IconTag />}
            className="w-full"
            options={CATEGORIES.map((c) => ({ value: c, label: HONOR_CATEGORY_LABEL[c] }))}
            emptyLabel={t`Mọi loại`}
            filterLabel={t`Lọc theo loại`}
          />
        
      
          </FilterGroup>
        </CollapsibleFilters>

      {canEdit && <Fab onClick={() => setPanel({ mode: "new" })} label={t`Ghi công đức`} />}

      {/* Tổng công đức bằng tiền */}
      {totalMoney > 0 && (
        <div className="overflow-hidden rounded-2xl border bg-card">
          <button type="button" aria-expanded={summaryOpen} onClick={() => setSummaryOpen((v) => !v)} className="flex w-full items-center justify-between border-b px-4 py-2.5 text-left text-sm font-semibold">
            {t`Tổng công đức bằng tiền`}<IconChevronDown aria-hidden="true" className={`size-4 shrink-0 text-muted-foreground transition-transform ${summaryOpen ? "rotate-180" : ""}`} />
          </button>
          {summaryOpen && <p className="px-4 py-2.5 text-center text-3xl font-bold tabular-nums">
            {formatVnd(totalMoney)}
          </p>}
        </div>
      )}

      <FilterDrawer
        open={panel !== null}
        title={
          panel?.mode === "new"
            ? t`Ghi công đức`
            : panel?.mode === "edit"
              ? t`Sửa công đức`
              : t`Công đức`
        }
        subtitle={
          panel?.mode
            ? t`Vinh danh đóng góp hoặc thành tích của con cháu dòng họ.`
            : undefined
        }
        onClose={closePanel}
        guard={panel?.mode !== "view"}
        presentation="drawer"
        noFooter
      >
        {panel && (
          <HonorForm
            key={
              panel.mode === "new" ? "new" : `${panel.mode}-${panel.entry.id}`
            }
            clanId={clan.id}
            entry={panel.mode === "new" ? null : panel.entry}
            readOnly={panel.mode === "view"}
            canEdit={canEdit}
            onSaved={() => {
              closePanel();
              invalidate();
            }}
            onCancel={() =>
              setPanel(
                panel.mode === "edit"
                  ? { mode: "view", entry: panel.entry }
                  : null,
              )
            }
            onEdit={() =>
              panel.mode === "view" &&
              setPanel({ mode: "edit", entry: panel.entry })
            }
            onDelete={
              panel.mode === "edit"
                ? () => askDelete(panel.entry)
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

      {!isLoading && entries.length === 0 && (
        <EmptyState
          icon={<IconAward className="h-10 w-10" />}
          title={t`Chưa có ghi nhận công đức`}
          description={
            canEdit
              ? t`Bấm nút '+' để vinh danh người đóng góp đầu tiên.`
              : t`Trưởng họ sẽ cập nhật khi có đóng góp.`
          }
        />
      )}

      {!isLoading && entries.length > 0 && filtered.length === 0 && (
        <EmptyState
          icon={<IconSearch className="h-10 w-10" />}
          title={t`Không có ghi nhận nào khớp`}
          description={t`Thử bỏ bớt bộ lọc hoặc từ khoá.`}
        />
      )}

      {filtered.length > 0 && (
        <ul className="divide-y overflow-hidden rounded-2xl border bg-card shadow-sm">
          {paging.paged.map((e) => (
            <HonorRow
              key={e.id}
              entry={e}
              onOpen={() => setPanel({ mode: "view", entry: e })}
              actions={canEdit ? [
                { label: t`Sửa`, icon: <IconPencil />, onSelect: () => setPanel({ mode: "edit", entry: e }) },
                { label: t`Xoá`, icon: <IconTrash />, disabled: delM.isPending, onSelect: () => void askDelete(e) },
              ] : undefined}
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
          unit={t`ghi nhận`}
          onPageChange={paging.setPage}
          pageSizeOptions={LIST_PAGE_SIZE_OPTIONS}
          onPageSizeChange={paging.setPageSize}
        />
      )}
    </div>
  );
}

function HonorRow({ entry, onOpen, actions }: { entry: HonorEntry; onOpen: () => void; actions?: import("@/components/ui/row-menu").RowAction[] }) {
  const style = CAT_STYLE[entry.category];
  const CatIcon = style.icon;
  const tone = style.tone === "warning" ? "rose" : style.tone === "success" ? "green" : style.tone === "primary" ? "amber" : "blue";
  return (
    <ListItemRow onClick={onOpen} label={t`Thao tác với ${entry.honoree_name}`} actions={actions}>
        <HeritageHubRow
          icon={<CatIcon />}
          tone={tone}
          title={entry.honoree_name}
          lines={[entry.note ? `${HONOR_CATEGORY_LABEL[entry.category]} · ${entry.note}` : HONOR_CATEGORY_LABEL[entry.category], [entry.amount != null ? formatVnd(entry.amount) : null, entry.occurred_on?.split("-").reverse().join("/")].filter(Boolean).join(" · ")]}
        />
    </ListItemRow>
  );
}

function HonorForm({
  clanId,
  entry,
  readOnly,
  canEdit,
  onSaved,
  onCancel,
  onEdit,
  onDelete,
}: {
  clanId: string;
  /** null = thêm mới. */
  entry: HonorEntry | null;
  readOnly: boolean;
  canEdit: boolean;
  onSaved: () => void;
  onCancel: () => void;
  onEdit: () => void;
  onDelete?: () => void;
}) {
  const toast = useToast();
  const [name, setName] = useState(entry?.honoree_name ?? "");
  const [category, setCategory] = useState<HonorCategory>(
    entry?.category ?? "donation_money",
  );
  const [amount, setAmount] = useState(
    entry?.amount != null ? String(entry.amount) : "",
  );
  const [occurredOn, setOccurredOn] = useState(entry?.occurred_on ?? "");
  const [note, setNote] = useState(entry?.note ?? "");

  const createM = useMutation({
    mutationFn: () => {
      const payload = {
        honoree_name: name.trim(),
        category,
        amount:
          category === "donation_money" && amount
            ? Math.round(Number(amount))
            : null,
        occurred_on: occurredOn || null,
        note: note.trim() || null,
      };
      return entry
        ? updateHonorEntry(entry.id, payload)
        : createHonorEntry(clanId, payload);
    },
    onSuccess: () => {
      toast.success(entry ? t`Đã cập nhật.` : t`Đã ghi công đức.`);
      onSaved();
    },
    onError: (e) =>
      toast.error(t`Không lưu được`, { description: (e as Error).message }),
  });

  const canSubmit = name.trim().length > 0 && !createM.isPending;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (canSubmit) createM.mutate();
      }}
      className="space-y-3"
    >
      <ReadOnlyFieldset readOnly={readOnly}>
        {readOnly && entry ? <>
          <DetailHeaderCard>
            <p className="text-xs font-semibold uppercase tracking-wide text-primary">{HONOR_CATEGORY_LABEL[entry.category]}</p>
            <p className="mt-1 font-serif text-xl font-bold">{entry.honoree_name}</p>
            {entry.occurred_on && <p className="mt-1 text-sm text-muted-foreground">{entry.occurred_on.split("-").reverse().join("/")}</p>}
          </DetailHeaderCard>
          <DetailRows rows={[
            ...(entry.amount != null ? [{ icon: <IconWallet />, label: t`Số tiền`, value: formatVnd(entry.amount) }] : []),
            { icon: <IconTag />, label: t`Loại`, value: HONOR_CATEGORY_LABEL[entry.category] },
          ]} />
          {entry.note && (
            <section className="space-y-2">
              <h2 className="px-3 text-base font-bold">{t`Ghi chú`}</h2>
              <p className="whitespace-pre-wrap rounded-2xl bg-card px-4 py-3 text-[15px]">{entry.note}</p>
            </section>
          )}
        </> : <>
        <FormSection>
          <TextField id="honor-name" label={t`Người được vinh danh`} required markRequiredWithStar icon={<IconUser />} value={name} onChange={(e) => setName(e.target.value)} placeholder={t`Vd: Ông Nguyễn Văn A`} />
          <SelectRow id="honor-cat" label={t`Loại`} icon={<IconTag />} value={category} onChange={(e) => setCategory(e.target.value as HonorCategory)}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{HONOR_CATEGORY_LABEL[c]}</option>)}
          </SelectRow>
          {category === "donation_money" && <TextField id="honor-amount" label={t`Số tiền (đ)`} icon={<IconWallet />} type="number" inputMode="numeric" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Vd: 2000000" />}
          <FieldRow id="honor-date" label={t`Ngày (tuỳ chọn)`} icon={<IconCalendar />}><DatePicker id="honor-date" value={occurredOn} onChange={setOccurredOn} /></FieldRow>
          <TextAreaField id="honor-note" label={t`Ghi chú (tuỳ chọn)`} icon={<IconFile />}>
            <textarea id="honor-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t`Vd: Ủng hộ xây từ đường / Đỗ Đại học Bách Khoa`} />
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
          {onDelete && <Button type="button" variant="destructive-outline" onClick={onDelete}><IconTrash className="mr-1.5 h-4 w-4" />{t`Xoá`}</Button>}
          <Button type="button" variant="outline" onClick={onCancel}><IconX className="mr-1.5 h-4 w-4" />{t`Huỷ`}</Button>
          <Button type="submit" disabled={!canSubmit}>
            <IconCheck className="mr-1.5 h-4 w-4" />
            {createM.isPending ? t`Đang lưu…` : t`Lưu`}
          </Button>
        </FormActions>
      )}
    </form>
  );
}
