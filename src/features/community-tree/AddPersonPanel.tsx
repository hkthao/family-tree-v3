import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
import { useState } from "react";

import { IconPlus, IconX } from "@/components/icons";
import { FormSection } from "@/components/form/FormSection";
import { SidePanel } from "@/components/SidePanel";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { FormActions } from "@/components/ui/form-actions";

import { addPerson, communityErrorText, setRole } from "./api";
import {
  EMPTY_PERSON_FORM,
  PersonFormFields,
  yearOrNull,
} from "./PersonFormFields";
import type { PersonFormValues } from "./types";

/**
 * Ngăn kéo "Thêm người". `anchor` là người đang chọn trên cây (null = bắt đầu một nhánh mới dưới "Các nhánh chưa nối").
 * Chỉ nhận người đã mất ở bản đầu; mọi kiểm tra thật nằm ở server (community_add_person). Thanh nút dính đáy:
 * [ Huỷ ] [ Thêm ] (docs/design-language.md › Thanh nút dính đáy).
 */
export function AddPersonPanel({
  open,
  anchor,
  canAddLiving,
  canSetRole,
  onClose,
  onAdded,
}: {
  open: boolean;
  anchor: { id: string; name: string } | null;
  /** Bậc Thành viên trở lên mới thêm được người còn sống. */
  canAddLiving: boolean;
  canSetRole: boolean;
  onClose: () => void;
  onAdded: (newId: string) => void;
}) {
  const toast = useToast();
  const [values, setValues] = useState<PersonFormValues>(EMPTY_PERSON_FORM);
  const [busy, setBusy] = useState(false);
  const patch = (p: Partial<PersonFormValues>) =>
    setValues((v) => ({ ...v, ...p }));

  const relation = anchor ? values.relation : "branch";
  const gender =
    relation === "father" ? "M" : relation === "mother" ? "F" : values.gender;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const id = await addPerson({
        name: values.name,
        gender,
        relation,
        anchor: anchor?.id ?? null,
        birthYear: yearOrNull(values.birth),
        deathYear: yearOrNull(values.death),
        birthPlace: values.place,
        source: values.source,
        living: values.living,
      });
      try {
        if (canSetRole && values.role) await setRole(id, values.role);
        toast.success(t`Đã thêm vào cây.`);
      } catch (err) {
        toast.error(
          t`Đã thêm người, chưa lưu vai trò. ${communityErrorText((err as Error).message)}`,
        );
      }
      setValues({ ...EMPTY_PERSON_FORM, relation: values.relation });
      onAdded(id);
      onClose();
    } catch (err) {
      toast.error(communityErrorText((err as Error).message));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SidePanel
      open={open}
      onClose={onClose}
      title={t`Thêm người vào cây`}
      subtitle={anchor ? `Quanh: ${anchor.name}` : t`Nhánh mới, chưa nối với ai`}
    >
      <form onSubmit={submit} className="flex flex-1 flex-col space-y-4">
        <FormSection title={t`Thông tin người`} footer={canAddLiving
          ? t`Người còn sống chỉ bạn và người điều hành thấy đầy đủ; họ có thể nhận hồ sơ của mình bằng mã bạn gửi. Không đăng thông tin hay ảnh của trẻ em.`
          : t`Người còn sống cần bậc Thành viên (đủ số đóng góp không bị ẩn và đủ ngày tham gia). Bạn vẫn thêm người đã mất được ngay.`}>
        <PersonFormFields
          values={{ ...values, relation }}
          onChange={patch}
          anchorName={anchor?.name ?? null}
          statusChoices={["dead", "living"]}
          canSetRole={canSetRole}
          livingLocked={!canAddLiving}
        />
        </FormSection>
        <FormActions>
          <Button type="button" variant="outline" onClick={onClose}>
            <IconX />
            <Trans>Huỷ</Trans>
          </Button>
          <Button type="submit" disabled={busy || !values.name.trim()}>
            <IconPlus className="mr-1.5 h-4 w-4" />
            {busy ? t`Đang thêm…` : t`Thêm`}
          </Button>
        </FormActions>
      </form>
    </SidePanel>
  );
}
