import { FormSection } from "@/components/form/FormSection";
import { CheckControl } from "@/components/ui/check-control";
import { i18n } from "@/lib/i18n";
import { Trans } from "@lingui/react/macro";
import { msg, t } from "@lingui/core/macro";
import { PersonRoleSelect } from "@/components/PersonRoleSelect";
import type { PersonRole } from "@/lib/personRoles";
import { IconCalendar, IconMapPin, IconUser } from "@/components/icons";
import { FormGroup } from "@/components/FormGroup";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { OptionSelect } from "@/components/ui/select";
import { ReadOnlyFieldset } from "@/components/ui/readonly-fieldset";

import type { CommunityRelation, PersonFormValues } from "./types";

const RELATION_LABEL = {
  branch: msg`Bắt đầu một nhánh mới`,
  child: msg({ message: "Con của {name}" }),
  father: msg({ message: "Cha của {name}" }),
  mother: msg({ message: "Mẹ của {name}" }),
  spouse: msg({ message: "Vợ / chồng của {name}" }),
};

/** Tên điền sẵn khi người dùng tích "Chưa rõ tên" (không phải bỏ trống, vì server cần một cái tên). */
export const UNKNOWN_NAME = "Chưa rõ";

export const EMPTY_PERSON_FORM: PersonFormValues = {
  role: null,
  relation: "child",
  name: "",
  gender: "M",
  birth: "",
  death: "",
  place: "",
  source: "",
  living: false,
};

/** Số nguyên 1–2100 hoặc null. */
export function yearOrNull(v: string): number | null {
  const n = Number(v.trim());
  return v.trim() && Number.isInteger(n) && n >= 1 && n <= 2100 ? n : null;
}

/**
 * Bộ ô của một người trong cây cộng đồng — MỘT bộ ô cho cả thêm, xem (chỉ đọc) và sửa (về sau), theo
 * docs/design-language.md › "Form thêm / sửa một thực thể". Dữ liệu là một object `values` + `onChange(patch)`.
 * Nhóm 1 "Thông tin chính" luôn mở; nhóm 2 "Nơi sinh và nguồn" tuỳ chọn, thu gọn sẵn (tự mở nếu đã có dữ liệu).
 */
/** Điền form từ một người (dùng chung cho xem / sửa / xử lý báo cáo). */
export function valuesOfPerson(p: {
  full_name: string;
  gender: "M" | "F";
  birth_year: number | null;
  death_year: number | null;
  birth_place: string | null;
  source: string | null;
  is_living?: boolean;
  role?: PersonRole | null;
}): PersonFormValues {
  return {
    role: p.role ?? null,
    relation: "child",
    name: p.full_name,
    gender: p.gender,
    birth: p.birth_year != null ? String(p.birth_year) : "",
    death: p.death_year != null ? String(p.death_year) : "",
    place: p.birth_place ?? "",
    source: p.source ?? "",
    living: p.is_living === true,
  };
}

export function PersonFormFields({
  values,
  onChange,
  anchorName,
  readOnly = false,
  statusChoices = [],
  livingLocked = false,
  canSetRole = false,
}: {
  values: PersonFormValues;
  onChange: (patch: Partial<PersonFormValues>) => void;
  /** Tên người đang chọn trên cây; null = đang bắt đầu một nhánh mới (không có ô "quan hệ"). */
  anchorName: string | null;
  readOnly?: boolean;
  /** Cho chọn "Còn sống" / "Đã mất"; rỗng = ẩn ô. Thêm: ["dead","living"] (bậc Thành viên+), sửa người còn sống: ["dead","living"]. */
  statusChoices?: ("dead" | "living")[];
  /** Hiện lựa chọn "Còn sống" nhưng khoá (tài khoản chưa đủ bậc Thành viên). */
  livingLocked?: boolean;
  canSetRole?: boolean;
}) {
  const genderFixed =
    values.relation === "father"
      ? "M"
      : values.relation === "mother"
        ? "F"
        : null;
  const hasExtra = !!(values.place || values.source);
  // "Chưa rõ": chưa biết gì về người này → lưu thành người "Chưa rõ", mọi thông tin khác để trống.
  const unknown = !readOnly && values.name === UNKNOWN_NAME;

  return (
    <ReadOnlyFieldset readOnly={readOnly} className="space-y-4">
      <FormGroup
        step={1}
        title={t`Thông tin chính`}
        desc={t`Họ tên, quan hệ và năm sinh – mất.`}
      >
        <div className="space-y-4">
          {anchorName && (
            <OptionSelect<CommunityRelation>
              id="ct-rel"
              label={t`Người mới là`}
              ariaLabel={t`Quan hệ với người đang chọn`}
              icon={<IconUser className="h-4 w-4" />}
              value={values.relation}
              onChange={(relation) => onChange({ relation })}
              options={(["child", "father", "mother", "spouse"] as const).map(
                (r) => {
                  const { id, message } = RELATION_LABEL[r];
                  return { value: r, label: i18n._(id, { name: anchorName }, { message }) };
                },
              )}
            />
          )}

          {!readOnly && (
            <label className="flex cursor-pointer items-start gap-3">
              <CheckControl
                type="checkbox"
                checked={unknown}
                onChange={(e) =>
                  onChange(
                    e.target.checked
                      ? {
                          name: UNKNOWN_NAME,
                          birth: "",
                          death: "",
                          place: "",
                          source: "",
                          living: false,
                          role: null,
                        }
                      : { name: "" },
                  )
                }
                className="mt-0.5"
              />
              <span>
                <span className="font-medium"><Trans>Chưa rõ</Trans></span>
                <span className="block text-sm text-muted-foreground">
                  <Trans>Chưa biết gì về người này: lưu thành người “Chưa rõ”, các
                  thông tin khác để trống. Có thể bổ sung sau.</Trans>
                </span>
              </span>
            </label>
          )}

          {!unknown && (
            <div className="space-y-1.5">
              <Label htmlFor="ct-name"><Trans>Họ và tên</Trans></Label>
              <Input
                id="ct-name"
                icon={<IconUser className="h-4 w-4" />}
                required
                maxLength={120}
                placeholder={readOnly ? undefined : t`Vd: Nguyễn Văn An`}
                value={values.name}
                onChange={(e) => onChange({ name: e.target.value })}
                autoFocus={!readOnly}
              />
            </div>
          )}

          <OptionSelect<"M" | "F">
            id="ct-gender"
            label={t`Giới tính`}
            ariaLabel={t`Giới tính`}
            icon={<IconUser className="h-4 w-4" />}
            value={genderFixed ?? values.gender}
            onChange={(gender) => onChange({ gender })}
            options={[
              { value: "M", label: t`Nam`, disabled: genderFixed === "F" },
              { value: "F", label: t`Nữ`, disabled: genderFixed === "M" },
            ]}
          />

          {!unknown &&
            (statusChoices.length > 1 || (readOnly && values.living)) && (
              <OptionSelect<"dead" | "living">
                id="ct-status"
                label={t`Tình trạng`}
                ariaLabel={t`Còn sống hay đã mất`}
                icon={<IconUser className="h-4 w-4" />}
                value={values.living ? "living" : "dead"}
                onChange={(v) =>
                  onChange({
                    living: v === "living",
                    death: v === "living" ? "" : values.death,
                  })
                }
                options={[
                  { value: "dead", label: t`Đã mất` },
                  {
                    value: "living",
                    label: livingLocked
                      ? t`Còn sống (cần bậc Thành viên)`
                      : t`Còn sống`,
                    disabled: livingLocked,
                  },
                ]}
              />
            )}

          {canSetRole && !readOnly && !unknown && (
            <FormSection>
              <PersonRoleSelect
                id="ct-role"
                role={values.role}
                onChange={(role) => onChange({ role })}
              />
            </FormSection>
          )}

          {!unknown && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="ct-birth"><Trans>Năm sinh</Trans></Label>
                <Input
                  id="ct-birth"
                  icon={<IconCalendar className="h-4 w-4" />}
                  inputMode="numeric"
                  placeholder={readOnly ? undefined : t`Vd: 1930`}
                  value={values.birth}
                  onChange={(e) => onChange({ birth: e.target.value })}
                />
              </div>
              {!values.living && (
                <div className="space-y-1.5">
                  <Label htmlFor="ct-death"><Trans>Năm mất</Trans></Label>
                  <Input
                    id="ct-death"
                    icon={<IconCalendar className="h-4 w-4" />}
                    inputMode="numeric"
                    placeholder={readOnly ? undefined : t`Vd: 2001`}
                    value={values.death}
                    onChange={(e) => onChange({ death: e.target.value })}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </FormGroup>

      {!unknown && (
        <FormGroup
          step={2}
          title={t`Nơi sinh và nguồn`}
          desc={t`Có nguồn thì thông tin đáng tin hơn; không có sẽ hiện “chưa kiểm chứng”.`}
          collapsible
          defaultOpen={hasExtra}
        >
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="ct-place"><Trans>Quê quán / nơi sinh</Trans></Label>
              <Input
                id="ct-place"
                icon={<IconMapPin className="h-4 w-4" />}
                maxLength={160}
                placeholder={
                  readOnly ? undefined : t`Vd: Làng Đông Ngạc, Hà Nội`
                }
                value={values.place}
                onChange={(e) => onChange({ place: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ct-source"><Trans>Nguồn thông tin</Trans></Label>
              <p className="text-xs text-muted-foreground">
                <Trans>Gia phả giấy, bia mộ, lời kể của ai…</Trans>
              </p>
              <Input
                id="ct-source"
                maxLength={500}
                placeholder={
                  readOnly ? undefined : t`Vd: Gia phả họ Nguyễn bản 1962`
                }
                value={values.source}
                onChange={(e) => onChange({ source: e.target.value })}
              />
            </div>
          </div>
        </FormGroup>
      )}
    </ReadOnlyFieldset>
  );
}
