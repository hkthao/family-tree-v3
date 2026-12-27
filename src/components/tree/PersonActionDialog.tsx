import { ActionRows, type ActionRow } from "@/components/ActionRows";
import { CollapsibleCard } from "@/components/CollapsibleCard";
import { FilterDrawer } from "@/components/FilterDrawer";

import { t } from "@lingui/core/macro";

export type PersonAction = ActionRow & { desc: string };

/**
 * Hộp chọn việc (máy tính: giữa màn hình; điện thoại: ngăn kéo) cho một người khi bấm vào thẻ trên cây (cây trong app lẫn các trang chia sẻ). Thay cho dãy nút
 * tròn nhỏ trên thẻ (khó bấm, khó hiểu trên điện thoại): mỗi lựa chọn là một hàng lớn có biểu tượng + tên + mô tả.
 */
export function PersonActionDialog({
  open,
  name,
  subtitle,
  actions,
  onClose,
}: {
  open: boolean;
  name: string;
  subtitle?: string | null;
  actions: PersonAction[];
  onClose: () => void;
}) {
  return (
    <FilterDrawer
      open={open}
      onClose={onClose}
      title={name}
      subtitle={subtitle}
      presentation="dialog"
      noFooter
      className="z-[80]"
    >
      <CollapsibleCard
        title={t`Thao tác`}
        description=""
        contentClassName="p-0 sm:p-0"
      >
        <ActionRows
          rows={actions.map((a) => ({
            ...a,
            onSelect: () => {
              onClose();
              a.onSelect();
            },
          }))}
        />
      </CollapsibleCard>
      <div className="pb-2.5" />
    </FilterDrawer>
  );
}
