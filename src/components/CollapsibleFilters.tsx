import { useContext, useRef, useState, type ReactNode } from "react";

import { FilterDrawer } from "@/components/FilterDrawer";
import { FilterFormContext } from "@/components/form/FilterFormContext";
import { IconSliders } from "@/components/icons";
import { InSidePanelContext } from "@/components/panel/context";
import { TabSlotContext } from "@/components/ui/tabSlotContext";

import { t } from "@lingui/core/macro";
/**
 * Bộ lọc / tuỳ chọn của màn danh sách: chỉ còn một icon thanh trượt (kèm số lọc đang
 * áp dụng); bấm mở bảng chứa các ô chọn (xem FilterDrawer) — mọi
 * cỡ màn hình, danh sách không bị chiếm chỗ. `children` nên xếp DỌC (flex-col).
 *
 * `search` nhận nút phễu để nhét vào TRONG ô tìm kiếm (rightSlot); nếu không
 * truyền, phễu là một nút riêng.
 */
export function CollapsibleFilters({
  children,
  activeCount = 0,
  actions,
  search,
  title,
  toggleClassName,
}: {
  /** Nội dung ngăn kéo; truyền hàm để lấy `close` (đóng ngăn kéo sau khi bấm một thao tác). */
  children: ReactNode | ((close: () => void) => ReactNode);
  /** Số bộ lọc đang áp dụng — hiện trên phễu để biết có lọc hay không. */
  activeCount?: number;
  /** Nút thao tác (thêm/nhập/…) — một hàng căn phải ngay dưới ô tìm kiếm. */
  actions?: ReactNode;
  /** Ô tìm kiếm, nhận nút phễu để nhét vào rightSlot. */
  search?: (toggle: ReactNode) => ReactNode;
  /** Kept for source compatibility; filter panels do not expose reset actions. */
  onReset?: () => void;
  title?: string;
  /** Additional classes for the filter trigger, e.g. a larger touch target. */
  toggleClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLButtonElement>(null);
  const tabSlot = useContext(TabSlotContext);
  const inPanel = useContext(InSidePanelContext);
  const claimTabs = inPanel ? null : tabSlot;
  const toggle = (
    <button
      ref={anchorRef}
      type="button"
      onClick={() => setOpen(true)}
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-label={t`Bộ lọc & tuỳ chọn`}
      className={`relative inline-flex items-center justify-center rounded-md text-sm ${
        search
          ? "h-8 w-8 text-muted-foreground hover:bg-soft"
          : "h-10 gap-1.5 border bg-card px-3"
      } ${toggleClassName ?? ""}`}
    >
      <IconSliders className="h-4 w-4" />
      {!search && t`Tuỳ chọn`}
      {activeCount > 0 && (
        <span
          className={`rounded-full bg-primary px-1.5 text-xs text-primary-foreground ${
            search
              ? "absolute -right-0.5 -top-0.5 h-4 min-w-4 px-1 text-xs leading-4"
              : ""
          }`}
        >
          {activeCount}
        </span>
      )}
    </button>
  );
  return (
    <>
      {search ? (
        claimTabs ? (
          <div className="flex flex-wrap items-center gap-2">
            <div ref={claimTabs} className="w-max max-w-full shrink-0 empty:hidden" />
            <div className="min-w-[13rem] flex-1">{search(toggle)}</div>
          </div>
        ) : (
          search(toggle)
        )
      ) : (
        <div className="flex items-center gap-2">{toggle}</div>
      )}
      {/* `empty:hidden`: nút hành động có thể tự trả về null (vd. không đủ quyền) — khung rỗng vẫn
          chiếm một khoảng cách `space-y` của trang, làm hở thêm giữa ô tìm kiếm và danh sách. */}
      {actions && (
        <div className="flex flex-wrap items-center justify-end gap-1.5 empty:hidden">
          {actions}
        </div>
      )}
      <FilterDrawer
        anchorRef={anchorRef}
        open={open}
        onClose={() => setOpen(false)}
        title={title}
        presentation="popover"
      >
        <FilterFormContext.Provider value>
          {typeof children === "function"
            ? children(() => setOpen(false))
            : children}
        </FilterFormContext.Provider>
      </FilterDrawer>
    </>
  );
}
