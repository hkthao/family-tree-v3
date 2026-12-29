import { t } from "@lingui/core/macro";
import type { ReactNode } from "react";

import { IconX } from "@/components/icons";
import { cn } from "@/lib/utils";

/**
 * Ba phần của mọi ngăn kéo (SidePanel, FilterDrawer). Muốn đổi cấu trúc thì sửa ở đây.
 *  - header đứng yên: tiêu đề, một dòng mô tả, nút ✕;
 *  - body cuộn: nhóm khung, hàng, ghi chú, link phụ;
 *  - footer dính đáy: chỉ nút của cả ngăn, phụ bên trái, chính bên phải. Ngăn chỉ xem thì không có.
 */
export const SHEET_FOOTER_CLASS = cn(
  "flex shrink-0 flex-nowrap items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden border-t bg-background px-[var(--sheet-x)] py-[var(--sheet-y)]",
  // Các nút chia đều MỘT hàng; không đủ chỗ thì cuộn ngang chứ không bóp chữ, không xuống dòng.
  "[&>*]:max-w-full [&>.ui-button-text]:min-w-fit [&>.ui-button-text]:flex-[1_1_0%] [&>.ui-button-text]:whitespace-nowrap [&>.ui-button-text]:px-2 [&>.ui-button>svg]:size-[20px]",
);

export function SheetHeader({ titleId, title, subtitleId, subtitle, action, onClose, closeClassName }: {
  titleId: string;
  title: ReactNode;
  subtitleId?: string;
  subtitle?: ReactNode;
  /** Nút phụ cạnh ✕ (chỉ ngăn thông báo dùng). */
  action?: ReactNode;
  onClose: () => void;
  closeClassName?: string;
}) {
  return (
    <header className="flex shrink-0 items-center gap-1.5 px-[var(--sheet-x)] pb-2 pt-3.5">
      <div className="min-w-0 flex-1">
        <h2 id={titleId} className="break-words font-serif text-[22px] font-bold leading-[1.3]">{title}</h2>
        {subtitle && (
          <p id={subtitleId} className="mt-[3px] text-[17px] leading-[1.4] text-muted-foreground lg:text-[15px]">{subtitle}</p>
        )}
      </div>
      {action}
      {/* Máy tính: hình tròn 32px cho gọn, vùng bấm vẫn 44px. */}
      <button
        type="button"
        onClick={onClose}
        aria-label={t`Đóng`}
        className={cn(
          "grid size-11 shrink-0 place-items-center self-start rounded-full bg-card text-muted-foreground hover:bg-soft hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring lg:relative lg:size-8 lg:before:absolute lg:before:-inset-1.5 lg:before:content-['']",
          closeClassName,
        )}
      >
        <IconX className="size-[22px] lg:size-4" />
      </button>
    </header>
  );
}
