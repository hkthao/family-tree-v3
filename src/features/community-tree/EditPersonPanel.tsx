import { Trans } from "@lingui/react/macro";
import { TextAreaField } from "@/components/form/TextAreaField";
import { t } from "@lingui/core/macro";
import { useEffect, useState } from "react";

import { IconCheck } from "@/components/icons";
import { SidePanel } from "@/components/SidePanel";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { FormActions } from "@/components/ui/form-actions";
import { Textarea } from "@/components/ui/textarea";

import { communityErrorText, editPerson, setRole } from "./api";
import {
  PersonFormFields,
  valuesOfPerson,
  yearOrNull,
} from "./PersonFormFields";
import type { CommunityPerson, PersonFormValues, PersonPatch } from "./types";

/** Chỉ gửi những trường thật sự đổi (server ghi lịch sử từng trường). */
function diff(p: CommunityPerson, v: PersonFormValues): PersonPatch {
  const patch: PersonPatch = {};
  const place = v.place.trim() || null;
  const source = v.source.trim() || null;
  if (v.name.trim() !== p.full_name) patch.full_name = v.name.trim();
  if (v.gender !== p.gender) patch.gender = v.gender;
  if (yearOrNull(v.birth) !== p.birth_year)
    patch.birth_year = yearOrNull(v.birth);
  if (yearOrNull(v.death) !== p.death_year)
    patch.death_year = yearOrNull(v.death);
  if (place !== (p.birth_place ?? null)) patch.birth_place = place;
  if (source !== (p.source ?? null)) patch.source = source;
  if (v.living !== (p.is_living === true)) patch.is_living = v.living;
  return patch;
}

/**
 * Ngăn kéo SỬA một người: cùng bộ ô với form thêm / xem. Sửa dữ kiện do người khác thêm thì phải ghi lý do; mọi lần sửa đều vào lịch sử
 * và hoàn tác được. Quyền thật do server quyết định (community_edit_person).
 */
export function EditPersonPanel({
  person,
  needReason,
  canSetRole,
  role,
  onClose,
  onSaved,
}: {
  person: CommunityPerson | null;
  /** Người khác tạo → bắt buộc lý do. */
  needReason: boolean;
  canSetRole: boolean;
  role: PersonFormValues["role"];
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [values, setValues] = useState<PersonFormValues | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setValues(person ? valuesOfPerson({ ...person, role }) : null);
    setReason("");
  }, [person, role]);

  const patch = person && values ? diff(person, values) : {};
  const fieldsChanged = Object.keys(patch).length > 0;
  const roleChanged = canSetRole && values != null && values.role !== role;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!person || !values || (!fieldsChanged && !roleChanged) || busy) return;
    setBusy(true);
    try {
      if (roleChanged) await setRole(person.id, values.role);
      if (fieldsChanged) await editPerson(person.id, patch, reason.trim());
      toast.success(t`Đã lưu thay đổi.`);
      onSaved();
      onClose();
    } catch (err) {
      toast.error(communityErrorText((err as Error).message));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SidePanel
      open={!!person && !!values}
      onClose={onClose}
      title={t`Sửa thông tin`}
      subtitle={person?.full_name}
    >
      {person && values && (
        <form onSubmit={submit} className="flex flex-1 flex-col space-y-4">
          <PersonFormFields
            values={values}
            onChange={(p) => setValues((v) => (v ? { ...v, ...p } : v))}
            anchorName={null}
            canSetRole={canSetRole}
            statusChoices={person.is_living ? ["dead", "living"] : []}
          />
          <div className="space-y-1.5">
            <p className="text-xs text-muted-foreground">
              {needReason
                ? t`Bắt buộc khi sửa thông tin do người khác thêm.`
                : t`Giúp người khác hiểu vì sao bạn sửa.`}
            </p>
            <TextAreaField id="ct-edit-reason" label={t`Lý do sửa`}>
            <Textarea
              id="ct-edit-reason"
              maxLength={300}
              placeholder={t`Vd: Theo bia mộ ông mất năm 1971`}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
            </TextAreaField>
          </div>
          <Callout tone="note">
            <Trans>Mọi lần sửa đều được ghi lại và có thể hoàn tác.</Trans>
          </Callout>
          <FormActions>
            <Button type="button" variant="outline" onClick={onClose}>
              <Trans>Huỷ</Trans>
            </Button>
            <Button
              type="submit"
              disabled={
                busy ||
                (!fieldsChanged && !roleChanged) ||
                (fieldsChanged && needReason && reason.trim().length < 3)
              }
            >
              <IconCheck className="mr-1.5 h-4 w-4" />
              {busy ? t`Đang lưu…` : t`Lưu`}
            </Button>
          </FormActions>
        </form>
      )}
    </SidePanel>
  );
}
