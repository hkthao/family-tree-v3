import { PersonRoleSelect } from "@/components/PersonRoleSelect";
import type { PersonRole } from "@/lib/personRoles";
import { IconCalendar, IconMapPin, IconUser } from "@/components/icons";
import { FormGroup } from "@/components/FormGroup";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { OptionSelect } from "@/components/ui/select";
import { ReadOnlyFieldset } from "@/components/ui/readonly-fieldset";

import type { CommunityRelation, PersonFormValues } from "./types";

const RELATION_LABEL: Record<CommunityRelation, string> = {
  branch: "Bắt đầu một nhánh mới",
  child: "Con của",
  father: "Cha của",
  mother: "Mẹ của",
  spouse: "Vợ / chồng của",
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
        title="Thông tin chính"
        desc="Họ tên, quan hệ và năm sinh – mất."
      >
        <div className="space-y-4">
          {anchorName && (
            <OptionSelect<CommunityRelation>
              id="ct-rel"
              label="Người mới là"
              ariaLabel="Quan hệ với người đang chọn"
              icon={<IconUser className="h-4 w-4" />}
              value={values.relation}
              onChange={(relation) => onChange({ relation })}
              options={(["child", "father", "mother", "spouse"] as const).map(
                (r) => ({
                  value: r,
                  label: `${RELATION_LABEL[r]} ${anchorName}`,
                }),
              )}
            />
          )}

          {!readOnly && (
            <label className="flex cursor-pointer items-start gap-3">
              <input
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
                className="mt-1 h-5 w-5 shrink-0 accent-primary"
              />
              <span>
                <span className="font-medium">Chưa rõ</span>
                <span className="block text-sm text-muted-foreground">
                  Chưa biết gì về người này: lưu thành người “Chưa rõ”, các
                  thông tin khác để trống. Có thể bổ sung sau.
                </span>
              </span>
            </label>
          )}

          {!unknown && (
            <div className="space-y-1.5">
              <Label htmlFor="ct-name">Họ và tên</Label>
              <Input
                id="ct-name"
                icon={<IconUser className="h-4 w-4" />}
                required
                maxLength={120}
                placeholder={readOnly ? undefined : "Vd: Nguyễn Văn An"}
                value={values.name}
                onChange={(e) => onChange({ name: e.target.value })}
                autoFocus={!readOnly}
              />
            </div>
          )}

          <OptionSelect<"M" | "F">
            id="ct-gender"
            label="Giới tính"
            ariaLabel="Giới tính"
            icon={<IconUser className="h-4 w-4" />}
            value={genderFixed ?? values.gender}
            onChange={(gender) => onChange({ gender })}
            options={[
              { value: "M", label: "Nam", disabled: genderFixed === "F" },
              { value: "F", label: "Nữ", disabled: genderFixed === "M" },
            ]}
          />

          {!unknown &&
            (statusChoices.length > 1 || (readOnly && values.living)) && (
              <OptionSelect<"dead" | "living">
                id="ct-status"
                label="Tình trạng"
                ariaLabel="Còn sống hay đã mất"
                icon={<IconUser className="h-4 w-4" />}
                value={values.living ? "living" : "dead"}
                onChange={(v) =>
                  onChange({
                    living: v === "living",
                    death: v === "living" ? "" : values.death,
                  })
                }
                options={[
                  { value: "dead", label: "Đã mất" },
                  {
                    value: "living",
                    label: livingLocked
                      ? "Còn sống (cần bậc Thành viên)"
                      : "Còn sống",
                    disabled: livingLocked,
                  },
                ]}
              />
            )}

          {canSetRole && !readOnly && !unknown && (
            <PersonRoleSelect
              id="ct-role"
              role={values.role}
              onChange={(role) => onChange({ role })}
            />
          )}

          {!unknown && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="ct-birth">Năm sinh</Label>
                <Input
                  id="ct-birth"
                  icon={<IconCalendar className="h-4 w-4" />}
                  inputMode="numeric"
                  placeholder={readOnly ? undefined : "Vd: 1930"}
                  value={values.birth}
                  onChange={(e) => onChange({ birth: e.target.value })}
                />
              </div>
              {!values.living && (
                <div className="space-y-1.5">
                  <Label htmlFor="ct-death">Năm mất</Label>
                  <Input
                    id="ct-death"
                    icon={<IconCalendar className="h-4 w-4" />}
                    inputMode="numeric"
                    placeholder={readOnly ? undefined : "Vd: 2001"}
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
          title="Nơi sinh và nguồn"
          desc="Có nguồn thì thông tin đáng tin hơn; không có sẽ hiện “chưa kiểm chứng”."
          collapsible
          defaultOpen={hasExtra}
        >
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="ct-place">Quê quán / nơi sinh</Label>
              <Input
                id="ct-place"
                icon={<IconMapPin className="h-4 w-4" />}
                maxLength={160}
                placeholder={
                  readOnly ? undefined : "Vd: Làng Đông Ngạc, Hà Nội"
                }
                value={values.place}
                onChange={(e) => onChange({ place: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ct-source">Nguồn thông tin</Label>
              <p className="text-xs text-muted-foreground">
                Gia phả giấy, bia mộ, lời kể của ai…
              </p>
              <Input
                id="ct-source"
                maxLength={500}
                placeholder={
                  readOnly ? undefined : "Vd: Gia phả họ Nguyễn bản 1962"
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
