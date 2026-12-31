import type { ReactNode } from "react";

import { IconCheck, IconPencil, IconTrash, IconX } from "@/components/icons";
import { FormActions } from "@/components/ui/form-actions";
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
  hideCancel = false,
  viewExtra,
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
  hideCancel?: boolean;
  /** Nút phụ lúc chỉ xem, đứng trước "Sửa". */
  viewExtra?: ReactNode;
  children?: ReactNode;
}) {
  if (readOnly) return onEdit || viewExtra ? <FormActions>{viewExtra}{onEdit && <Button type="button" onClick={onEdit}><IconPencil />{t`Sửa`}</Button>}</FormActions> : null;
  return <FormActions>
    {onDelete && <Button type="button" variant="destructive-outline" onClick={onDelete} disabled={deleteDisabled}><IconTrash />{t`Xoá`}</Button>}
    {!hideCancel && <Button type="button" variant="outline" onClick={onCancel}><IconX />{t`Huỷ`}</Button>}
    {children ?? <Button type="submit" disabled={saving || !canSave}><IconCheck />{saving ? t`Đang lưu…` : saveLabel}</Button>}
  </FormActions>;
}
