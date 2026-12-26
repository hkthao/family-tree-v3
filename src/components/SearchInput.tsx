import * as React from "react";

import { IconSearch } from "@/components/icons";
import { FieldIcon } from "@/components/ui/field-decoration";
import { fieldPlaceholder, fieldSurface } from "@/components/ui/field-layout";
import { cn } from "@/lib/utils";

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
          "flex h-[44px] min-w-0 items-center rounded-[12px] pl-[12px] pr-[3px] hover:border-muted-foreground/60 focus-within:border-primary focus-within:ring-1 focus-within:ring-inset focus-within:ring-primary lg:h-[38px] lg:rounded-[10px] lg:pl-[10px]",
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
            "h-full min-w-0 flex-1 truncate bg-transparent text-base font-normal focus:outline-none disabled:cursor-not-allowed disabled:opacity-[.55]",
            className,
          )}
          {...rest}
        />
        {rightSlot && (
          <div className="flex shrink-0 items-center [&_button]:size-[42px] [&_button]:min-h-0 [&_button]:min-w-0 [&_button]:rounded-full [&_button]:p-0 [&_button[aria-expanded=true]]:bg-soft [&_button_svg]:size-[20px] lg:[&_button]:size-[36px] lg:[&_button_svg]:size-[18px]">
            {rightSlot}
          </div>
        )}
      </div>
    );
  },
);
