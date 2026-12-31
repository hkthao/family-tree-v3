import { cn } from "@/lib/utils";
import { IconCheck, IconPencil, IconTrash, IconX } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { FormActions } from "@/components/ui/form-actions";

import { t } from "@lingui/core/macro";
/**
 * Thanh nút dính đáy của ngăn kéo xem / sửa. Thứ tự phá huỷ → phụ → chính:
 *  - xem (`readOnly`): chỉ `[ Sửa ]`, và chỉ khi có quyền;
 *  - sửa: `[ Xoá ] [ Huỷ ] [ Lưu ]` (Xoá chỉ khi có `onDelete`);
 *  - tạo mới: `[ Huỷ ] [ Thêm ]`.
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
  cancelLabel = t`Huỷ`,
  extra,
  className,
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
  cancelLabel?: string;
  /** Nút phụ của riêng màn, nằm bên trái khi sửa. */
  extra?: React.ReactNode;
  className?: string;
}) {
  if (readOnly) {
    return canEdit ? (
      <FormActions className={className}>
        <Button type="button" onClick={onEdit}>
          <IconPencil className="size-[20px]" />
          {t`Sửa`}
        </Button>
      </FormActions>
    ) : null;
  }
  return (
    // Có nút phụ thì điện thoại xếp hai hàng, kẻo nút bị bóp chữ hoặc trôi khỏi màn hình.
    <FormActions className={cn(extra && "max-lg:flex-wrap", className)}>
      {extra && (
        <div className="flex w-full flex-wrap gap-2 lg:!ml-0 lg:mr-auto lg:w-auto [&>.ui-button-text]:flex-1 [&>.ui-button-text]:px-2 [&>.ui-button-text]:whitespace-nowrap lg:[&>.ui-button-text]:flex-none">
          {extra}
        </div>
      )}
      {onDelete && (
        <Button
          type="button"
          variant="destructive-outline"
          onClick={onDelete}
          disabled={deleteDisabled}
        >
          <IconTrash className="size-[20px]" />
          {t`Xoá`}
        </Button>
      )}
      <Button type="button" variant="outline" onClick={onCancel}>
        <IconX className="size-[20px]" />
        {cancelLabel}
      </Button>
      <Button type="submit" disabled={saving || !canSave}>
        <IconCheck className="size-[20px]" />
        {saving ? t`Đang lưu…` : saveLabel}
      </Button>
    </FormActions>
  );
}
