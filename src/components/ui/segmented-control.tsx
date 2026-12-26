import type { ReactNode } from "react";

import { SlidingSelection } from "@/components/ui/sliding-selection";
import { cn } from "@/lib/utils";

/** Nhóm nút chọn một chế độ, dùng chung nền trượt với hàng tab. */
export function SegmentedControl({
  ariaLabel,
  children,
  className,
}: {
  ariaLabel: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn(
        "relative inline-flex max-w-full gap-0.5 overflow-x-auto rounded-full bg-muted p-[3px] [scrollbar-width:none]",
        className,
      )}
    >
      <SlidingSelection />
      {children}
    </div>
  );
}

type SegmentedButtonVariant = "text" | "icon-md" | "icon-sm";

const VARIANT_CLASS: Record<SegmentedButtonVariant, string> = {
  text: "h-[38px] flex-1 basis-0 px-1.5 sm:h-8 sm:text-[14px]",
  "icon-md": "size-[38px] shrink-0 sm:size-8",
  "icon-sm": "size-[38px] shrink-0 sm:size-8",
};

export function SegmentedButton({
  active,
  onClick,
  title,
  ariaLabel,
  variant = "text",
  className,
  disabled,
  children,
}: {
  active: boolean;
  onClick: () => void;
  title?: string;
  /** Required for icon-only buttons; ignored otherwise. */
  ariaLabel?: string;
  /**
   * "text" (default) = px-4 h-10 for labeled tabs.
   * "icon-md" = w-10 h-10 square for icon-only segmented controls.
   * "icon-sm" = w-8 h-8 compact icon variant.
   */
  variant?: SegmentedButtonVariant;
  className?: string;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      title={title}
      aria-label={ariaLabel ?? (typeof children === "string" ? children : undefined)}
      disabled={disabled}
      className={cn(
        "relative inline-flex min-w-9 items-center justify-center whitespace-nowrap rounded-full text-[15px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
        VARIANT_CLASS[variant],
        active ? "font-bold text-primary" : "hover:text-primary",
        disabled && "opacity-50 cursor-not-allowed",
        className,
      )}
    >
      {children}
    </button>
  );
}
