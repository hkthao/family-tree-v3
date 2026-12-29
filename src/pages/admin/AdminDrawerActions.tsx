import type { ReactNode } from "react";

import { IconCheck, IconPencil, IconTrash, IconX } from "@/components/icons";
import { DrawerFormActions } from "@/components/form/DrawerFormActions";
import { Button } from "@/components/ui/button";
import { t } from "@lingui/core/macro";

/** Chân ngăn kéo quản trị, dùng chung cho các form xem/sửa và tạo mới. */
export function AdminDrawerActions({
  readOnly = false,
  onEdit,
  onCancel,
  onDelete,
  saving = false,
  canSave = true,
  saveLabel = t`Lưu`,
  deleteDisabled = false,
  children,
}: {
  readOnly?: boolean;
  onEdit?: () => void;
  onCancel?: () => void;
  onDelete?: () => void;
  saving?: boolean;
  canSave?: boolean;
  saveLabel?: string;
  deleteDisabled?: boolean;
  children?: ReactNode;
}) {
  if (readOnly) return onEdit ? <DrawerFormActions><Button type="button" onClick={onEdit}><IconPencil />{t`Sửa`}</Button></DrawerFormActions> : null;
  return <DrawerFormActions>
    {onDelete && <Button type="button" variant="destructive-outline" onClick={onDelete} disabled={deleteDisabled}><IconTrash />{t`Xoá`}</Button>}
    <Button type="button" variant="outline" onClick={onCancel}><IconX />{t`Huỷ`}</Button>
    {children ?? <Button type="submit" disabled={saving || !canSave}><IconCheck />{saving ? t`Đang lưu…` : saveLabel}</Button>}
  </DrawerFormActions>;
}
