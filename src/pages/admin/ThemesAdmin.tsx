import { ADMIN_ROW_CLASS, AdminRowContent } from "@/pages/admin/AdminRowContent";
import { FilterGroup } from "@/components/form/FilterGroup";
import { FormSection } from "@/components/form/FormSection";
import { SegmentedRadio } from "@/components/form/SegmentedRadio";
import { SelectRow } from "@/components/form/SelectRow";
import { FieldRow } from "@/components/form/FieldRow";
import { TextField } from "@/components/form/TextField";
import { AdminDrawerActions } from "@/pages/admin/AdminDrawerActions";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { Chip, type ChipTone } from "@/components/Chip";
import { DividedList } from "@/components/DividedList";
import { ListItemRow } from "@/components/ListItemRow";
import { EmptyState } from "@/components/EmptyState";
import { Fab } from "@/components/Fab";
import { DatePicker } from "@/components/ui/date-picker";
import { CollapsibleFilters } from "@/components/CollapsibleFilters";
import { useConfirm } from "@/components/ConfirmDialog";
import { PanelActionBar } from "@/components/ui/form-actions";
import {
  IconCheck,
  IconClock,
  IconPencil,
  IconSearch,
  IconSliders,
  IconX,
  IconSparkles,
  IconTag,
  IconInfo,
} from "@/components/icons";
import { Pagination } from "@/components/Pagination";
import { SearchInput } from "@/components/SearchInput";
import { SidePanel } from "@/components/SidePanel";
import { useToast } from "@/components/Toast";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ReadOnlyFieldset } from "@/components/ui/readonly-fieldset";
import { Select } from "@/components/ui/select";
import {
  LIST_PAGE_SIZE_OPTIONS,
  useClientPaging,
  useSearchBox,
  useUrlFilter,
} from "@/hooks/useClientPaging";
import { isoToVi, parseIso, todayIso, toIso } from "@/lib/isoDate";
import { NumericInput } from "@/components/ui/numeric-input";
import { planApplyDefault, planApplyNow } from "@/lib/themes/applyNow";
import { refreshThemes } from "@/lib/themes/runtime";
import { ThemeImages } from "@/pages/admin/ThemeImages";
import { unaccent } from "@/lib/unaccent";
import { queryKeys } from "@/lib/queries/keys";
import {
  createThemeAdmin,
  listThemesForAdmin,
  themeFromRow,
  updateThemeAdmin,
  type AdminThemeRow,
} from "@/lib/queries/themes";
import { hexToHsl, hslToHex } from "@/lib/themes/color";
import {
  THEME_TOKEN_NAMES,
  contrastProblems,
  isValidThemeSlug,
} from "@/lib/themes/tokens";
import type { ScheduleRange, ThemeStatus } from "@/lib/themes/types";

import { t } from "@lingui/core/macro";
import { msg } from "@lingui/core/macro";
import { lazyMessages } from "@/lib/i18n/lazy";

const STATUS_LABEL: Record<ThemeStatus, string> = lazyMessages({
  draft: msg`Nháp`,
  published: msg`Đã đăng`,
  archived: msg`Lưu trữ`,
}) as Record<ThemeStatus, string>;
const STATUS_TONE: Record<ThemeStatus, ChipTone> = {
  draft: "neutral",
  published: "success",
  archived: "warning",
};

const rangeText = (r: ScheduleRange) => {
  const f = (p: ScheduleRange["from"]) =>
    isoToVi(toIso({ y: p.y ?? new Date().getFullYear(), m: p.m, d: p.d }));
  return `${f(r.from)} → ${f(r.to)}`;
};

type PanelState =
  | { mode: "new" }
  | { mode: "default" }
  | { mode: "view" | "edit"; id: string }
  | null;
type SortKey = "priority" | "name" | "updated";

export function ThemesAdminTab() {
  const qc = useQueryClient();
  const [panel, setPanel] = useState<PanelState>(null);
  const {
    q: search,
    text: searchText,
    setText: setSearchText,
  } = useSearchBox();
  const [statusFilter, setStatusFilter] = useUrlFilter<ThemeStatus | "">(
    "trangthai",
    "",
  );
  const [sort, setSort] = useUrlFilter<SortKey>("sapxep", "priority");

  const q = useQuery({
    queryKey: queryKeys.adminThemes(),
    queryFn: () => listThemesForAdmin(),
    staleTime: 30_000,
  });
  const rows = q.data ?? [];
  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: queryKeys.adminThemes() });
    void refreshThemes();
  };

  const filtered = useMemo(() => {
    const needle = unaccent(search.trim());
    const list = rows.filter(
      (r) =>
        (!statusFilter || r.status === statusFilter) &&
        (!needle ||
          unaccent(
            `${r.name} ${r.name_en ?? ""} ${r.slug} ${r.description ?? ""}`,
          ).includes(needle)),
    );
    return [...list].sort((a, b) =>
      sort === "name"
        ? a.name.localeCompare(b.name, "vi")
        : sort === "updated"
          ? b.updated_at.localeCompare(a.updated_at)
          : b.priority - a.priority || a.slug.localeCompare(b.slug),
    );
  }, [rows, search, statusFilter, sort]);
  const paging = useClientPaging(filtered);

  const open =
    panel && (panel.mode === "view" || panel.mode === "edit")
      ? (rows.find((r) => r.id === panel.id) ?? null)
      : null;

  return (
    <div className="space-y-3">
      <Fab onClick={() => setPanel({ mode: "new" })} label={t`Chủ đề mới`} />

      <CollapsibleFilters
        activeCount={statusFilter ? 1 : 0}
        onReset={() => setStatusFilter("")}
        title={t`Lọc chủ đề`}
        search={(toggle) => (
          <SearchInput
            label={t`Tìm chủ đề`}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder={t`Tìm theo tên / mã…`}
            rightSlot={toggle}
          />
        )}
      >
          <FilterGroup>
        
          <Select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as ThemeStatus | "")
            }
            aria-label={t`Lọc theo trạng thái`}
            icon={<IconTag />}
            className="w-full"
          >
            <option value="">{t`Mọi trạng thái`}</option>
            {(Object.keys(STATUS_LABEL) as ThemeStatus[]).map((k) => (
              <option key={k} value={k}>
                {STATUS_LABEL[k]}
              </option>
            ))}
          </Select>
          <Select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            aria-label={t`Sắp xếp`}
            icon={<IconSliders />}
            className="w-full"
          >
            <option value="priority">{t`Ưu tiên cao trước`}</option>
            <option value="name">{t`Tên A → Z`}</option>
            <option value="updated">{t`Cập nhật gần đây`}</option>
          </Select>
        
      
          </FilterGroup>
        </CollapsibleFilters>

      {q.isLoading && (
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-muted-foreground">{t`Đang tải…`}</p>
        </div>
      )}
      {q.error && (
        <Alert variant="destructive">
          <AlertDescription>{(q.error as Error).message}</AlertDescription>
        </Alert>
      )}
      {!q.isLoading && filtered.length === 0 && (
        <EmptyState
          icon={<IconSearch className="h-10 w-10" />}
          title={
            rows.length ? t`Không có chủ đề nào khớp` : t`Chưa có chủ đề nào`
          }
          description={
            rows.length
              ? t`Thử bỏ bớt bộ lọc hoặc từ khoá.`
              : t`Bấm nút '+' để tạo chủ đề đầu tiên.`
          }
        />
      )}

      {filtered.length > 0 && (
        <DividedList as="ul" inset="icon" className="border shadow-sm">
          {!statusFilter && !search.trim() && paging.page === 1 && (
            <ListItemRow onClick={() => setPanel({ mode: "default" })} chevron label={t`Thao tác với chủ đề mặc định`} actions={[
              { label: t`Sửa`, icon: <IconPencil />, onSelect: () => setPanel({ mode: "default" }) },
            ]} tapClassName={ADMIN_ROW_CLASS}>
                <AdminRowContent icon={<IconSparkles />} aside={<Chip tone="neutral" icon={<IconTag />}>{t`Hệ thống`}</Chip>}>
                  <span className="block truncate font-medium">{t`Mặc định`}</span>
                  <span className="block text-sm text-muted-foreground">
                    {t`Giao diện gốc của app: dùng khi không chủ đề nào trong lịch, hoặc khi dòng họ chọn "Mặc định".`}
                  </span>
                </AdminRowContent>
            </ListItemRow>
          )}

          {paging.paged.map((r) => {
            const sched = themeFromRow(r).schedule;
            return (
              <ListItemRow key={r.id} onClick={() => setPanel({ mode: "view", id: r.id })} chevron label={t`Thao tác với ${r.name}`} actions={[
                { label: t`Sửa`, icon: <IconPencil />, onSelect: () => setPanel({ mode: "edit", id: r.id }) },
              ]} tapClassName={ADMIN_ROW_CLASS}>
                  <AdminRowContent
                    icon={<IconSparkles />}
                    aside={
                      <>
                        <Chip tone="info" icon={<IconClock />}>{t`Ưu tiên`} {r.priority}</Chip>
                        <Chip tone={STATUS_TONE[r.status]} icon={<IconTag />}>{STATUS_LABEL[r.status]}</Chip>
                      </>
                    }
                  >
                    <span className="block truncate font-medium">{r.name}</span>
                    <span className="line-clamp-2 text-sm text-muted-foreground">
                      {sched.length ? sched.map(rangeText).join("; ") : t`Không có lịch (chỉ chọn cố định)`}
                    </span>
                    <span className="block text-xs text-muted-foreground">{r.slug} · v{r.version}</span>
                  </AdminRowContent>
              </ListItemRow>
            );
          })}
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
        open={
          panel !== null &&
          (panel.mode === "new" || panel.mode === "default" || !!open)
        }
        title={
          panel?.mode === "default"
            ? t`Mặc định`
            : panel?.mode === "new"
              ? t`Chủ đề mới`
              : panel?.mode === "edit"
                ? t`Sửa chủ đề`
                : t`Chủ đề`
        }
        subtitle={(open?.name) ?? t`Màu và trang trí.`}
        onClose={() => setPanel(null)}
        size="lg"
        guard={panel?.mode !== "view"}
      >
        {panel?.mode === "new" && (
          <NewThemeForm
            onCancel={() => setPanel(null)}
            onCreated={(id) => {
              invalidate();
              setPanel({ mode: "view", id });
            }}
          />
        )}
        {panel?.mode === "default" && (
          <DefaultPanel
            themes={rows}
            onApplied={() => {
              invalidate();
              setPanel(null);
            }}
          />
        )}
        {panel && (panel.mode === "view" || panel.mode === "edit") && open && (
          <ThemeEditor
            allRows={rows}
            key={`${panel.mode}-${open.id}`}
            row={open}
            readOnly={panel.mode === "view"}
            onEdit={() => setPanel({ mode: "edit", id: open.id })}
            onCancel={() => setPanel({ mode: "view", id: open.id })}
            onSaved={() => {
              invalidate();
              setPanel(null);
            }}
          />
        )}
      </SidePanel>
    </div>
  );
}

function NewThemeForm({
  onCancel,
  onCreated,
}: {
  onCancel: () => void;
  onCreated: (id: string) => void;
}) {
  const toast = useToast();
  const [slug, setSlug] = useState("");
  const [name, setName] = useState("");
  const m = useMutation({
    mutationFn: () => createThemeAdmin(slug.trim(), name.trim()),
    onSuccess: (id) => {
      toast.success(t`Đã tạo chủ đề (nháp)`);
      onCreated(id);
    },
    onError: (e) =>
      toast.error(t`Không tạo được`, { description: (e as Error).message }),
  });
  const ok = isValidThemeSlug(slug.trim()) && !!name.trim();
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (ok) m.mutate();
      }}
    >
      <FormSection>
        <TextField placeholder={t`Vd: Tết Đinh Mùi`}
          id="theme-name"
          label={t`Tên`}
          icon={<IconSparkles />}
          value={name}
          maxLength={80}
          onChange={(e) => setName(e.target.value)}
        />
        <TextField placeholder={t`Vd: tet-2027`}
          id="theme-slug"
          label={t`Mã`}
          note={t`Chỉ dùng chữ thường, số và gạch ngang.`}
          icon={<IconTag />}
          value={slug}
          maxLength={41}
          onChange={(e) => setSlug(e.target.value.toLowerCase())}
        />
      </FormSection>
      <AdminDrawerActions
        onCancel={onCancel}
        saving={m.isPending}
        canSave={ok}
        saveLabel={t`Thêm`}
      />
    </form>
  );
}

type Tokens = { light: Record<string, string>; dark: Record<string, string> };

function ThemeEditor({
  row,
  allRows,
  readOnly,
  onEdit,
  onCancel,
  onSaved,
}: {
  row: AdminThemeRow;
  allRows: AdminThemeRow[];
  readOnly: boolean;
  onEdit: () => void;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const theme = useMemo(() => themeFromRow(row), [row]);
  const [name, setName] = useState(row.name);
  const [nameEn, setNameEn] = useState(row.name_en ?? "");
  const [priority, setPriority] = useState(String(row.priority));
  const [status, setStatus] = useState<ThemeStatus>(row.status);
  const [scheme, setScheme] = useState<"light" | "dark">("light");
  const [schedule, setSchedule] = useState<ScheduleRange[]>(theme.schedule);
  const [tokens, setTokens] = useState<Tokens>({
    light: { ...(theme.tokens.light ?? {}) },
    dark: { ...(theme.tokens.dark ?? {}) },
  });

  const problems = useMemo(
    () =>
      contrastProblems(tokens).map(
        (p) =>
          `${p.scheme === "light" ? t`Sáng` : t`Tối`}: ${p.fg} / ${p.bg} = ${p.ratio.toFixed(1)}:1`,
      ),
    [tokens],
  );

  const confirm = useConfirm();
  const apply = useMutation({
    mutationFn: async () => {
      if (problems.length)
        throw new Error(
          t`Tương phản chưa đạt 4.5:1 — chưa thể đăng:` +
            " " +
            problems.join("; "),
        );
      const plan = planApplyNow(theme, allRows.map(themeFromRow), new Date());
      const lines = [
        t`Đăng chủ đề (nếu đang nháp).`,
        plan.addedRange
          ? t`Thêm khoảng hiển thị 7 ngày từ hôm nay: ${rangeText(plan.addedRange)}.`
          : t`Đã nằm trong lịch hôm nay.`,
        plan.raisedPriority
          ? t`Nâng ưu tiên lên ${plan.priority} để thắng chủ đề đang chạy.`
          : t`Giữ nguyên ưu tiên.`,
      ];
      const ok = await confirm({
        title: t`Áp dụng "${row.name}" ngay?`,
        description: lines.join(" "),
        confirmLabel: t`Áp dụng`,
      });
      if (!ok) return false;
      await updateThemeAdmin(row.id, {
        status: "published",
        priority: plan.priority,
        schedule: plan.schedule,
      });
      return true;
    },
    onSuccess: (done) => {
      if (!done) return;
      toast.success(t`Đã áp dụng chủ đề`);
      onSaved();
    },
    onError: (e) =>
      toast.error(t`Không áp dụng được`, { description: (e as Error).message }),
  });

  const save = useMutation({
    mutationFn: async () => {
      await updateThemeAdmin(row.id, {
        name: name.trim(),
        name_en: nameEn.trim() || null,
        priority: Math.max(0, Math.min(100, Number(priority) || 0)),
        schedule,
        tokens,
        status,
      });
    },
    onSuccess: () => {
      toast.success(t`Đã lưu`);
      onSaved();
    },
    onError: (e) =>
      toast.error(t`Không lưu được`, { description: (e as Error).message }),
  });

  const publishBlocked = status === "published" && problems.length > 0;
  const addRange = () => {
    const start = parseIso(todayIso())!;
    const end = endAfter(start, 7);
    setSchedule((s0) => [
      ...s0,
      {
        calendar: "solar",
        from: start,
        to: end,
        repeat: "once",
      },
    ]);
  };
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!publishBlocked && name.trim()) save.mutate();
      }}
    >
      <ReadOnlyFieldset readOnly={readOnly}>
        <div className="space-y-4">
          <FormSection title={t`Thông tin chung`} icon={<IconInfo />} subtitle={t`Tên và mô tả của chủ đề.`} footer={`${row.slug} · v${row.version}`}>
              <TextField placeholder={t`Vd: Tết Đinh Mùi`}
                id="th-name"
                label={t`Tên`}
                icon={<IconSparkles />}
                value={name}
                maxLength={80}
                onChange={(e) => setName(e.target.value)}
              />
              <TextField placeholder={t`Vd: Lunar New Year`}
                id="th-name-en"
                label={t`Tên (tiếng Anh)`}
                icon={<IconSparkles />}
                value={nameEn}
                maxLength={80}
                onChange={(e) => setNameEn(e.target.value)}
              />
            <SelectRow id="th-status" label={t`Trạng thái`} icon={<IconTag />} value={status} onChange={(e) => setStatus(e.target.value as ThemeStatus)}>
                {(Object.keys(STATUS_LABEL) as ThemeStatus[]).map((k) => (
                  <option key={k} value={k}>
                    {STATUS_LABEL[k]}
                  </option>
                ))}
            </SelectRow>
              <TextField placeholder={t`Vd: 50`}
                id="th-prio"
                label={t`Ưu tiên (0–100, cao thắng khi lịch chồng nhau)`}
                icon={<IconClock />}
                type="number"
                min={0}
                max={100}
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
              />
            <p className="field-row-hint">{t`Lịch hiển thị · Chủ đề tự bật theo ngày bắt đầu và kết thúc; khi hết khoảng, dòng họ để Tự động về giao diện mặc định.`}</p>
            {schedule.length === 0 && (
              <p className="field-row-hint">
                {t`Chưa có khoảng ngày: chủ đề chỉ dùng khi dòng họ chọn cố định.`}
              </p>
            )}
            {schedule.map((r, i) => (
              <ScheduleRow
                key={i}
                index={i}
                range={r}
                onChange={(next) =>
                  setSchedule((s0) => s0.map((x, j) => (j === i ? next : x)))
                }
                onRemove={() =>
                  setSchedule((s0) => s0.filter((_, j) => j !== i))
                }
              />
            ))}
            {schedule.length < 12 && (
              <Button
                type="button"
                variant="outline"
                data-edit-only
                onClick={addRange}
              >
                {t`Thêm khoảng ngày`}
              </Button>
            )}
            <p className="field-row-hint">{t`Bảng màu · Chỉ đặt token muốn thay; bỏ trống để giữ màu mặc định.`}</p>
            <div className="segment-row">
              <span aria-hidden="true" className="segment-row-icon"><IconSparkles /></span>
              <p className="segment-row-label">{t`Chế độ màu`}</p>
              <SegmentedRadio
              label={t`Chế độ màu`}
              value={scheme}
              onChange={setScheme}
              name="theme-color-scheme"
              options={[["light", t`Chế độ sáng`], ["dark", t`Chế độ tối`]] as const}
              />
            </div>
            {([scheme] as const).map((s) => (
              <div key={s}>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {THEME_TOKEN_NAMES.map((k) => {
                    const v = tokens[s][k];
                    return (
                      <FieldRow
                        key={k}
                        id={`th-color-${k}`}
                        label={k}
                        icon={<IconTag />}
                      >
                        <input
                          type="color"
                          id={`th-color-${k}-input`}
                          aria-label={k}
                          value={(v && hslToHex(v)) || "#888888"}
                          onChange={(e) => {
                            const hsl = hexToHsl(e.target.value);
                            if (hsl)
                              setTokens((t0) => ({
                                ...t0,
                                [s]: { ...t0[s], [k]: hsl },
                              }));
                          }}
                          className={`h-8 w-10 rounded border ${v ? "" : "opacity-30"}`}
                        />
                        {v && (
                          <button
                            type="button"
                            data-edit-only
                            aria-label={t`Bỏ màu ${k}`}
                            title={t`Bỏ màu này`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-destructive hover:bg-destructive/10"
                            onClick={() =>
                              setTokens((t0) => {
                                const next = { ...t0[s] };
                                delete next[k];
                                return { ...t0, [s]: next };
                              })
                            }
                          >
                            <IconX className="h-4 w-4" />
                          </button>
                        )}
                      </FieldRow>
                    );
                  })}
                </div>
              </div>
            ))}
            {problems.length > 0 && (
              <Alert variant="destructive">
                <AlertDescription>
                  {t`Tương phản chưa đạt 4.5:1 — chưa thể đăng:`}{" "}
                  {problems.join("; ")}
                </AlertDescription>
              </Alert>
            )}
          </FormSection>

          <div className="space-y-2">
            <h2 className="field-section-caption px-4 pb-1.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">{t`Hình ảnh`}</h2>
            <ThemeImages themeId={row.id} readOnly={readOnly} />
          </div>
        </div>
      </ReadOnlyFieldset>
      {readOnly ? (
        <PanelActionBar>
          <Button
            type="button"
            variant="outline"
            disabled={apply.isPending}
            onClick={() => apply.mutate()}
          >
            <IconCheck className="mr-1.5 h-4 w-4" />
            {t`Áp dụng ngay`}
          </Button>
          <Button type="button" onClick={onEdit}>
            <IconPencil className="mr-1.5 h-4 w-4" />
            {t`Sửa`}
          </Button>
        </PanelActionBar>
      ) : (
        <AdminDrawerActions onCancel={onCancel} saving={save.isPending} canSave={!!name.trim() && !publishBlocked} />
      )}
    </form>
  );
}

const iso = (p: ScheduleRange["from"]) =>
  toIso({ y: p.y ?? new Date().getFullYear(), m: p.m, d: p.d });
const fromIso = (v: string) => {
  const p = parseIso(v);
  return p ? { y: p.y, m: p.m, d: p.d } : null;
};
const DAY_MS = 86_400_000;
const utc = (p: { y: number; m: number; d: number }) =>
  Date.UTC(p.y, p.m - 1, p.d);
/** Số ngày hiển thị, tính cả ngày bắt đầu và ngày kết thúc. */
const spanOf = (r: ScheduleRange) =>
  Math.max(
    1,
    Math.round(
      (utc(fromIso(iso(r.to))!) - utc(fromIso(iso(r.from))!)) / DAY_MS,
    ) + 1,
  );
/** Ngày kết thúc = ngày bắt đầu + (số ngày − 1). */
const endAfter = (start: { y: number; m: number; d: number }, days: number) => {
  const e = new Date(utc(start) + (days - 1) * DAY_MS);
  return { y: e.getUTCFullYear(), m: e.getUTCMonth() + 1, d: e.getUTCDate() };
};

/**
 * Một khoảng ngày hiển thị (dương lịch, không lặp hằng năm — năm sau tạo khoảng mới hoặc sửa lại khoảng cũ).
 * Nhập ngày bắt đầu + số ngày hiển thị thì ngày kết thúc tự tính; sửa ngày kết thúc thì số ngày tự cập nhật.
 */
function ScheduleRow({
  index,
  range,
  onChange,
  onRemove,
}: {
  index: number;
  range: ScheduleRange;
  onChange: (next: ScheduleRange) => void;
  onRemove: () => void;
}) {
  const from = iso(range.from);
  const to = iso(range.to);
  const days = spanOf(range);
  const base = {
    ...range,
    calendar: "solar" as const,
    repeat: "once" as const,
  };
  const setStart = (v: string) => {
    const p = fromIso(v);
    if (p) onChange({ ...base, from: p, to: endAfter(p, days) });
  };
  const setEnd = (v: string) => {
    const p = fromIso(v);
    if (p) onChange({ ...base, to: p });
  };
  const setDays = (v: string) => {
    const n = Math.min(366, Math.max(1, Number(v) || 1));
    onChange({ ...base, to: endAfter(fromIso(from)!, n) });
  };
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 pl-[46px] pr-2 pt-2">
        <p className="text-sm font-medium">
          {t`Khoảng`} {index + 1}
        </p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          data-edit-only
          onClick={onRemove}
        >
          {t`Xoá`}
        </Button>
      </div>
      <div className="space-y-3">
        <FieldRow id={`sch-${index}-from`} label={t`Ngày bắt đầu`}>
          <DatePicker
            id={`sch-${index}-from`}
            value={from}
            onChange={setStart}
          />
        </FieldRow>
        <FieldRow id={`sch-${index}-days`} label={t`Hiển thị trong (ngày)`}>
          <NumericInput
            id={`sch-${index}-days`}
            value={String(days)}
            onChange={setDays}
            min={1}
            max={366}
          />
        </FieldRow>
        <FieldRow id={`sch-${index}-to`} label={t`Ngày kết thúc`}>
          <DatePicker
            id={`sch-${index}-to`}
            value={to}
            min={from}
            onChange={setEnd}
          />
        </FieldRow>
      </div>
      <p className="text-sm text-muted-foreground">{rangeText(range)}</p>
    </div>
  );
}

/** Ngăn kéo "Mặc định": xem hôm nay đang chạy gì và áp dụng Mặc định (kết thúc các chủ đề đang chạy từ hôm qua). */
function DefaultPanel({
  themes,
  onApplied,
}: {
  themes: AdminThemeRow[];
  onApplied: () => void;
}) {
  const toast = useToast();
  const confirm = useConfirm();
  const parsed = useMemo(() => themes.map(themeFromRow), [themes]);
  const plan = useMemo(() => planApplyDefault(parsed, new Date()), [parsed]);
  const names = plan
    .map((c) => parsed.find((p) => p.id === c.themeId)?.name ?? "")
    .filter(Boolean);
  const apply = useMutation({
    mutationFn: async () => {
      const ok = await confirm({
        title: t`Áp dụng giao diện Mặc định ngay?`,
        description: t`Các chủ đề đang chạy sẽ kết thúc từ hôm qua: ${names.join(", ")}. Khoảng lặp hằng năm (cũ) được gỡ về Nháp.`,
        confirmLabel: t`Áp dụng`,
      });
      if (!ok) return false;
      for (const c of plan)
        await updateThemeAdmin(
          c.themeId,
          c.unpublish ? { status: "draft" } : { schedule: c.schedule },
        );
      return true;
    },
    onSuccess: (done) => {
      if (!done) return;
      toast.success(t`Đã áp dụng giao diện Mặc định`);
      onApplied();
    },
    onError: (e) =>
      toast.error(t`Không áp dụng được`, { description: (e as Error).message }),
  });
  return (
    <div className="space-y-4">
      <FormSection footer={t`Giao diện gốc của app: dùng khi không chủ đề nào trong lịch, hoặc khi dòng họ chọn "Mặc định". Không sửa được.`}>
        <p className="px-4 py-3">
          {names.length
            ? t`Hôm nay đang chạy: ${names.join(", ")}.`
            : t`Hôm nay không chủ đề nào chạy — app đang dùng giao diện Mặc định.`}
        </p>
      </FormSection>
      <PanelActionBar>
        <Button
          type="button"
          disabled={!names.length || apply.isPending}
          onClick={() => apply.mutate()}
        >
          <IconCheck className="mr-1.5 h-4 w-4" />
          {t`Áp dụng ngay`}
        </Button>
      </PanelActionBar>
    </div>
  );
}
