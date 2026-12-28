import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { Breadcrumb } from "@/components/Breadcrumb";
import type { EmbeddedForm } from "@/components/panel/embedded";
import { PanelLink } from "@/components/panel/PanelLink";
import {
  IconBuildings,
  IconCalendar,
  IconCheck,
  IconCompass,
  IconGrave,
  IconLayers,
  IconMapPin,
  IconPencil,
  IconScroll,
  IconSearch,
  IconUserPlus,
  IconX,
} from "@/components/icons";
import { AddressPicker, type AddressValue } from "@/components/AddressPicker";
import { PageHeader } from "@/components/PageHeader";
import { RestingPlacePhotosSection } from "@/components/RestingPlacePhotosSection";
import { PersonAvatar } from "@/components/PersonAvatar";
import { useToast } from "@/components/Toast";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FormActions } from "@/components/ui/form-actions";
import { FormSection } from "@/components/form/FormSection";
import { TextField } from "@/components/form/TextField";
import { SelectRow } from "@/components/form/SelectRow";
import { FilterableSelect } from "@/components/FilterableSelect";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { useAuth } from "@/hooks/useAuth";
import { canEditClan, useClanContext } from "@/hooks/useClanContext";
import { queryKeys } from "@/lib/queries/keys";
import { getKinshipIndex } from "@/lib/queries/kinship";
import { listCemeteries } from "@/lib/queries/cemeteries";
import {
  addOccupant,
  createRestingPlace,
  getRestingPlace,
  KIND_LOCATION_LABELS,
  removeOccupant,
  RESTING_PLACE_KIND_LABEL,
  RESTING_PLACE_STATUS_LABEL,
  updateRestingPlace,
  type RestingPlaceKind,
  type RestingPlaceStatus,
} from "@/lib/queries/restingPlaces";
import { matchesName } from "@/lib/unaccent";

import { t } from "@lingui/core/macro";
const KINDS = Object.keys(RESTING_PLACE_KIND_LABEL) as RestingPlaceKind[];
const STATUSES = Object.keys(
  RESTING_PLACE_STATUS_LABEL,
) as RestingPlaceStatus[];

interface StagedOccupant {
  personId: string;
  name: string;
  gender: "M" | "F";
  occupantId: string | null; // set if already saved (edit mode)
}

// Trình soạn / xem Markdown nặng → chỉ nạp khi cần.
const MarkdownEditor = lazy(() => import("@/components/markdown/MarkdownEditor"));

export default function RestingPlaceForm({
  embedded,
}: { embedded?: EmbeddedForm } = {}) {
  const { clan } = useClanContext();
  const readOnly = !!embedded?.readOnly;
  const canEdit = canEditClan(clan);
  const routeParams = useParams<{ graveId?: string }>();
  const graveId = embedded ? embedded.id : routeParams.graveId;
  const isEdit = !!graveId;
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();

  const [kind, setKind] = useState<RestingPlaceKind>("grave");
  const [name, setName] = useState("");
  const [locationName, setLocationName] = useState("");
  const [locationDetail, setLocationDetail] = useState("");
  const [address, setAddress] = useState("");
  // Tỉnh + xã/phường chọn từ danh mục — để hiện trên Bản đồ dòng họ.
  const [area, setArea] = useState<AddressValue>({
    province_code: null,
    ward_code: null,
  });
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [orientation, setOrientation] = useState("");
  const [status, setStatus] = useState<RestingPlaceStatus>("existing");
  const [builtYear, setBuiltYear] = useState("");
  const [material, setMaterial] = useState("");
  const [notes, setNotes] = useState("");
  const [cemeteryId, setCemeteryId] = useState("");
  const [occupants, setOccupants] = useState<StagedOccupant[]>([]);
  const [origOccupants, setOrigOccupants] = useState<StagedOccupant[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerFilter, setPickerFilter] = useState("");

  // Load existing (edit)
  const { data: existing } = useQuery({
    queryKey: ["resting-place", graveId, userId],
    queryFn: () => getRestingPlace(graveId!),
    enabled: isEdit,
  });
  useEffect(() => {
    if (!existing) return;
    setKind(existing.kind);
    setName(existing.name ?? "");
    setLocationName(existing.location_name ?? "");
    setLocationDetail(existing.location_detail ?? "");
    setAddress(existing.address ?? "");
    setArea({
      province_code: existing.province_code,
      ward_code: existing.ward_code,
    });
    setLat(existing.latitude != null ? String(existing.latitude) : "");
    setLng(existing.longitude != null ? String(existing.longitude) : "");
    setOrientation(existing.orientation ?? "");
    setStatus(existing.status);
    setBuiltYear(
      existing.built_year != null ? String(existing.built_year) : "",
    );
    setMaterial(existing.material ?? "");
    setNotes(existing.notes ?? "");
    setCemeteryId(existing.cemetery_id ?? "");
    const occ = existing.occupants.map((o) => ({
      personId: o.person_id,
      name: o.full_name,
      gender: o.gender,
      occupantId: o.occupant_id,
    }));
    setOccupants(occ);
    setOrigOccupants(occ);
  }, [existing]);

  const { data: clanIndex } = useQuery({
    queryKey: queryKeys.kinshipIndex(clan.id, userId),
    queryFn: () => getKinshipIndex(clan.id),
    enabled: !!userId && pickerOpen,
    staleTime: 5 * 60_000,
  });
  const { data: cemeteries } = useQuery({
    queryKey: ["cemeteries", clan.id, userId],
    queryFn: () => listCemeteries(clan.id),
    enabled: !!userId,
  });
  const candidates = useMemo(() => {
    if (!clanIndex) return [];
    const taken = new Set(occupants.map((o) => o.personId));
    return clanIndex.ordered
      .filter((p) => !taken.has(p.id) && matchesName(p.full_name, pickerFilter))
      .slice(0, 50);
  }, [clanIndex, occupants, pickerFilter]);

  const labels = KIND_LOCATION_LABELS[kind];

  const save = useMutation({
    mutationFn: async () => {
      const fields = {
        kind,
        name: name.trim() || null,
        location_name: locationName.trim() || null,
        location_detail: labels.detail ? locationDetail.trim() || null : null,
        address: address.trim() || null,
        province_code: area.province_code,
        ward_code: area.ward_code,
        latitude: lat.trim() ? Number(lat) : null,
        longitude: lng.trim() ? Number(lng) : null,
        orientation: kind === "grave" ? orientation.trim() || null : null,
        status,
        built_year: builtYear.trim() ? Math.floor(Number(builtYear)) : null,
        material: material.trim() || null,
        notes: notes.trim() || null,
        cemetery_id: cemeteryId || null,
      };
      let id = graveId ?? "";
      if (isEdit) {
        await updateRestingPlace(id, fields);
        // diff occupants
        const stagedIds = new Set(occupants.map((o) => o.personId));
        const origIds = new Set(origOccupants.map((o) => o.personId));
        for (const o of occupants)
          if (!origIds.has(o.personId)) await addOccupant(id, o.personId);
        for (const o of origOccupants)
          if (!stagedIds.has(o.personId) && o.occupantId)
            await removeOccupant(o.occupantId);
      } else {
        const res = await createRestingPlace(clan.id, fields);
        id = res.id;
        for (const o of occupants) await addOccupant(id, o.personId);
      }
      return id;
    },
    onSuccess: (id) => {
      qc.invalidateQueries({ queryKey: ["resting-places", clan.id] });
      qc.invalidateQueries({ queryKey: ["resting-place", id] });
      toast.success(isEdit ? t`Đã lưu` : t`Đã thêm`);
      if (embedded) embedded.onDone(id);
      else navigate(`/clans/${clan.id}/graves/${id}`);
    },
    onError: (e) =>
      toast.error(t`Không lưu được`, { description: (e as Error).message }),
  });
  useEffect(() => {
    embedded?.onFormStateChange?.({
      saving: save.isPending,
      valid: !!(locationName.trim() || name.trim()),
    });
  }, [embedded, locationName, name, save.isPending]);

  function useCurrentLocation() {
    if (!navigator.geolocation) {
      toast.error(t`Trình duyệt không hỗ trợ định vị`);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(6));
        setLng(pos.coords.longitude.toFixed(6));
        toast.success(t`Đã lấy vị trí hiện tại`);
      },
      () => toast.error(t`Không lấy được vị trí (cần cấp quyền định vị)`),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  const back = isEdit
    ? `/clans/${clan.id}/graves/${graveId}`
    : `/clans/${clan.id}/graves`;

  return (
    <div className="space-y-3">
      {!embedded && (
        <Breadcrumb
          items={[
            { label: clan.name, to: `/clans/${clan.id}` },
            { label: t`Mộ phần & tro cốt`, to: `/clans/${clan.id}/graves` },
            { label: isEdit ? t`Sửa` : t`Thêm` },
          ]}
        />
      )}
      {!embedded && (
        <PageHeader
          icon={<IconGrave className="h-7 w-7" />}
          title={isEdit ? t`Sửa nơi an nghỉ` : t`Thêm nơi an nghỉ`}
        />
      )}

      <form
        id="resting-place-form"
        onSubmit={(e) => {
          e.preventDefault();
          setFormError(null);
          if (!locationName.trim() && !name.trim()) {
            setFormError(t`Cần ít nhất tên hoặc nơi (nghĩa trang / chùa…).`);
            return;
          }
          save.mutate();
        }}
        className="space-y-6"
      >
        <fieldset
          disabled={readOnly}
          className={`m-0 min-w-0 border-0 p-0 ${readOnly ? "[&_:disabled]:!cursor-default [&_:disabled]:!opacity-100 [&_[data-edit-only]]:hidden" : ""}`}
        >
          <div className="merged-card">
          <FormSection>
          {/* Hình thức + Trạng thái — 2 trường ngắn, ghép 1 hàng */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SelectRow
                id="kind"
                label={t`Hình thức`}
                icon={<IconGrave />}
                value={kind}
                onChange={(e) => setKind(e.target.value as RestingPlaceKind)}
              >
                {KINDS.map((k) => (
                  <option key={k} value={k}>
                    {RESTING_PLACE_KIND_LABEL[k]}
                  </option>
                ))}
              </SelectRow>
            <SelectRow
                id="status"
                label={t`Trạng thái`}
                icon={<IconCheck />}
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as RestingPlaceStatus)
                }
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {RESTING_PLACE_STATUS_LABEL[s]}
                  </option>
                ))}
              </SelectRow>
          </div>

          <TextField
              id="name"
              label={t`Tên gọi (tuỳ chọn)`}
              icon={<IconGrave />}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t`vd: Mộ cụ Tổ, Tháp họ Cao`}
              maxLength={200}
            />

          {/* Nơi + vị trí chi tiết — ghép 1 hàng khi có cả hai */}
          <div
            className={
              labels.detail
                ? "grid grid-cols-1 gap-4 sm:grid-cols-2"
                : "space-y-2"
            }
          >
            <TextField
                id="loc-name"
                label={labels.name}
                icon={<IconMapPin />}
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
                placeholder={labels.namePh}
              />
            {labels.detail && (
              <TextField
                  id="loc-detail"
                  label={labels.detail}
                  icon={<IconMapPin />}
                  value={locationDetail}
                  onChange={(e) => setLocationDetail(e.target.value)}
                  placeholder={labels.detailPh}
                />
            )}
          </div>

          <div className="space-y-2">
            <Label className="block px-3 pt-2">{t`Khu vực (hiện trên Bản đồ)`}</Label>
            <AddressPicker
                  rows
              idPrefix="grave-area"
              value={area}
              onChange={setArea}
            />
          </div>

          <TextField
              id="address"
              label={t`Địa chỉ chi tiết`}
              icon={<IconMapPin />}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={t`vd: xã …, huyện …, tỉnh …`}
            />

          <div className="space-y-2">
            <Label htmlFor="cemetery">{t`Cơ sở / nghĩa trang (tuỳ chọn)`}</Label>
            {(cemeteries?.length ?? 0) >= 4 ? (
              <FilterableSelect
                id="cemetery"
                icon={<IconBuildings />}
                value={cemeteryId}
                onChange={setCemeteryId}
                options={(cemeteries ?? []).map((c) => ({ value: c.id, label: c.name }))}
                emptyLabel={t`— Không gắn —`}
                filterLabel={t`Lọc cơ sở`}
              />
            ) : (
              <Select
                id="cemetery"
                icon={<IconBuildings />}
                value={cemeteryId}
                onChange={(e) => setCemeteryId(e.target.value)}
              >
                <option value="">{t`— Không gắn —`}</option>
                {(cemeteries ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            )}
            <p className="text-xs text-muted-foreground">
              {t`Quản lý danh sách cơ sở ở`}{" "}
              <Link
                to={`/clans/${clan.id}/graves/cemeteries`}
                className="text-primary hover:underline"
              >
                {t`Cơ sở / nghĩa trang`}
              </Link>
              .
            </p>
          </div>

          <div className="space-y-2">
            <Label>{t`Toạ độ GPS (tuỳ chọn)`}</Label>
            <div className="flex flex-wrap items-center gap-2">
              <TextField id="grave-lat" label={t`Vĩ độ`} icon={<IconCompass />} inputMode="decimal" value={lat} onChange={(e) => setLat(e.target.value)} />
              <TextField id="grave-lng" label={t`Kinh độ`} icon={<IconCompass />} inputMode="decimal" value={lng} onChange={(e) => setLng(e.target.value)} />
              <Button
                type="button"
                variant="outline"
                onClick={useCurrentLocation}
                data-edit-only
              >
                <IconMapPin className="h-4 w-4 mr-1" /> {t`Lấy vị trí hiện tại`}
              </Button>
            </div>
            <p
              data-edit-only
              className="text-xs text-muted-foreground"
            >{t`Đứng tại nơi an nghỉ rồi bấm "Lấy vị trí hiện tại" để lưu toạ độ chỉ đường.`}</p>
          </div>

          {/* Các trường ngắn còn lại — ghép lưới 2 cột */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {kind === "grave" && (
              <div className="space-y-2">
                <Label htmlFor="orientation">{t`Hướng mộ (tuỳ chọn)`}</Label>
                <Input
                  id="orientation"
                  icon={<IconCompass />}
                  value={orientation}
                  onChange={(e) => setOrientation(e.target.value)}
                  placeholder={t`vd: hướng Đông Nam`}
                />
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="year">{t`Năm xây (tuỳ chọn)`}</Label>
              <Input
                id="year"
                icon={<IconCalendar />}
                inputMode="numeric"
                value={builtYear}
                onChange={(e) => setBuiltYear(e.target.value)}
                placeholder="vd: 1990"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="material">{t`Vật liệu (tuỳ chọn)`}</Label>
              <Input
                id="material"
                icon={<IconLayers />}
                value={material}
                onChange={(e) => setMaterial(e.target.value)}
                placeholder={t`vd: đá granit, xi măng`}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="notes" className="flex items-center gap-1.5 [&>svg]:h-4 [&>svg]:w-4">
              <IconScroll />
              {t`Ghi chú`}
            </Label>
            <Suspense fallback={<p className="text-sm text-muted-foreground">…</p>}>
              <MarkdownEditor
                value={notes}
                onChange={(v) => setNotes(v.slice(0, 5000))}
                height={340}
                preview="edit"
                placeholder={t`vd: năm cải táng, người trông coi, lối vào, ghi chú dòng tộc… (hỗ trợ Markdown)`}
              />
            </Suspense>
          </div>

          {/* Người an nghỉ */}
          <div className="space-y-2">
            <Label className="block">{t`Người an nghỉ tại đây`}</Label>
            {occupants.length > 0 && (
              <ul className="space-y-1.5">
                {occupants.map((o) => (
                  <li
                    key={o.personId}
                    className="flex items-center gap-2 rounded-md border bg-card px-3 py-2"
                  >
                    <PersonAvatar gender={o.gender} size={28} />
                    <span className="flex-1 truncate text-sm">{o.name}</span>
                    <button
                      type="button"
                      data-edit-only
                      aria-label={t`Bỏ`}
                      onClick={() =>
                        setOccupants((p) =>
                          p.filter((x) => x.personId !== o.personId),
                        )
                      }
                    >
                      <IconX className="h-4 w-4 text-muted-foreground hover:text-foreground" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {!pickerOpen ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                data-edit-only
                onClick={() => setPickerOpen(true)}
              >
                <IconUserPlus className="h-4 w-4 mr-1.5" />
                {t`Gắn người`}
              </Button>
            ) : (
              <div className="space-y-2 rounded-md border p-2">
                <Input
                  icon={<IconSearch />}
                  value={pickerFilter}
                  onChange={(e) => setPickerFilter(e.target.value)}
                  placeholder={t`Gõ tên để tìm (không cần dấu)`}
                  autoFocus
                />
                <ul className="max-h-60 overflow-y-auto divide-y text-sm">
                  {candidates.length === 0 && (
                    <li className="px-2 py-2 text-muted-foreground italic">
                      {clanIndex ? t`Không có người khớp.` : t`Đang tải…`}
                    </li>
                  )}
                  {candidates.map((p) => (
                    <li key={p.id}>
                      <button
                        type="button"
                        className="w-full text-left px-2 py-2 flex items-center gap-2 hover:bg-soft"
                        onClick={() => {
                          setOccupants((prev) => [
                            ...prev,
                            {
                              personId: p.id,
                              name: p.full_name,
                              gender: p.gender,
                              occupantId: null,
                            },
                          ]);
                          setPickerFilter("");
                        }}
                      >
                        <PersonAvatar gender={p.gender} size={28} />
                        <span className="truncate">{p.full_name}</span>
                        {p.birth_year && (
                          <span className="text-xs text-muted-foreground ml-auto">
                            {p.birth_year}
                          </span>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setPickerOpen(false)}
                >
                  Xong
                </Button>
              </div>
            )}
          </div>

          {formError && (
            <Alert variant="destructive">
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          )}
          </FormSection>
          </div>
        </fieldset>

        {/* Ảnh chỉ thêm được khi nơi an nghỉ đã có (đã lưu); thêm/gỡ lưu ngay, không chờ nút Lưu. */}
        {isEdit && graveId && (
          <RestingPlacePhotosSection
            placeId={graveId}
            editable={!readOnly && canEdit}
          />
        )}

        {readOnly ? (
          canEdit && (
            <FormActions>
              <Button asChild>
                <PanelLink
                  to={`/clans/${clan.id}/graves/${graveId}/edit`}
                  panel="grave-edit"
                  panelParams={{ pid: graveId }}
                >
                  <IconPencil className="h-4 w-4 mr-1.5" /> {t`Sửa`}
                </PanelLink>
              </Button>
            </FormActions>
          )
        ) : embedded ? null : (
          <FormActions className="!flex-nowrap [&>*]:flex-1">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate(back)}
            >
              <IconX className="h-4 w-4 mr-1.5" /> {t`Huỷ`}
            </Button>
            <Button type="submit" disabled={save.isPending}>
              <IconCheck className="h-4 w-4 mr-1.5" />
              {save.isPending ? t`Đang lưu…` : t`Lưu`}
            </Button>
          </FormActions>
        )}
      </form>
    </div>
  );
}
