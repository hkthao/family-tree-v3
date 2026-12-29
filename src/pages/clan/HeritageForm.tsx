import { PersonLinkRows } from "@/components/PersonLinkRows";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { GeoFields } from "@/components/form/GeoFields";
import { TextAreaField } from "@/components/form/TextAreaField";
import { MarkdownField } from "@/components/markdown/MarkdownField";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { Breadcrumb } from "@/components/Breadcrumb";
import type { EmbeddedForm } from "@/components/panel/embedded";
import { PanelLink } from "@/components/panel/PanelLink";
import {
  IconCalendar,
  IconCheck,
  IconMapPin,
  IconPencil,
  IconScroll,
  IconTag,
  IconHelp,
  IconX,
} from "@/components/icons";
import { AddressPicker, type AddressValue } from "@/components/AddressPicker";
import { HeritagePhotosSection } from "@/components/HeritagePhotosSection";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/components/Toast";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FormActions } from "@/components/ui/form-actions";
import { FormSection } from "@/components/form/FormSection";
import { TextField } from "@/components/form/TextField";
import { SelectRow } from "@/components/form/SelectRow";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";
import { canEditClan, useClanContext } from "@/hooks/useClanContext";
import {
  addHeritagePerson,
  createHeritageItem,
  getHeritageItem,
  HERITAGE_CATEGORY_LABEL,
  HERITAGE_CATEGORY_HINT,
  HERITAGE_CATEGORY_PROMPTS,
  removeHeritagePerson,
  updateHeritageItem,
  type HeritageCategory,
} from "@/lib/queries/heritage";

import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
const CATEGORIES = Object.keys(HERITAGE_CATEGORY_LABEL) as HeritageCategory[];

interface StagedPerson {
  personId: string;
  name: string;
  gender: "M" | "F";
  linkId: string | null; // set if already saved (edit mode)
}

// Trình soạn Markdown nặng → chỉ nạp khi mở form.

export default function HeritageForm({
  embedded,
}: { embedded?: EmbeddedForm } = {}) {
  const { clan } = useClanContext();
  const readOnly = !!embedded?.readOnly;
  const canEdit = canEditClan(clan);
  const routeParams = useParams<{ itemId?: string }>();
  const itemId = embedded ? embedded.id : routeParams.itemId;
  const isEdit = !!itemId;
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();

  const [category, setCategory] = useState<HeritageCategory>("place");
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [body, setBody] = useState("");
  const [locationName, setLocationName] = useState("");
  const [address, setAddress] = useState("");
  // Tỉnh + xã/phường chọn từ danh mục — để hiện trên Bản đồ dòng họ (chỉ mục kiểu nơi chốn).
  const [area, setArea] = useState<AddressValue>({
    province_code: null,
    ward_code: null,
  });
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [builtYear, setBuiltYear] = useState("");
  const [people, setPeople] = useState<StagedPerson[]>([]);
  const [origPeople, setOrigPeople] = useState<StagedPerson[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  const { data: existing } = useQuery({
    queryKey: ["heritage-item", itemId, userId],
    queryFn: () => getHeritageItem(itemId!),
    enabled: isEdit,
  });
  useEffect(() => {
    if (!existing) return;
    setCategory(existing.category);
    setTitle(existing.title);
    setSummary(existing.summary ?? "");
    // Bài cũ chia đoạn: gộp vào một ô Markdown, mỗi đoạn thành một tiêu đề ##. Chỉ đổi dữ liệu khi bấm Lưu.
    setBody(
      [existing.body, ...(existing.sections ?? []).map((s) => [s.heading && `## ${s.heading}`, s.body].filter(Boolean).join("\n\n"))]
        .filter(Boolean)
        .join("\n\n"),
    );
    setLocationName(existing.location_name ?? "");
    setAddress(existing.address ?? "");
    setArea({
      province_code: existing.province_code,
      ward_code: existing.ward_code,
    });
    setLat(existing.latitude != null ? String(existing.latitude) : "");
    setLng(existing.longitude != null ? String(existing.longitude) : "");
    setBuiltYear(
      existing.built_year != null ? String(existing.built_year) : "",
    );
    const ppl = existing.people.map((p) => ({
      personId: p.person_id,
      name: p.full_name,
      gender: p.gender,
      linkId: p.link_id,
    }));
    setPeople(ppl);
    setOrigPeople(ppl);
  }, [existing]);


  const isPlace = category === "place";

  const save = useMutation({
    mutationFn: async () => {
      const fields = {
        category,
        title: title.trim(),
        summary: summary.trim() || null,
        body: body.trim() || null,
        sections: [],
        location_name: isPlace ? locationName.trim() || null : null,
        address: isPlace ? address.trim() || null : null,
        province_code: isPlace ? area.province_code : null,
        ward_code: isPlace ? area.ward_code : null,
        latitude: isPlace && lat.trim() ? Number(lat) : null,
        longitude: isPlace && lng.trim() ? Number(lng) : null,
        built_year:
          isPlace && builtYear.trim() ? Math.floor(Number(builtYear)) : null,
      };
      let id = itemId ?? "";
      if (isEdit) {
        await updateHeritageItem(id, fields);
        const stagedIds = new Set(people.map((p) => p.personId));
        const origIds = new Set(origPeople.map((p) => p.personId));
        for (const p of people)
          if (!origIds.has(p.personId)) await addHeritagePerson(id, p.personId);
        for (const p of origPeople)
          if (!stagedIds.has(p.personId) && p.linkId)
            await removeHeritagePerson(p.linkId);
      } else {
        const res = await createHeritageItem(clan.id, fields);
        id = res.id;
        for (const p of people) await addHeritagePerson(id, p.personId);
      }
      return id;
    },
    onSuccess: (id) => {
      qc.invalidateQueries({ queryKey: ["heritage", clan.id] });
      qc.invalidateQueries({ queryKey: ["heritage-item", id] });
      toast.success(isEdit ? t`Đã lưu` : t`Đã thêm`, {
        description: isEdit
          ? undefined
          : t`Giờ bạn có thể thêm ảnh và ghi âm kể chuyện.`,
      });
      if (embedded) embedded.onDone(id);
      else navigate(`/clans/${clan.id}/heritage/${id}`);
    },
    onError: (e) =>
      toast.error(t`Không lưu được`, { description: (e as Error).message }),
  });
  useEffect(() => {
    embedded?.onFormStateChange?.({ saving: save.isPending, valid: !!title.trim() });
  }, [embedded, save.isPending, title]);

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
    ? `/clans/${clan.id}/heritage/${itemId}`
    : `/clans/${clan.id}/heritage`;
  const prompts = HERITAGE_CATEGORY_PROMPTS[category];

  return (
    <div className="space-y-3">
      {!embedded && (
        <Breadcrumb
          items={[
            { label: clan.name, to: `/clans/${clan.id}` },
            { label: t`Di sản dòng họ`, to: `/clans/${clan.id}/heritage` },
            { label: isEdit ? t`Sửa` : t`Thêm` },
          ]}
        />
      )}
      {!embedded && (
        <PageHeader
          icon={<IconScroll className="h-7 w-7" />}
          title={isEdit ? t`Sửa mục di sản` : t`Thêm mục di sản`}
          description={t`Lưu lại từ đường, tục lệ, giai thoại, tư liệu của dòng họ.`}
        />
      )}

      <form
        id="heritage-form"
        onSubmit={(e) => {
          e.preventDefault();
          setFormError(null);
          if (!title.trim()) {
            setFormError(t`Hãy nhập tên / tiêu đề cho mục này.`);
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
          {/* Loại */}
          <SelectRow
              id="category"
              label={t`Loại di sản`}
              icon={<IconTag />}
              value={category}
              onChange={(e) => setCategory(e.target.value as HeritageCategory)}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {HERITAGE_CATEGORY_LABEL[c]}
                </option>
              ))}
            </SelectRow>
            <p className="field-row-hint">{HERITAGE_CATEGORY_HINT[category]}</p>

          {/* Tiêu đề */}
          <TextField
              id="title"
              label={t`Tên / tiêu đề`}
              required
              markRequiredWithStar
              icon={<IconScroll />}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                isPlace
                  ? t`vd: Từ đường họ Nguyễn`
                  : t`vd: Lệ giỗ Tổ mùng 10 tháng Giêng`
              }
              maxLength={200}
            />

          {/* Nơi (chỉ place) */}
          {isPlace && (
            <>
              <TextField
                  id="loc-name"
                  label={t`Ở đâu`}
                  icon={<IconMapPin />}
                  value={locationName}
                  onChange={(e) => setLocationName(e.target.value)}
                  placeholder={t`vd: thôn …, xã …`}
                />
                <AddressPicker
                  rows
                  idPrefix="heritage-area"
                  value={area}
                  onChange={setArea}
                />
              <p className="field-row-hint">{t`Tỉnh và xã dùng để hiện trên Bản đồ.`}</p>
              <TextField
                  id="address"
                  label={t`Địa chỉ chi tiết (tuỳ chọn)`}
                  icon={<IconMapPin />}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={t`vd: xã …, huyện …, tỉnh …`}
                />
                <TextField
                    id="year"
                    label={t`Lập / xây năm (tuỳ chọn)`}
                    icon={<IconCalendar />}
                    inputMode="numeric"
                    value={builtYear}
                    onChange={(e) => setBuiltYear(e.target.value)}
                    placeholder="vd: 1920"
                  />
              <GeoFields idPrefix="heritage" lat={lat} lng={lng} onLat={setLat} onLng={setLng} onLocate={useCurrentLocation}
                note={t`Đứng tại từ đường rồi bấm để lưu toạ độ chỉ đường.`} />
            </>
          )}

          {/* Mô tả ngắn — textarea để dòng dài đọc/sửa dễ hơn (input 1 dòng
            bị tràn ngang, khó đọc). */}
          <div className="md-slot">
            <TextAreaField id="summary" label={t`Mô tả ngắn (tuỳ chọn)`}>
              <Textarea
                id="summary"
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                rows={2}
                maxLength={300}
                placeholder={t`Một câu tóm tắt, hiện ở danh sách`}
              />
            </TextAreaField>
            <p className="md-field-count">{summary.length}/300</p>
          </div>

          {/* Nội dung + câu hỏi gợi ý (dành cho người lớn tuổi) */}
          <div className="md-slot space-y-2">
            <MarkdownField
              textareaId="body"
              label={t`Nội dung`}
              value={body}
              onChange={setBody}
              height={440}
              placeholder={t`Kể lại bằng lời của bạn… (hỗ trợ Markdown: ## tiêu đề, - danh sách, > trích dẫn)`}
            />
            <div className="form-tip">
              <span aria-hidden="true" className="form-tip-icon"><IconHelp /></span>
              <p className="form-tip-label">{t`Gợi ý — bạn chỉ cần lần lượt trả lời:`}</p>
              <ul className="list-disc pl-5">
                {prompts.map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ul>
              <p><Trans>Sau khi lưu, bạn có thể <strong>thêm ảnh</strong> và <strong>ghi âm kể chuyện</strong> ở trang chi tiết.</Trans></p>
            </div>
          </div>

          <PersonLinkRows
            id="linked-person"
            label={t`Người liên quan trong họ (tuỳ chọn)`}
            clanId={clan.id}
            userId={userId}
            people={people}
            onAdd={(person) => setPeople((prev) => [...prev, { ...person, linkId: null }])}
            onRemove={(personId) => setPeople((prev) => prev.filter((x) => x.personId !== personId))}
          />

          {formError && (
            <Alert variant="destructive">
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          )}
          </FormSection>
          </div>
        </fieldset>

        {/* Ảnh chỉ thêm được khi mục đã có (đã lưu); thêm/gỡ lưu ngay, không chờ nút Lưu. */}
        {isEdit && itemId && (
          <HeritagePhotosSection
            itemId={itemId}
            editable={!readOnly && canEdit}
          />
        )}

        {readOnly ? (
          canEdit && (
            <FormActions>
              <Button asChild>
                <PanelLink
                  to={`/clans/${clan.id}/heritage/${itemId}/edit`}
                  panel="heritage-edit"
                  panelParams={{ pid: itemId }}
                >
                  <IconPencil className="h-4 w-4 mr-1.5" /> {t`Sửa`}
                </PanelLink>
              </Button>
            </FormActions>
          )
        ) : embedded ? null : (
          <FormActions className="!flex-nowrap max-lg:[&>*]:flex-1">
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
