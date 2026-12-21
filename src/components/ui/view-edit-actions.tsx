import { IconCheck, IconPencil, IconTrash } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { FormActions } from "@/components/ui/form-actions";

import { t } from "@lingui/core/macro";
/**
 * Thanh nút dính đáy của ngăn kéo xem / sửa. Thứ tự phá huỷ → phụ → chính:
 *  - xem (`readOnly`): chỉ `[ Sửa ]`, và chỉ khi có quyền;
 *  - sửa: `[ Xoá ] [ Hủy ] [ Lưu ]` (Xoá chỉ khi có `onDelete`);
 *  - tạo mới: `[ Hủy ] [ Thêm ]`.
 */
export function ViewEditActions({
  readOnly,
  canEdit = true,
  onEdit,
  onCancel,
  onDelete,
  deleteDisabled,
  saving,
  canSave = true,
  saveLabel = t`Lưu`,
  extra,
}: {
  readOnly: boolean;
  canEdit?: boolean;
  onEdit: () => void;
  onCancel: () => void;
  onDelete?: () => void;
  deleteDisabled?: boolean;
  saving: boolean;
  canSave?: boolean;
  saveLabel?: string;
  /** Nút phụ của riêng màn, nằm bên trái khi sửa. */
  extra?: React.ReactNode;
}) {
  if (readOnly) {
    return canEdit ? (
      <FormActions>
        <Button type="button" onClick={onEdit}>
          <IconPencil className="mr-1.5 h-4 w-4" />
          {t`Sửa`}
        </Button>
      </FormActions>
    ) : null;
  }
  return (
    <FormActions>
      {extra && <div className="mr-auto flex flex-wrap gap-2">{extra}</div>}
      {onDelete && (
        <Button
          type="button"
          variant="destructive-outline"
          onClick={onDelete}
          disabled={deleteDisabled}
        >
          <IconTrash className="mr-1.5 h-4 w-4" />
          {t`Xoá`}
        </Button>
      )}
      <Button type="button" variant="outline" onClick={onCancel}>
        {t`Hủy`}
      </Button>
      <Button type="submit" disabled={saving || !canSave}>
        <IconCheck className="mr-1.5 h-4 w-4" />
        {saving ? t`Đang lưu…` : saveLabel}
      </Button>
    </FormActions>
  );
}
