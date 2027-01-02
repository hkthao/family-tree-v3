import type { ButtonHTMLAttributes } from "react";
import { t } from "@lingui/core/macro";
import type { ReactNode } from "react";

import { IconX } from "@/components/icons";
import { cn } from "@/lib/utils";

/**
 * Ba phần của mọi ngăn kéo (SidePanel, FilterDrawer). Muốn đổi cấu trúc thì sửa ở đây.
 *  - header đứng yên: tiêu đề, một dòng mô tả, nút ✕;
 *  - body cuộn: nhóm khung, hàng, ghi chú, link phụ;
 *  - footer dính đáy: chỉ nút của cả ngăn, canh phải, nút chính ngoài cùng. Ngăn chỉ xem thì không có.
 */
export const SHEET_FOOTER_CLASS = cn(
  "sheet-footer flex shrink-0 flex-wrap items-center justify-end gap-2 border-t bg-background px-[var(--sheet-x)] py-[var(--sheet-y)]",
  // Nút rộng vừa chữ, dồn về phải ở mọi cỡ màn hình (chật quá thì xuống hàng, không giấu nút).
  "[&>*]:max-w-full [&>.ui-button-text]:min-h-[44px] [&>.ui-button-text]:min-w-[96px] [&>.ui-button-text]:flex-none [&>.ui-button-text]:whitespace-nowrap [&>.ui-button-text]:px-3 [&>.ui-button>svg]:size-[20px]",
  "[&>:first-child]:ml-auto lg:[&>.ui-button-text]:min-w-[120px] lg:[&>.ui-button-text]:px-4",
  // Nút bị đẩy lên đầu bằng `order-first` thì lề đẩy phải nằm ở nó, không thì nó đứng lẻ bên trái.
  "[&:has(>.order-first)>:first-child]:ml-0 [&>.order-first]:!ml-auto",
  // Ba nút: cả cụm vẫn dồn phải, theo thứ tự Huỷ (phụ) · Xoá · Lưu.
  "lg:[&>.ui-button-delete:first-child+:not(:last-child)]:order-first lg:[&>.ui-button-delete:first-child+:not(:last-child)]:!ml-auto",
  "lg:[&:has(>:nth-child(3))>.ui-button-delete:first-child]:!ml-0",
);

/** Nút ✕ tròn dùng chung (ngăn kéo, thẻ gợi ý). Hình tròn 28px cho gọn, vùng bấm vẫn 44px. */
export function CloseButton({ label = t`Đóng`, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & {
  label?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      className={cn(
        "relative grid size-7 shrink-0 place-items-center rounded-full bg-card text-muted-foreground hover:bg-hover hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring before:absolute before:-inset-2 before:content-['']",
        className,
      )}
      {...props}
    >
      <IconX className="size-4" />
    </button>
  );
}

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
    <header className="sheet-header flex shrink-0 items-center gap-1.5 border-b px-[var(--sheet-x)] pb-[7px] pt-3.5">
      <div className="min-w-0 flex-1">
        <h2 id={titleId} className="break-words font-serif text-[22px] font-bold leading-[1.3]">{title}</h2>
        {subtitle && (
          <p id={subtitleId} className="mt-[3px] text-[17px] leading-[1.4] text-muted-foreground lg:text-[15px]">{subtitle}</p>
        )}
      </div>
      {action}
      <CloseButton onClick={onClose} className={cn("self-start", closeClassName)} />
    </header>
  );
}
