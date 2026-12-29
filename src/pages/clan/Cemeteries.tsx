import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { TextAreaField } from "@/components/form/TextAreaField";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { Breadcrumb } from "@/components/Breadcrumb";
import { DetailRows } from "@/components/DetailRows";
import { FormSection } from "@/components/form/FormSection";
import { TextField } from "@/components/form/TextField";
import { HeritageHubRow } from "@/components/HeritageHubRow";
import { useHubEmbedded } from "@/components/hubEmbed";
import { DividedList } from "@/components/DividedList";
import { useConfirm } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { Fab } from "@/components/Fab";
import { IconBuildings, IconCompass, IconGrave, IconMapPin, IconPencil, IconSearch, IconTrash, IconX } from "@/components/icons";
import { PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { SearchInput } from "@/components/SearchInput";
import { FilterDrawer } from "@/components/FilterDrawer";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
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
} from "@/hooks/useClientPaging";
import {
  createCemetery,
  deleteCemetery,
  listCemeteries,
  updateCemetery,
  type CemeteryListItem,
} from "@/lib/queries/cemeteries";
import { unaccent } from "@/lib/unaccent";

import { t } from "@lingui/core/macro";
/** Trạng thái ngăn kéo: thêm mới, xem (chỉ đọc) hoặc sửa một cơ sở. */
type PanelState =
  { mode: "new" } | { mode: "view" | "edit"; item: CemeteryListItem } | null;

export default function Cemeteries() {
  const embedded = useHubEmbedded();
  const { clan } = useClanContext();
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const qc = useQueryClient();
  const toast = useToast();
  const askConfirm = useConfirm();
  const canEdit = canEditClan(clan);

  const { data: cemeteries } = useQuery({
    queryKey: ["cemeteries", clan.id, userId],
    queryFn: () => listCemeteries(clan.id),
    enabled: !!userId,
  });

  const [panel, setPanel] = useState<PanelState>(null);
  const [formState, setFormState] = useState({ key: "", saving: false, valid: false });
  const formKey = panel?.mode === "new" ? "new" : panel ? `${panel.mode}:${panel.item.id}` : "closed";
  const activeFormState = formState.key === formKey
    ? formState
    : { key: formKey, saving: false, valid: false };
  const closePanel = () => setPanel(null);
  const invalidate = () =>
    qc.invalidateQueries({ queryKey: ["cemeteries", clan.id] });

  // Từ khoá tìm nằm trên URL (?q=) nên bấm Back vẫn giữ nguyên.
  const {
    q: search,
    text: searchText,
    setText: setSearchText,
  } = useSearchBox();
  const filtered = useMemo(() => {
    const q = unaccent(search.trim()).toLowerCase();
    if (!q) return cemeteries ?? [];
    return (cemeteries ?? []).filter((c) =>
      unaccent(`${c.name} ${c.address ?? ""}`)
        .toLowerCase()
        .includes(q),
    );
  }, [cemeteries, search]);
  const paging = useClientPaging(filtered);

  const deleteM = useMutation({
    mutationFn: (id: string) => deleteCemetery(id),
    onSuccess: () => {
      invalidate();
      closePanel();
      toast.success(t`Đã xoá cơ sở`);
    },
    onError: (e) =>
      toast.error(t`Không xoá được`, { description: (e as Error).message }),
  });

  return (
    <div className="space-y-3">
      {!embedded && <Breadcrumb
        items={[
          { label: clan.name, to: `/clans/${clan.id}` },
          { label: t`Mộ phần & tro cốt`, to: `/clans/${clan.id}/graves` },
          { label: t`Cơ sở / nghĩa trang` },
        ]}
      />}
      {!embedded && <PageHeader
        icon={<IconMapPin className="h-7 w-7" />}
        title={t`Cơ sở / nghĩa trang`}
        description={t`Nghĩa trang, chùa, hoa viên, tháp lưu tro… để gom các mộ phần theo cơ sở.`}
        actionsBelow
        actions={
          canEdit ? (
            <Fab
              onClick={() => setPanel({ mode: "new" })}
              label={t`Thêm cơ sở`}
            />
          ) : undefined
        }
      />}

      <SearchInput
        label={t`Tìm cơ sở`}
        value={searchText}
        onChange={(e) => {
          setSearchText(e.target.value);
        }}
        placeholder={t`Tìm theo tên / địa chỉ…`}
      />

      {!cemeteries ? (
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <p className="text-muted-foreground">{t`Đang tải…`}</p>
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<IconSearch className="h-10 w-10" />}
          title={
            search.trim() ? t`Không có cơ sở nào khớp` : t`Chưa có cơ sở nào`
          }
          description={
            search.trim()
              ? t`Thử bỏ bớt từ khoá.`
              : canEdit
                ? t`Bấm nút '+' để tạo cơ sở đầu tiên.`
                : t`Chưa có dữ liệu.`
          }
        />
      ) : (
        <DividedList as="ul" inset="icon" className="border shadow-sm [&>*+*]:before:left-[72px]">
          {paging.paged.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => setPanel({ mode: "view", item: c })}
                className="w-full text-left transition-colors hover:bg-soft"
              >
                <HeritageHubRow tone="blue" icon={<IconBuildings className="size-5" />} title={c.name} lines={[c.address, [c.latitude != null && c.longitude != null ? t`Có vị trí` : "", t`${c.place_count} nơi an nghỉ`].filter(Boolean).join(" · ")]} />
              </button>
            </li>
          ))}
        </DividedList>
      )}

      {filtered.length > 0 && (
        <Pagination
          page={paging.page}
          totalPages={paging.totalPages}
          total={paging.total}
          pageSize={paging.pageSize}
          unit={t`cơ sở`}
          onPageChange={paging.setPage}
          pageSizeOptions={LIST_PAGE_SIZE_OPTIONS}
          onPageSizeChange={paging.setPageSize}
        />
      )}

      {!embedded && <p className="pt-2 text-xs text-muted-foreground">
        <Link
          to={`/clans/${clan.id}/graves`}
          className="inline-flex items-center gap-1 text-primary hover:underline"
        >
          <IconGrave className="h-3.5 w-3.5" /> {t`Về danh sách mộ phần`}
        </Link>
      </p>}

      {panel?.mode === "view" ? (
      <FilterDrawer
        open
        title={t`Chi tiết cơ sở`}
        onClose={closePanel}
        presentation="drawer"
        footer={canEdit ? <>
          <Button variant="destructive-outline" onClick={() => askConfirm({ title: t`Xoá cơ sở "${panel.item.name}"?`, description: t`Các mộ đang gắn cơ sở này sẽ bị gỡ liên kết (không xoá mộ).`, confirmLabel: t`Xoá`, destructive: true }).then((ok) => ok && deleteM.mutate(panel.item.id))}><IconTrash className="size-4" />{t`Xoá`}</Button>
          <Button onClick={() => setPanel({ mode: "edit", item: panel.item })}><IconPencil className="size-4" />{t`Sửa`}</Button>
        </> : undefined}
      >
        <div className="space-y-5 pb-2">
          <section className="rounded-2xl border-t-[3px] border-primary bg-card px-4 py-4 text-center">
            <p className="text-sm font-semibold uppercase tracking-wide text-primary">{t`Cơ sở / nghĩa trang`}</p>
            <h3 className="mt-1 font-serif text-2xl font-bold">{panel.item.name}</h3>
            <p className="mt-1 text-muted-foreground">{panel.item.name}</p>
          </section>
          <h3 className="px-2 font-semibold">{t`Thông tin`}</h3>
          <DetailRows rows={[
            { icon: <IconBuildings />, label: t`Tên cơ sở`, value: panel.item.name },
            { icon: <IconMapPin />, label: t`Địa chỉ`, value: panel.item.address },
          ]} />
          <h3 className="px-2 font-semibold">{t`Toạ độ GPS`}</h3>
          <DetailRows rows={[
            { icon: <IconCompass />, label: t`Vĩ độ`, value: panel.item.latitude?.toFixed(4) ?? "" },
            { icon: <IconCompass />, label: t`Kinh độ`, value: panel.item.longitude?.toFixed(4) ?? "" },
          ]} />
          {panel.item.notes && <><h3 className="px-2 font-semibold">{t`Ghi chú`}</h3><DetailRows rows={[{ icon: <IconMapPin />, label: t`Ghi chú`, value: panel.item.notes }]} /></>}
          <DetailRows rows={[{ icon: <IconGrave />, label: t`Mộ phần ở cơ sở này`, value: panel.item.place_count, href: `/clans/${clan.id}/graves?cemetery=${panel.item.id}` }]} />
        </div>
      </FilterDrawer>
      ) : <FilterDrawer
        open={panel !== null}
        title={
          panel?.mode === "new"
            ? t`Thêm cơ sở`
            : panel?.mode === "edit"
              ? t`Sửa cơ sở`
              : t`Cơ sở / nghĩa trang`
        }
        subtitle={panel && panel.mode !== "new" ? panel.item.name : undefined}
        onClose={closePanel}
        presentation="drawer"
        guard
        footer={(requestClose) => <><Button type="button" variant="outline" onClick={requestClose}><IconX className="mr-1.5 h-4 w-4" />{t`Huỷ`}</Button><Button type="submit" form="cemetery-form" disabled={activeFormState.saving || !activeFormState.valid}>{activeFormState.saving ? t`Đang lưu…` : t`Lưu`}</Button></>}
      >
        {panel && (
          <CemeteryForm
            key={
              panel.mode === "new" ? "new" : `${panel.mode}-${panel.item.id}`
            }
            clanId={clan.id}
            initial={panel.mode === "new" ? null : panel.item}
            readOnly={false}
            canEdit={canEdit}
            onEdit={() => undefined}
            onCancel={() =>
              setPanel(
                panel.mode === "edit"
                  ? { mode: "view", item: panel.item }
                  : null,
              )
            }
            onSaved={() => {
              closePanel();
              invalidate();
            }}
            onFormStateChange={(state) => setFormState({ key: formKey, ...state })}
            onDelete={
              panel.mode === "edit"
                ? async () => {
                    const ok = await askConfirm({
                      title: t`Xoá cơ sở "${panel.item.name}"?`,
                      description: t`Các mộ đang gắn cơ sở này sẽ bị gỡ liên kết (không xoá mộ).`,
                      confirmLabel: t`Xoá`,
                      destructive: true,
                    });
                    if (ok) deleteM.mutate(panel.item.id);
                  }
                : undefined
            }
          />
        )}
      </FilterDrawer>}
    </div>
  );
}

function CemeteryForm({
  clanId,
  initial,
  readOnly,
  canEdit,
  onEdit,
  onCancel,
  onSaved,
  onDelete,
  onFormStateChange,
}: {
  clanId: string;
  /** null = thêm mới. */
  initial: CemeteryListItem | null;
  readOnly: boolean;
  canEdit: boolean;
  onEdit: () => void;
  onCancel: () => void;
  onSaved: () => void;
  onDelete?: () => void;
  onFormStateChange: (state: { saving: boolean; valid: boolean }) => void;
}) {
  const toast = useToast();
  const [name, setName] = useState(initial?.name ?? "");
  const [address, setAddress] = useState(initial?.address ?? "");
  const [lat, setLat] = useState(
    initial?.latitude != null ? String(initial.latitude) : "",
  );
  const [lng, setLng] = useState(
    initial?.longitude != null ? String(initial.longitude) : "",
  );
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const m = useMutation({
    mutationFn: () => {
      const fields = {
        name: name.trim(),
        address: address.trim() || null,
        latitude: lat.trim() ? Number(lat) : null,
        longitude: lng.trim() ? Number(lng) : null,
        notes: notes.trim() || null,
      };
      return initial
        ? updateCemetery(initial.id, fields).then(() => ({ id: initial.id }))
        : createCemetery(clanId, fields);
    },
    onSuccess: () => {
      toast.success(initial ? t`Đã lưu` : t`Đã thêm cơ sở`);
      onSaved();
    },
    onError: (e) =>
      toast.error(t`Không lưu được`, { description: (e as Error).message }),
  });
  useEffect(() => {
    onFormStateChange({ saving: m.isPending, valid: !!name.trim() });
  }, [m.isPending, name, onFormStateChange]);

  function useCurrentLocation() {
    if (!navigator.geolocation)
      return toast.error(t`Trình duyệt không hỗ trợ định vị`);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLat(p.coords.latitude.toFixed(6));
        setLng(p.coords.longitude.toFixed(6));
      },
      () => toast.error(t`Không lấy được vị trí (cần cấp quyền)`),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  return (
    <form
      id="cemetery-form"
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) m.mutate();
      }}
    >
      <ReadOnlyFieldset readOnly={readOnly}>
        <div className="merged-card">
        <FormSection>
        <TextField
            id="cem-name"
            label={t`Tên cơ sở`}
            required
            markRequiredWithStar
            icon={<IconBuildings />}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t`vd: Nghĩa trang Lạc Hồng, Chùa Vĩnh Nghiêm`}
            maxLength={200}
          />
        <TextField
            id="cem-addr"
            label={t`Địa chỉ`}
            icon={<IconMapPin />}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder={t`vd: xã …, huyện …, tỉnh …`}
          />
        <div className="space-y-2">
          <Label>{t`Toạ độ GPS (tuỳ chọn)`}</Label>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              className="w-32"
              icon={<IconCompass />}
              inputMode="decimal"
              value={lat}
              onChange={(e) => setLat(e.target.value)}
              placeholder={t`vĩ độ`}
            />
            <Input
              className="w-32"
              icon={<IconCompass />}
              inputMode="decimal"
              value={lng}
              onChange={(e) => setLng(e.target.value)}
              placeholder={t`kinh độ`}
            />
            <Button
              type="button"
              variant="outline"
              data-edit-only
              onClick={useCurrentLocation}
            >
              <IconMapPin className="mr-1 h-4 w-4" /> {t`Lấy vị trí hiện tại`}
            </Button>
          </div>
        </div>
        <TextAreaField id="cem-notes" label={t`Ghi chú`}>
          <Textarea
            id="cem-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t`Chạm để nhập`}
          />
        </TextAreaField>
        </FormSection>
        </div>
      </ReadOnlyFieldset>

      {readOnly && initial && (
        <Link
          to={`/clans/${clanId}/graves?cemetery=${initial.id}`}
          className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
        >
          <IconGrave className="h-4 w-4" />
          {t`Xem ${initial.place_count} mộ phần ở cơ sở này →`}
        </Link>
      )}

      {readOnly && <ViewEditActions
        className="!flex-nowrap [&>*]:flex-1"
        readOnly={readOnly}
        canEdit={canEdit}
        onEdit={onEdit}
        onCancel={onCancel}
        onDelete={onDelete}
        cancelLabel={t`Huỷ`}
        saving={m.isPending}
        canSave={!!name.trim()}
        saveLabel={t`Lưu`}
      />}
    </form>
  );
}
