import * as React from "react";

import { IconSearch } from "@/components/icons";
import { ClearButton } from "@/components/ui/clear-button";
import { FieldIcon } from "@/components/ui/field-decoration";
import { fieldPlaceholder, fieldSurface } from "@/components/ui/field-layout";
import { cn } from "@/lib/utils";
import { t } from "@lingui/core/macro";

interface Props extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "type"
> {
  /** Visible-but-screen-reader-only label. Required for accessibility. */
  label: string;
  /** Nội dung nhét BÊN TRONG ô, sát phải (vd nút làm mới) — tiết kiệm 1 hàng. */
  rightSlot?: React.ReactNode;
}

/**
 * Search-with-icon input. Used everywhere a "tìm kiếm" field appears so
 * the affordance is identical across screens.
 *
 * The icon is decorative; `label` becomes aria-label so screen readers
 * still announce what the field is for.
 */
export const SearchInput = React.forwardRef<HTMLInputElement, Props>(
  function SearchInput({ label, className, rightSlot, id, ...rest }, ref) {
    const autoId = React.useId();
    const inputId = id ?? autoId;
    return (
      <div
        className={cn(
          fieldSurface,
          "flex h-11 min-w-0 items-center rounded-full border-0 bg-card dark:bg-card pl-[12px] pr-[3px] ring-0 focus-within:ring-2 focus-within:ring-primary/70 lg:h-11 lg:rounded-full",
        )}
      >
        {/* nhãn trang trí: chạm vào kính lúp cũng đưa con trỏ vào ô */}
        <label htmlFor={inputId} aria-hidden="true" className="flex h-full shrink-0 items-center pr-[8px]">
          <FieldIcon className="text-muted-foreground lg:[&>svg]:size-[18px]">
            <IconSearch />
          </FieldIcon>
        </label>
        <input
          ref={ref}
          id={inputId}
          type="search"
          aria-label={label}
          className={cn(
            fieldPlaceholder,
            // ✕ mặc định của trình duyệt mỗi nơi một kiểu: ẩn đi, dùng ClearButton chung.
            "[&::-webkit-search-cancel-button]:appearance-none",
            "h-full min-w-0 flex-1 truncate bg-transparent text-base font-normal focus:outline-none disabled:cursor-not-allowed disabled:opacity-[.55]",
            className,
          )}
          {...rest}
        />
        {!!rest.value && !rest.disabled && (
          <ClearButton
            aria-label={t`Xoá nội dung tìm`}
            className="static translate-y-0 shrink-0"
            onClick={() => {
              const input = document.getElementById(inputId) as HTMLInputElement;
              // Đặt giá trị qua setter gốc rồi phát "input" để onChange của nơi dùng chạy như khi gõ.
              Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, "");
              input.dispatchEvent(new Event("input", { bubbles: true }));
              input.focus();
            }}
          />
        )}
        {rightSlot && (
          <div className="flex shrink-0 items-center [&_button]:size-[42px] [&_button]:min-h-0 [&_button]:min-w-0 [&_button]:rounded-full [&_button]:p-0 [&_button[aria-expanded=true]]:bg-soft [&_button_svg]:size-[20px] [&_button:focus-visible]:bg-soft [&_button:focus-visible]:outline-none lg:[&_button]:size-[36px] lg:[&_button_svg]:size-[18px]">
            {rightSlot}
          </div>
        )}
      </div>
    );
  },
);
