import { FilterGroup } from "@/components/form/FilterGroup";
import { RichSelect } from "@/components/ui/rich-select";
import { CheckControl } from "@/components/ui/check-control";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";

import { FilterableSelect } from "@/components/FilterableSelect";
import { CollapsibleFilters } from "@/components/CollapsibleFilters";
import { useConfirm } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { Fab } from "@/components/Fab";
import { Pagination } from "@/components/Pagination";
import { SearchInput } from "@/components/SearchInput";
import { SidePanel } from "@/components/SidePanel";
import { FormSection } from "@/components/form/FormSection";
import { FieldRow } from "@/components/form/FieldRow";
import { TextField } from "@/components/form/TextField";
import { AdminDrawerActions } from "@/pages/admin/AdminDrawerActions";
import { useToast } from "@/components/Toast";
import { IconMapPin, IconSearch, IconChevronRight, IconTag, IconMoreHorizontal, IconCheck, IconList } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { queryKeys } from "@/lib/queries/keys";
import { unaccent } from "@/lib/unaccent";
import {
  VN_REGION_LABEL,
  VN_WARD_KIND_LABEL,
  countWardsByProvince,
  deleteProvince,
  deleteProvinces,
  deleteWard,
  deleteWards,
  listProvinces,
  listWards,
  saveProvince,
  saveWard,
  type VnProvince,
  type VnRegion,
  type VnWard,
  type VnWardKind,
} from "@/lib/queries/vnDivisions";
import { AdminShell } from "@/pages/admin/AdminShell";

import { t } from "@lingui/core/macro";
import { SelectRow } from "@/components/form/SelectRow";
import { SelectionBar as SharedSelectionBar } from "@/components/SelectionBar";
const PAGE_SIZE_OPTIONS = [20, 50, 100] as const;

/**
 * Danh mục địa giới (tỉnh/thành → xã/phường, hệ 2 cấp từ 01/07/2025).
 * Là nguồn cho ô chọn "Nơi ở hiện tại" của thành viên và bản đồ thống kê.
 * Sửa/thêm mở trong ngăn kéo phải (xem docs/plan-side-panel-ux.md).
 */
export default function DanhMucDiaGioiPage() {
  return (
    <AdminShell
      guide="admin-danh-muc-dia-gioi"
      icon={<IconMapPin className="h-7 w-7" />}
      title={t`Danh mục địa giới`}
      description={t`Tỉnh/thành và xã/phường dùng cho ô chọn địa chỉ của thành viên.`}
    >
      <CombinedCatalog />
    </AdminShell>
  );
}

type CatalogType = "all" | "provinces" | "wards";
type CatalogSelection = { kind: "province" | "ward"; row: VnProvince | VnWard };

function CombinedCatalog() {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const toast = useToast();
  const provincesQ = useProvinces();
  const provinces = provincesQ.data ?? [];
  const [category, setCategory] = useState<CatalogType>("all");
  const [region, setRegion] = useState<VnRegion | "">("");
  const [provinceCode, setProvinceCode] = useState("");
  const [kind, setKind] = useState<VnWardKind | "">("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<CatalogSelection | "new" | null>(null);
  const [newType, setNewType] = useState<"province" | "ward">("province");
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);
  const filterKey = [category, region, provinceCode, kind, search].join("|");
  const filterRef = useRef(filterKey);
  filterRef.current = filterKey;
  const normalizedSearch = unaccent(search).toLowerCase();
  const matchedProvinces = provinces.filter((p) =>
    (category !== "wards") && (!region || p.region === region) &&
    (!normalizedSearch || unaccent(`${p.name} ${p.code}`).toLowerCase().includes(normalizedSearch))
  );
  const wardProvinceCodes = category === "wards" && provinceCode ? [provinceCode]
    : region && category !== "wards" ? provinces.filter((p) => p.region === region).map((p) => p.code)
    : undefined;
  const pageStart = (page - 1) * pageSize;
  const provinceRowsOnPage = Math.max(0, Math.min(pageSize, matchedProvinces.length - pageStart));
  const wardsParams = { page: 0, limit: pageSize - provinceRowsOnPage, offset: Math.max(0, pageStart - matchedProvinces.length), provinceCode: category === "wards" && provinceCode ? provinceCode : null, provinceCodes: wardProvinceCodes, kind: category === "provinces" ? null : kind || null, search };
  const wardsQ = useQuery({
    queryKey: queryKeys.vnWards({ ...wardsParams, page, category, region }),
    queryFn: async () => {
      if (category === "provinces" || wardsParams.limit <= 0 || (wardProvinceCodes && !wardProvinceCodes.length)) return { rows: [] as VnWard[], total: 0 };
      return listWards(wardsParams);
    },
    placeholderData: (prev) => prev,
    enabled: provincesQ.isSuccess,
  });
  const countsQ = useQuery({ queryKey: queryKeys.vnWardCounts(), queryFn: () => countWardsByProvince(), staleTime: 60_000 });
  const totalQ = useQuery({
    queryKey: ["vn-catalog-total", category, region, provinceCode, kind, search, provinces.length],
    enabled: provincesQ.isSuccess,
    queryFn: async () => {
      const provinceTotal = matchedProvinces.length;
      if (category === "provinces" || (wardProvinceCodes && !wardProvinceCodes.length)) return provinceTotal;
      const result = await listWards({ ...wardsParams, offset: 0, limit: 1 });
      return provinceTotal + result.total;
    },
  });
  const total = totalQ.data ?? 0;
  const loadError = provincesQ.error ?? wardsQ.error ?? totalQ.error ?? countsQ.error;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  useEffect(() => { setPage(1); setSelected(new Set()); }, [category, region, provinceCode, kind, search, pageSize]);
  useEffect(() => { if (page !== safePage) setPage(safePage); }, [page, safePage]);
  useEffect(() => setSelected(new Set()), [safePage]);
  const pageProvinces = matchedProvinces.slice(pageStart, pageStart + pageSize);
  const pageWards = wardsQ.data?.rows ?? [];
  const rows: CatalogSelection[] = [
    ...pageProvinces.map((row) => ({ kind: "province" as const, row })),
    ...pageWards.map((row) => ({ kind: "ward" as const, row })),
  ];
  const keyOf = (item: CatalogSelection) => `${item.kind === "province" ? "p" : "w"}:${item.row.code}`;
  const refresh = () => { qc.invalidateQueries({ queryKey: ["vn-wards"] }); qc.invalidateQueries({ queryKey: queryKeys.vnProvinces() }); qc.invalidateQueries({ queryKey: queryKeys.vnWardCounts() }); qc.invalidateQueries({ queryKey: ["vn-catalog-total"] }); };
  const bulkDelete = useMutation({
    mutationFn: async (keys: string[]) => {
      const wards = keys.filter((k) => k.startsWith("w:")).map((k) => k.slice(2));
      const provincesToDelete = keys.filter((k) => k.startsWith("p:")).map((k) => k.slice(2));
      const wardResult = wards.length ? await deleteWards(wards) : { deleted: 0, failed: 0 };
      const provinceResult = provincesToDelete.length ? await deleteProvinces(provincesToDelete) : { deleted: 0, failed: 0 };
      return { deleted: wardResult.deleted + provinceResult.deleted, failed: wardResult.failed + provinceResult.failed };
    },
    onSuccess: ({ deleted, failed }) => { refresh(); setSelected(new Set()); if (deleted) toast.success(t`Đã xoá ${deleted} mục`); if (failed) toast.error(t`Không xoá được ${failed} mục`, { description: t`Tỉnh còn xã/phường hoặc đang được dùng trong địa chỉ thành viên.` }); },
    onError: (e) => toast.error(t`Không xoá được`, { description: (e as Error).message }),
  });
  const selectAll = async () => {
    const startedWith = filterKey;
    const ids: string[] = matchedProvinces.map((p) => `p:${p.code}`);
    try {
    if (category !== "provinces" && !(wardProvinceCodes && !wardProvinceCodes.length)) {
      const first = await listWards({ ...wardsParams, offset: 0, limit: 1 });
      for (let offset = 0; offset < first.total; offset += 1000) {
        const batch = await listWards({ ...wardsParams, offset, limit: 1000 });
        ids.push(...batch.rows.map((w) => `w:${w.code}`));
      }
    }
    } catch (error) {
      toast.error(t`Không tải được danh sách`, { description: (error as Error).message });
      return;
    }
    // Đổi bộ lọc trong lúc đang tải thì bỏ kết quả cũ.
    if (filterRef.current === startedWith) setSelected(new Set(ids));
  };
  const doDelete = async () => {
    const count = selected.size;
    const ok = await confirm({ title: t`Bạn có chắc muốn xoá đã chọn?`, description: `${t`${count} mục sẽ bị xoá.`}\n\n${t`Chỉ xoá được tỉnh không còn xã/phường và chưa ai dùng làm địa chỉ.`}`, confirmLabel: t`Xoá`, destructive: true });
    if (ok) bulkDelete.mutate([...selected]);
  };
  const deleteEditing = async () => {
    if (!editRow) return;
    const description = editRow.kind === "province" ? t`Chỉ xoá được tỉnh không còn xã/phường và chưa ai dùng làm địa chỉ.` : t`Đơn vị đang được dùng trong địa chỉ thành viên sẽ không xoá được.`;
    const ok = await confirm({ title: t`Bạn có chắc muốn xoá?`, description, confirmLabel: t`Xoá`, destructive: true });
    if (!ok) return;
    try {
      if (editRow.kind === "ward") await deleteWard(editRow.row.code);
      else await deleteProvince(editRow.row.code);
      refresh();
      setEditing(null);
      toast.success(t`Đã xoá`);
    } catch (error) {
      toast.error(t`Không xoá được`, { description: (error as Error).message });
    }
  };
  const filterCount = (category !== "all" ? 1 : 0) + (category !== "wards" && region ? 1 : 0) + (category === "wards" ? (provinceCode ? 1 : 0) + (kind ? 1 : 0) : 0);
  const reset = () => { setCategory("all"); setRegion(""); setProvinceCode(""); setKind(""); };
  const provinceByCode = (code: string) => provinces.find((p) => p.code === code)?.name ?? code;
  const editRow = editing && editing !== "new" ? editing : null;
  return <section className="space-y-3">
    <CollapsibleFilters activeCount={filterCount} onReset={reset} title={t`Bộ lọc danh mục`} search={(toggle) => <SearchInput label={t`Tìm địa giới`} value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder={t`Tên hoặc mã`} rightSlot={toggle} />}>
      <FilterGroup><FormSection>
        <SelectRow id="catalog-type" label={t`Danh mục`} icon={<IconList />} value={category} onChange={(e) => setCategory(e.target.value as CatalogType)}><option value="all">{t`Tất cả`}</option><option value="provinces">{t`Tỉnh/Thành`}</option><option value="wards">{t`Xã/Phường`}</option></SelectRow>
        {category !== "wards" && <SelectRow id="catalog-region" label={t`Vùng miền`} icon={<IconMapPin />} value={region} onChange={(e) => setRegion(e.target.value as VnRegion | "")}><option value="">{t`Mọi vùng`}</option>{(Object.keys(VN_REGION_LABEL) as VnRegion[]).map((r) => <option key={r} value={r}>{VN_REGION_LABEL[r]}</option>)}</SelectRow>}
        {category === "wards" && <><RichSelect variant="row" searchable id="ward-prov" label={t`Tỉnh/thành`} ariaLabel={t`Tỉnh/thành`} icon={<IconMapPin />} value={provinceCode} onChange={setProvinceCode} options={[{ value: "", label: t`Tất cả tỉnh/thành` }, ...provinces.map((p) => ({ value: p.code, label: p.name }))]} searchPlaceholder={t`Tìm tỉnh/thành`} /><SelectRow id="ward-kind-filter" label={t`Loại đơn vị`} icon={<IconTag />} value={kind} onChange={(e) => setKind(e.target.value as VnWardKind | "")}><option value="">{t`Xã, phường, đặc khu`}</option>{(Object.keys(VN_WARD_KIND_LABEL) as VnWardKind[]).map((k) => <option key={k} value={k}>{VN_WARD_KIND_LABEL[k]}</option>)}</SelectRow></>}
      </FormSection></FilterGroup>
    </CollapsibleFilters>
    {loadError ? <ErrorState error={loadError} onRetry={() => { void provincesQ.refetch(); void wardsQ.refetch(); void totalQ.refetch(); void countsQ.refetch(); }} /> : (provincesQ.isLoading || wardsQ.isLoading) && !wardsQ.data ? <LoadingBox /> : rows.length === 0 ? <EmptyState icon={<IconSearch className="h-10 w-10" />} title={t`Không có địa giới nào khớp`} description={t`Thử bỏ bớt bộ lọc hoặc từ khoá.`} /> : <ul className="overflow-hidden rounded-xl border bg-card shadow-sm">{rows.map((item) => { const p = item.kind === "province"; const row = item.row; const code = row.code; const title = p ? (row as VnProvince).name : `${VN_WARD_KIND_LABEL[(row as VnWard).kind]} ${(row as VnWard).name}`; const meta = p ? t`Tỉnh/Thành · Mã ${code} · ${countsQ.data?.[code] ?? 0} xã/phường` : t`Mã ${code} · ${provinceByCode((row as VnWard).province_code)}`; const key = keyOf(item); return <DivisionRow key={key} title={title} meta={meta} selected={selected.has(key)} onToggleSelect={() => setSelected((prev) => toggleInSet(prev, key))} onClick={() => setEditing(item)} />; })}</ul>}
    <Pagination page={safePage} totalPages={totalPages} total={total} pageSize={pageSize} isFetching={wardsQ.isFetching || totalQ.isFetching} onPageChange={setPage} pageSizeOptions={PAGE_SIZE_OPTIONS} onPageSizeChange={setPageSize} />
    <Fab onClick={() => { setNewType(category === "wards" ? "ward" : "province"); setEditing("new"); }} label={t`Thêm địa danh`} />
    {selected.size > 0 && <SharedSelectionBar count={selected.size} total={total} onSelectAll={() => void selectAll()} onClear={() => setSelected(new Set())} onDelete={() => void doDelete()} deleting={bulkDelete.isPending} />}
    <SidePanel open={!!editing} title={editing === "new" ? t`Thêm địa danh` : editRow?.kind === "province" ? t`Sửa tỉnh/thành` : t`Sửa xã/phường`} subtitle={(editRow ? editRow.row.name : undefined) ?? t`Tỉnh, thành, phường, xã.`} onClose={() => { setEditing(null); }}>
      {editing === "new" ? <div><div className="mb-3"><FormSection><SelectRow id="new-catalog-type" label={t`Danh mục`} icon={<IconList />} value={newType} onChange={(e) => setNewType(e.target.value as "province" | "ward")}><option value="province">{t`Tỉnh/Thành`}</option><option value="ward">{t`Xã/Phường`}</option></SelectRow></FormSection></div>{newType === "province" ? <ProvinceForm row={null} onCancel={() => setEditing(null)} onSaved={() => { refresh(); setEditing(null); }} /> : <WardForm row={null} provinces={provinces} defaultProvince={provinceCode} onCancel={() => setEditing(null)} onSaved={() => { refresh(); setEditing(null); }} />}</div> : editRow?.kind === "province" ? <ProvinceForm row={editRow.row as VnProvince} onCancel={() => setEditing(null)} onDelete={deleteEditing} onSaved={() => { refresh(); setEditing(null); }} /> : editRow?.kind === "ward" ? <WardForm row={editRow.row as VnWard} provinces={provinces} defaultProvince={provinceCode} onCancel={() => setEditing(null)} onDelete={deleteEditing} onSaved={() => { refresh(); setEditing(null); }} /> : null}
    </SidePanel>
  </section>;
}

function useProvinces() {
  return useQuery({
    queryKey: queryKeys.vnProvinces(),
    queryFn: () => listProvinces(),
    staleTime: 5 * 60_000,
  });
}

/** Một dòng danh mục — cùng kiểu dòng của Danh bạ: thẻ chung chia vạch, tick để chọn nhiều, bấm dòng để sửa. */
function DivisionRow({
  title,
  meta,
  selected,
  onToggleSelect,
  onClick,
}: {
  title: string;
  meta: string;
  selected: boolean;
  onToggleSelect: () => void;
  onClick: () => void;
}) {
  return (
    <li className="relative flex items-start gap-2 transition-colors hover:bg-hover after:absolute after:bottom-0 after:left-14 after:right-0 after:h-px after:bg-border last:after:hidden">
      <label className="cursor-pointer pl-3 pt-4">
        <CheckControl
          type="checkbox"
          checked={selected}
          onChange={onToggleSelect}
          aria-label={t`Chọn ${title}`}
        />
      </label>
      <button
        type="button"
        onClick={onClick}
        className="flex min-w-0 flex-1 items-start p-3 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{title}</span>
          <span className="block whitespace-normal text-sm text-muted-foreground">
            {meta}
          </span>
        </span>
        <IconChevronRight className="mt-1 size-5 shrink-0 text-muted-foreground" />
      </button>
    </li>
  );
}

function toggleInSet(prev: Set<string>, code: string): Set<string> {
  const next = new Set(prev);
  if (next.has(code)) next.delete(code);
  else next.add(code);
  return next;
}

function LoadingBox() {
  return (
    <div className="rounded-xl border bg-card p-4 shadow-sm">
      <p className="text-muted-foreground">{t`Đang tải…`}</p>
    </div>
  );
}

function ProvinceForm({
  row,
  onSaved,
  onCancel,
  onDelete,
}: {
  row: VnProvince | null;
  onSaved: () => void;
  onCancel: () => void;
  onDelete?: () => void;
}) {
  const toast = useToast();
  const [code, setCode] = useState(row?.code ?? "");
  const [name, setName] = useState(row?.name ?? "");
  const [region, setRegion] = useState<VnRegion>(row?.region ?? "bac");
  const [moreOpen, setMoreOpen] = useState(false);

  const saveM = useMutation({
    mutationFn: () => saveProvince({ code, name, region }, !row),
    onSuccess: () => {
      toast.success(row ? t`Đã cập nhật` : t`Đã thêm`);
      onSaved();
    },
    onError: (e) =>
      toast.error(t`Không lưu được`, { description: (e as Error).message }),
  });

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (code.trim() && name.trim()) saveM.mutate();
      }}
    >
      <FormSection footer={row ? t`Mã không đổi được vì địa chỉ thành viên đang tham chiếu tới mã này.` : undefined}>
        <TextField placeholder={t`Vd: 01`}
          id="prov-code"
          label={t`Mã`}
          icon={<IconTag />}
          required
          maxLength={10}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          disabled={!!row}
        />
        <TextField placeholder={t`Vd: Hà Nội`}
          id="prov-name"
          label={t`Tên`}
          icon={<IconMapPin />}
          required
          maxLength={100}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <SelectRow
          id="prov-region"
          label={t`Vùng miền`}
          icon={<IconMapPin />}
          value={region}
          onChange={(e) => setRegion(e.target.value as VnRegion)}
        >
          {(Object.keys(VN_REGION_LABEL) as VnRegion[]).map((r) => (
            <option key={r} value={r}>
              {VN_REGION_LABEL[r]}
            </option>
          ))}
        </SelectRow>
      </FormSection>
      <AdminDrawerActions onCancel={onCancel} hideCancel={!!row} saving={saveM.isPending} canSave={!!code.trim() && !!name.trim()} saveLabel={row ? t`Cập nhật` : t`Thêm`}>
        <>{row && <div className="relative"><Button type="button" variant="outline" onClick={() => setMoreOpen((v) => !v)}><IconMoreHorizontal />{t`Khác`}</Button>{moreOpen && <div role="menu" className="absolute bottom-full left-0 z-10 mb-2 min-w-28 rounded-xl border bg-card p-1 shadow-lg"><button type="button" role="menuitem" className="min-h-11 w-full rounded-lg px-3 text-left text-destructive hover:bg-hover" onClick={() => { setMoreOpen(false); onDelete?.(); }}>{t`Xoá`}</button></div>}</div>}<Button type="submit" disabled={saveM.isPending || !code.trim() || !name.trim()}><IconCheck />{saveM.isPending ? t`Đang lưu…` : row ? t`Cập nhật` : t`Thêm`}</Button></>
      </AdminDrawerActions>
    </form>
  );
}

function WardForm({
  row,
  provinces,
  defaultProvince,
  onSaved,
  onCancel,
  onDelete,
}: {
  row: VnWard | null;
  provinces: VnProvince[];
  defaultProvince: string;
  onSaved: () => void;
  onCancel: () => void;
  onDelete?: () => void;
}) {
  const toast = useToast();
  const [code, setCode] = useState(row?.code ?? "");
  const [name, setName] = useState(row?.name ?? "");
  const [provinceCode, setProvinceCode] = useState(
    row?.province_code ?? (defaultProvince || provinces[0]?.code || ""),
  );
  const [kind, setKind] = useState<VnWardKind>(row?.kind ?? "xa");
  const [moreOpen, setMoreOpen] = useState(false);

  const saveM = useMutation({
    mutationFn: () =>
      saveWard({ code, name, province_code: provinceCode, kind }, !row),
    onSuccess: () => {
      toast.success(row ? t`Đã cập nhật` : t`Đã thêm`);
      onSaved();
    },
    onError: (e) =>
      toast.error(t`Không lưu được`, { description: (e as Error).message }),
  });

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (code.trim() && name.trim() && provinceCode) saveM.mutate();
      }}
    >
      <FormSection footer={row ? t`Mã không đổi được vì địa chỉ thành viên đang tham chiếu tới mã này.` : undefined}>
        <TextField placeholder={t`Vd: 00004`}
          id="ward-code"
          label={t`Mã`}
          icon={<IconTag />}
          required
          maxLength={10}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          disabled={!!row}
        />
        <FieldRow id="ward-form-prov" label={t`Tỉnh/thành`}>
        <FilterableSelect
          id="ward-form-prov"
          value={provinceCode}
          onChange={setProvinceCode}
          options={provinces.map((p) => ({ value: p.code, label: p.name }))}
          emptyLabel={t`Chọn tỉnh/thành`}
          filterLabel={t`Tìm tỉnh/thành`}
          required
        />
        </FieldRow>
        <FieldRow id="ward-kind" label={t`Loại`}>
        <Select
          id="ward-kind"
          value={kind}
          onChange={(e) => setKind(e.target.value as VnWardKind)}
        >
          {(Object.keys(VN_WARD_KIND_LABEL) as VnWardKind[]).map((k) => (
            <option key={k} value={k}>
              {VN_WARD_KIND_LABEL[k]}
            </option>
          ))}
        </Select>
        </FieldRow>
        <TextField placeholder={t`Vd: Ba Đình`}
          id="ward-name"
          label={t`Tên (không kèm "Xã/Phường")`}
          icon={<IconMapPin />}
          required
          maxLength={100}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </FormSection>
      <AdminDrawerActions onCancel={onCancel} hideCancel={!!row} saving={saveM.isPending} canSave={!!code.trim() && !!name.trim() && !!provinceCode} saveLabel={row ? t`Cập nhật` : t`Thêm`}>
        <>{row && <div className="relative"><Button type="button" variant="outline" onClick={() => setMoreOpen((v) => !v)}><IconMoreHorizontal />{t`Khác`}</Button>{moreOpen && <div role="menu" className="absolute bottom-full left-0 z-10 mb-2 min-w-28 rounded-xl border bg-card p-1 shadow-lg"><button type="button" role="menuitem" className="min-h-11 w-full rounded-lg px-3 text-left text-destructive hover:bg-hover" onClick={() => { setMoreOpen(false); onDelete?.(); }}>{t`Xoá`}</button></div>}</div>}<Button type="submit" disabled={saveM.isPending || !code.trim() || !name.trim() || !provinceCode}><IconCheck />{saveM.isPending ? t`Đang lưu…` : row ? t`Cập nhật` : t`Thêm`}</Button></>
      </AdminDrawerActions>
    </form>
  );
}
