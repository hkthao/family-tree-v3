import { CheckRow } from "@/components/form/CheckRow";
import { FormSection } from "@/components/form/FormSection";
import { SelectRow } from "@/components/form/SelectRow";
import { TextField } from "@/components/form/TextField";
import { PersonRoleSelect } from "@/components/PersonRoleSelect";
import { isPersonRole, type PersonRole } from "@/lib/personRoles";
import { lazy, Suspense } from "react";
import { BirthOrderPicker } from "@/components/BirthOrderPicker";
import { CalendarDateInput } from "@/components/CalendarDateInput";
import { GenderRadioGroup } from "@/components/GenderRadioGroup";
import { FormGroup } from "@/components/FormGroup";
import {
  IconBellOff,
  IconBook,
  IconBriefcase,
  IconFlame,
  IconGraduation,
  IconGrave,
  IconHourglass,
  IconMapPin,
  IconPencil,
  IconSeal,
  IconTree,
  IconUser,
} from "@/components/icons";
import { PersonAddressCard } from "@/components/PersonAddressCard";
import type { PersonAddressInput } from "@/lib/queries/personAddresses";
import { Label } from "@/components/ui/label";
import {
  buildDeathAnniversary,
  buildPersonDateColumns,
  EMPTY_CALENDAR_DATE,
  EMPTY_LUNAR_CALENDAR_DATE,
  loadCalendarDateValue,
  type CalendarDateValue,
} from "@/lib/personDates";
import type { PersonDetail } from "@/lib/queries/persons";

import { t } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";

/**
 * Bộ ô nhập hồ sơ một người — DÙNG CHUNG cho form Thêm/Sao chép (NewPerson) và
 * form Sửa/Xem (EditPerson). Thêm ô mới, đổi chữ, đổi nhóm card: sửa MỘT chỗ ở đây.
 * Trang chủ form chỉ lo nạp dữ liệu, nút Lưu và những gì riêng của nó (ảnh, dòng thời gian…).
 */
// Trình soạn Markdown nặng → chỉ nạp khi mở form.
const MarkdownEditor = lazy(
  () => import("@/components/markdown/MarkdownEditor"),
);

export interface PersonFormValues {
  fullName: string;
  gender: "M" | "F";
  isLiving: boolean;
  isRoot: boolean;
  role: PersonRole | null;
  birth: CalendarDateValue;
  death: CalendarDateValue;
  birthPlace: string;
  burialPlace: string;
  courtesyName: string;
  nickname: string;
  posthumousName: string;
  bio: string;
  lifespanYears: string;
  /** Học vị, đỗ đạt. */
  education: string;
  /** Nghề nghiệp, chức vụ, truy phong. */
  occupation: string;
  /** Hoàn cảnh mất ("" = bình thường). */
  deathCircumstance: "" | "hy_sinh" | "chet_tran" | "mat_tich";
  /** Chỉ form Sửa. */
  todoExcluded: boolean;
  /** Chỉ form Sửa. */
  birthOrder: string;
}

export const EMPTY_PERSON_FORM: PersonFormValues = {
  fullName: "",
  gender: "M",
  isLiving: true,
  isRoot: false,
  role: null,
  birth: EMPTY_CALENDAR_DATE,
  death: EMPTY_LUNAR_CALENDAR_DATE,
  birthPlace: "",
  burialPlace: "",
  courtesyName: "",
  nickname: "",
  posthumousName: "",
  bio: "",
  lifespanYears: "",
  education: "",
  occupation: "",
  deathCircumstance: "",
  todoExcluded: false,
  birthOrder: "",
};

/** Giá trị form từ một hàng persons (nạp form Sửa, hoặc điền sẵn khi Sao chép). */
export function personFormFromPerson(p: PersonDetail): PersonFormValues {
  return {
    fullName: p.full_name,
    gender: p.gender,
    isLiving: p.is_living,
    isRoot: p.is_root,
    role: isPersonRole(p.role) ? p.role : null,
    birth: loadCalendarDateValue({
      solarDate: p.birth_date,
      solarPrecision: p.birth_date_precision,
      lunarYear: p.birth_lunar_year,
      lunarMonth: p.birth_lunar_month,
      lunarDay: p.birth_lunar_day,
    }),
    // Ưu tiên nhập âm lịch cho ngày mất (giỗ thường chỉ có tháng/ngày âm, không có năm).
    death: loadCalendarDateValue(
      {
        solarDate: p.death_date,
        solarPrecision: p.death_date_precision,
        lunarYear: p.death_lunar_year,
        lunarMonth: p.death_lunar_month,
        lunarDay: p.death_lunar_day,
      },
      true,
    ),
    birthPlace: p.birth_place ?? "",
    burialPlace: p.burial_place ?? "",
    courtesyName: p.courtesy_name ?? "",
    nickname: p.nickname ?? "",
    posthumousName: p.posthumous_name ?? "",
    bio: p.bio ?? "",
    lifespanYears: p.lifespan_years != null ? String(p.lifespan_years) : "",
    education: p.education ?? "",
    occupation: p.occupation ?? "",
    deathCircumstance: p.death_circumstance ?? "",
    todoExcluded: p.todo_excluded ?? false,
    birthOrder: p.birth_order != null ? String(p.birth_order) : "",
  };
}

/** Người này đã có dữ liệu ở card "Chi tiết bổ sung" chưa — có thì mở sẵn, không giấu dữ liệu. */
export function personHasDetails(p: PersonDetail): boolean {
  // Ngày mất, nơi an táng, tuổi thọ đã nằm ở card "Thông tin chính" (hiện khi tích "Đã mất") nên không tính ở đây.
  return !!(
    p.courtesy_name ||
    p.nickname ||
    p.posthumous_name ||
    p.birth_place ||
    p.bio ||
    p.education ||
    p.occupation ||
    p.birth_order != null ||
    p.todo_excluded
  );
}

/** Cột ngày sinh/mất (dương + âm + giỗ) + is_living — chung cho mọi form tạo/sửa người. */
export function personDateColumns(v: {
  birth: CalendarDateValue;
  death: CalendarDateValue;
  isLiving: boolean;
}) {
  const birthCols = buildPersonDateColumns(v.birth);
  const deathCols = buildPersonDateColumns(v.death);
  const anniv = buildDeathAnniversary(v.death);
  return {
    is_living: v.isLiving,
    birth_date: birthCols.solar_date,
    birth_date_precision: birthCols.solar_precision,
    birth_lunar_year: birthCols.lunar_year,
    birth_lunar_month: birthCols.lunar_month,
    birth_lunar_day: birthCols.lunar_day,
    birth_lunar_is_leap: birthCols.lunar_is_leap,
    death_date: deathCols.solar_date,
    death_date_precision: deathCols.solar_precision,
    death_lunar_year: deathCols.lunar_year,
    death_lunar_month: deathCols.lunar_month,
    death_lunar_day: deathCols.lunar_day,
    death_lunar_is_leap: deathCols.lunar_is_leap,
    death_anniv_lunar_month: anniv.death_anniv_lunar_month,
    death_anniv_lunar_day: anniv.death_anniv_lunar_day,
    death_anniv_lunar_is_leap: anniv.death_anniv_lunar_is_leap,
  };
}

/** Các cột persons chung của thêm và sửa (form Sửa thêm todo_excluded, birth_order). */
export function personFormToColumns(v: PersonFormValues) {
  return {
    full_name: v.fullName.trim(),
    gender: v.gender,
    is_root: v.isRoot,
    role: v.role,
    ...personDateColumns(v),
    birth_place: v.birthPlace.trim() || null,
    burial_place: v.burialPlace.trim() || null,
    courtesy_name: v.courtesyName.trim() || null,
    nickname: v.nickname.trim() || null,
    posthumous_name: v.posthumousName.trim() || null,
    bio: v.bio.trim() || null,
    lifespan_years: v.lifespanYears.trim()
      ? Math.max(0, Math.min(150, Math.floor(Number(v.lifespanYears))))
      : null,
    education: v.education.trim() || null,
    occupation: v.occupation.trim() || null,
    death_circumstance: v.isLiving ? null : v.deathCircumstance || null,
  };
}

/** Kiểm tra ngày sinh/mất hợp lệ trước khi gọi API; ném lỗi có thông điệp rõ. */
export function validatePersonForm(v: {
  birth: CalendarDateValue;
  death: CalendarDateValue;
}) {
  buildPersonDateColumns(v.birth);
  buildPersonDateColumns(v.death);
}

export function PersonFormFields({
  values,
  onChange,
  mode,
  readOnly = false,
  fixedRoot = false,
  detailsOpen,
  photoSlot,
  timelineSlot,
  address,
  onAddressChange,
}: {
  values: PersonFormValues;
  onChange: (patch: Partial<PersonFormValues>) => void;
  /** create: thêm/sao chép (ẩn ô chỉ có khi sửa); edit: sửa/xem. */
  mode: "create" | "edit";
  readOnly?: boolean;
  fixedRoot?: boolean;
  /** Mở sẵn card "Chi tiết bổ sung" (đã có dữ liệu). */
  detailsOpen: boolean;
  /** Đặt trên đầu form, trước card "Thông tin chính" (ảnh đại diện — chỉ form Sửa). */
  photoSlot?: React.ReactNode;
  /** Đặt cuối card "Chi tiết bổ sung" (dòng thời gian — chỉ dòng họ lịch sử). */
  timelineSlot?: React.ReactNode;
  /** Không truyền thì ẩn card "Nơi ở hiện tại" (người ngoài dòng họ không thấy). */
  address?: PersonAddressInput;
  onAddressChange?: (next: PersonAddressInput) => void;
}) {
  const v = values;
  const edit = mode === "edit";
  return (
    <>
      {photoSlot}
      <FormGroup
        plain
        step={1}
        title={t`Thông tin chính`}
        desc={t`Chỉ cần họ tên là lưu được; các nhóm bên dưới điền sau cũng được.`}
      >
        {/* Cả nhóm nằm trong một thẻ, mỗi thông tin một hàng ngăn nhau bằng đường kẻ. */}
        <div className="merged-card">
            <FormSection>
              <TextField
                label={t`Họ và tên`}
                icon={<IconUser />}
                id="full_name"
                data-testid={
                  edit ? "edit-person-name-input" : "person-name-input"
                }
                required
                autoFocus={!edit}
                maxLength={200}
                value={v.fullName}
                onChange={(e) => onChange({ fullName: e.target.value })}
                placeholder={t`Vd: Nguyễn Văn A`}
              />
            </FormSection>

            <GenderRadioGroup
              value={v.gender}
              onChange={(gender) => onChange({ gender })}
            />

        {edit && (
          <BirthOrderPicker
            value={v.birthOrder}
            onChange={(birthOrder) => onChange({ birthOrder })}
          />
        )}

        <CalendarDateInput
          label={t`Ngày sinh`}
          idPrefix="birth"
          hideHelp={readOnly}
          value={v.birth}
          onChange={(birth) => onChange({ birth })}
          allowLunar={false}
          helperText={t`Chỉ nhớ năm cũng được — bỏ trống ngày, tháng.`}
        />

        <FormSection>
          <CheckRow
            label={t`Đã mất`}
            icon={<IconGrave />}
            checked={!v.isLiving}
            onChange={(e) =>
              // Bỏ tích "Đã mất" thì xoá ngày mất, nơi an táng, tuổi thọ đã gõ, để người còn sống không mang thông tin mất.
              onChange(
                e.target.checked
                  ? { isLiving: false }
                  : {
                      isLiving: true,
                      death: EMPTY_LUNAR_CALENDAR_DATE,
                      burialPlace: "",
                      lifespanYears: "",
                    },
              )
            }
          />
        </FormSection>

        {/* Ngày mất ngay dưới ô "Đã mất" (chỉ hiện khi đã tích) — trước đây nằm ở card "Chi tiết bổ sung". */}
        {!v.isLiving && (
          <>
            <CalendarDateInput
              label={t`Ngày mất`}
              idPrefix="death"
              hideHelp={readOnly}
              value={v.death}
              onChange={(death) =>
                onChange({
                  death,
                  ...(death.parts.year || death.parts.month || death.parts.day
                    ? { isLiving: false }
                    : {}),
                })
              }
              helperText={t`Chỉ cần nhớ ngày giỗ là đủ: chọn Âm lịch, điền tháng và ngày, bỏ trống năm cũng được.`}
              referenceYear={
                v.birth.parts.year && /^\d+$/.test(v.birth.parts.year)
                  ? Number(v.birth.parts.year) + 70
                  : undefined
              }
            />
            <FormSection>
              <TextField
                id="lifespan_years"
                label={t`Tuổi thọ`}
                icon={<IconHourglass />}
                type="number"
                inputMode="numeric"
                min={0}
                max={150}
                placeholder="VD: 82"
                value={v.lifespanYears}
                onChange={(e) => onChange({ lifespanYears: e.target.value })}
                note={t`Để trống thì hệ thống tự tính từ năm sinh – năm mất (nếu có đủ). Từ 60 tuổi hiển thị "hưởng thọ", dưới 60 là "hưởng dương".`}
              />
              <SelectRow
                id="death_circumstance"
                label={t`Hoàn cảnh mất`}
                icon={<IconFlame />}
                value={v.deathCircumstance}
                onChange={(e) =>
                  onChange({
                    deathCircumstance: e.target
                      .value as PersonFormValues["deathCircumstance"],
                  })
                }
              >
                <option value="">{t`Bình thường`}</option>
                <option value="hy_sinh">{t`Hy sinh trong chiến đấu`}</option>
                <option value="chet_tran">{t`Chết trận`}</option>
                <option value="mat_tich">{t`Mất tích`}</option>
              </SelectRow>
              <TextField
                label={t`Nơi an táng`}
                icon={<IconGrave />}
                id="burial_place"
                maxLength={200}
                value={v.burialPlace}
                onChange={(e) => onChange({ burialPlace: e.target.value })}
                placeholder={t`Vd: nghĩa trang xã, khu mộ dòng họ`}
              />
            </FormSection>
          </>
        )}

        <FormSection>
          <PersonRoleSelect
            id="person-role"
            role={v.role}
            onChange={(role) => onChange({ role })}
          />
          <CheckRow
            data-testid="person-is-root-checkbox"
            icon={<IconTree />}
            label={t`Thuỷ tổ`}
            note={t`Gốc của dòng họ (đời 1)`}
            checked={v.isRoot}
            disabled={fixedRoot}
            onChange={(e) => onChange({ isRoot: e.target.checked })}
          />
        </FormSection>
        </div>
      </FormGroup>

      <FormGroup
        plain
        key={`more-${detailsOpen}`}
        step={2}
        title={t`Chi tiết bổ sung`}
        desc={t`Tên gọi khác, nơi sinh, tiểu sử.`}
        collapsible
        defaultOpen={detailsOpen}
      >
        <FormSection>
          <TextField
            label={t`Tên tự`}
            icon={<IconPencil />}
            id="courtesy_name"
            maxLength={100}
            value={v.courtesyName}
            onChange={(e) => onChange({ courtesyName: e.target.value })}
            placeholder={t`Tên đặt khi trưởng thành, dùng nơi trang trọng`}
          />
          <TextField
            label={t`Tên húy / biệt hiệu`}
            icon={<IconSeal />}
            id="nickname"
            maxLength={100}
            value={v.nickname}
            onChange={(e) => onChange({ nickname: e.target.value })}
            placeholder={t`Tên khai sinh, kiêng gọi sau khi mất`}
          />
          <TextField
            label={t`Tên thụy`}
            icon={<IconBook />}
            id="posthumous_name"
            maxLength={100}
            value={v.posthumousName}
            onChange={(e) => onChange({ posthumousName: e.target.value })}
            placeholder={t`Tên đặt khi mất, dùng trong văn cúng`}
          />
          <TextField
            label={t`Học vị, đỗ đạt`}
            icon={<IconGraduation />}
            id="education"
            maxLength={300}
            value={v.education}
            onChange={(e) => onChange({ education: e.target.value })}
            placeholder={t`Vd: Cử nhân, Tiến sĩ, Hương cống`}
          />
          <TextField
            label={t`Nghề nghiệp, chức vụ`}
            icon={<IconBriefcase />}
            id="occupation"
            maxLength={300}
            value={v.occupation}
            onChange={(e) => onChange({ occupation: e.target.value })}
            placeholder={t`Vd: Thầy giáo, Lý trưởng, Truy phong Tòng ngũ phẩm`}
          />
          <TextField
            label={t`Nơi sinh`}
            icon={<IconMapPin />}
            id="birth_place"
            maxLength={200}
            value={v.birthPlace}
            onChange={(e) => onChange({ birthPlace: e.target.value })}
            placeholder={t`Vd: xã Mỹ Thọ, huyện Bình Lục, tỉnh Hà Nam`}
          />
        </FormSection>

        {edit && (
          <>
            <FormSection>
              <CheckRow
                label={t`Loại khỏi "Việc cần làm"`}
                icon={<IconBellOff />}
                note={
                  <Trans>
                    Bật khi thông tin thiếu là <em>cố ý</em> hoặc không thể bổ
                    sung (vd. thuỷ tổ không có cha mẹ, người mất tích không rõ
                    năm sinh/mất). App sẽ không nhắc nữa.
                  </Trans>
                }
                checked={v.todoExcluded}
                onChange={(e) => onChange({ todoExcluded: e.target.checked })}
              />
            </FormSection>
          </>
        )}

        {/* Một thẻ: nhãn có icon nằm trong thẻ, thanh công cụ, ô soạn, rồi số chữ. */}
        <div className="bio-card">
          <Label htmlFor="bio" className="bio-card-label">
            <IconBook />
            {t`Tiểu sử`}
          </Label>
          <Suspense
            fallback={<p className="px-3.5 pb-2 text-sm text-muted-foreground">…</p>}
          >
            <MarkdownEditor
              textareaId="bio"
              value={v.bio}
              onChange={(val) => onChange({ bio: val.slice(0, 5000) })}
              height={300}
              preview="edit"
              placeholder={t`Vài dòng về cuộc đời, công trạng, nghề nghiệp… (hỗ trợ Markdown: ## mục, - danh sách, > trích dẫn, **đậm**)`}
            />
          </Suspense>
          <p className="px-3.5 py-2 text-right text-[13px] text-muted-foreground">{v.bio.length}/5000</p>
        </div>

        {timelineSlot}
      </FormGroup>

      {address && onAddressChange && (
        <FormGroup
          plain
          step={3}
          title={t`Nơi ở hiện tại`}
          desc={t`Nhập thì người này hiện trên Bản đồ của dòng họ.`}
          collapsible
        >
          <PersonAddressCard bare value={address} onChange={onAddressChange} />
        </FormGroup>
      )}
    </>
  );
}

/**
 * Phần lõi của mọi form "thêm nhanh một người" (Thêm con / cha mẹ / vợ chồng, Thêm nhanh):
 * họ tên, giới tính, ngày sinh, Đã mất, ngày mất. Phần riêng của từng màn (Con chung với ai,
 * Vai trò, Thứ tự con…) do màn đó tự thêm — qua `afterGender` hoặc đặt trước/sau component này.
 */
export type PersonCoreValues = Pick<
  PersonFormValues,
  "fullName" | "gender" | "isLiving" | "birth" | "death"
>;

export const EMPTY_PERSON_CORE: PersonCoreValues = {
  fullName: "",
  gender: "M",
  isLiving: true,
  birth: EMPTY_CALENDAR_DATE,
  death: EMPTY_LUNAR_CALENDAR_DATE,
};

/** Cột persons từ phần lõi — truyền thẳng vào createPerson / addChildToFamily. */
export function personCoreToColumns(v: PersonCoreValues) {
  return {
    full_name: v.fullName.trim(),
    gender: v.gender,
    ...personDateColumns(v),
  };
}

export function PersonCoreFields({
  values,
  onChange,
  nameLabel = t`Họ và tên`,
  namePlaceholder = t`Vd: Nguyễn Văn A`,
  nameTestId,
  showGender = true,
  afterGender,
}: {
  values: PersonCoreValues;
  onChange: (patch: Partial<PersonCoreValues>) => void;
  nameLabel?: string;
  namePlaceholder?: string;
  nameTestId?: string;
  /** false khi giới tính đã do màn quyết định (vd. Thêm cha/mẹ chọn Cha hay Mẹ). */
  showGender?: boolean;
  /** Chèn giữa giới tính và ngày sinh (vd. thứ tự con). */
  afterGender?: React.ReactNode;
}) {
  const v = values;
  return (
    <>
      <FormSection>
        <TextField
          id="full_name"
          label={nameLabel}
          icon={<IconUser />}
          data-testid={nameTestId}
          required
          autoFocus
          maxLength={200}
          value={v.fullName}
          onChange={(e) => onChange({ fullName: e.target.value })}
          placeholder={namePlaceholder}
        />
      </FormSection>

      {showGender && (
        <GenderRadioGroup
          value={v.gender}
          onChange={(gender) => onChange({ gender })}
        />
      )}

      {afterGender}

      <CalendarDateInput
        label={t`Ngày sinh`}
        idPrefix="birth"
        value={v.birth}
        onChange={(birth) => onChange({ birth })}
        allowLunar={false}
        helperText={t`Chỉ nhớ năm cũng được — bỏ trống ngày, tháng.`}
      />

      <FormSection>
        <CheckRow
          label={t`Đã mất`}
          icon={<IconGrave />}
          checked={!v.isLiving}
          onChange={(e) => {
            const deceased = e.target.checked;
            // Bỏ tích "đã mất" → xoá ngày mất đã nhập để khỏi lưu nhầm.
            onChange({
              isLiving: !deceased,
              ...(deceased ? {} : { death: EMPTY_LUNAR_CALENDAR_DATE }),
            });
          }}
        />
      </FormSection>

      {!v.isLiving && (
        <CalendarDateInput
          label={t`Ngày mất (nếu đã mất)`}
          idPrefix="death"
          value={v.death}
          onChange={(death) =>
            onChange({
              death,
              ...(death.parts.year || death.parts.month || death.parts.day
                ? { isLiving: false }
                : {}),
            })
          }
          helperText={t`Ưu tiên ghi ngày âm. Chỉ cần ngày giỗ (tháng/ngày), bỏ trống năm cũng được.`}
        />
      )}
    </>
  );
}
