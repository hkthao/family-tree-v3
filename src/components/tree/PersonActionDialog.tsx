import { ActionRows, type ActionRow } from "@/components/ActionRows";
import { FilterDrawer } from "@/components/FilterDrawer";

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
      {/* Hộp thoại đã có đầu và thân: danh sách việc nằm thẳng trong thân, không lồng thêm một thẻ. */}
      <div className="overflow-hidden rounded-[18px] bg-card">
        <ActionRows
          rows={actions.map((a) => ({
            ...a,
            onSelect: () => {
              onClose();
              a.onSelect();
            },
          }))}
        />
      </div>
    </FilterDrawer>
  );
}
