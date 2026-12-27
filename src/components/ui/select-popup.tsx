import { forwardRef, type ComponentPropsWithoutRef, type ElementType, type ReactNode } from "react";

import { t } from "@lingui/core/macro";

import { IconCheck, IconSearch } from "@/components/icons";
import { cn } from "@/lib/utils";

import "./select-popup.css";

export const SelectPopup = forwardRef<HTMLDivElement, ComponentPropsWithoutRef<"div">>(
  ({ className, ...props }, ref) => (
    <div {...props} ref={ref} className={cn("select-popup", className)} />
  ),
);
SelectPopup.displayName = "SelectPopup";

export const SelectPopupFilter = forwardRef<HTMLInputElement, ComponentPropsWithoutRef<"input">>(
  ({ className, ...props }, ref) => (
    <label className="select-popup-filter">
      <IconSearch className="size-[17px]" />
      <input type="text" autoComplete="off" {...props} ref={ref} className={className} />
    </label>
  ),
);
SelectPopupFilter.displayName = "SelectPopupFilter";

export function SelectPopupEmpty({ label = t`Không có kết quả khớp.` }: { label?: string }) {
  return (
    <div role="status" className="mx-2 mb-2 flex min-h-9 items-center justify-center gap-2 rounded-[9px] bg-card px-2 py-1 text-center text-sm text-muted-foreground">
      <IconSearch aria-hidden="true" className="size-4 shrink-0" />
      {label}
    </div>
  );
}

interface OptionContent {
  label: ReactNode;
  description?: ReactNode;
  leading?: ReactNode;
  children?: ReactNode;
  active?: boolean;
  checked?: boolean;
  "aria-selected"?: boolean | "true" | "false";
}

export function SelectPopupOption<T extends ElementType>({
  as,
  label,
  description,
  leading,
  children,
  active,
  checked,
  "aria-selected": selected,
  className,
  ...props
}: OptionContent & { as: T; className?: string } &
  Omit<ComponentPropsWithoutRef<T>, keyof OptionContent | "className">) {
  const Row: ElementType = as;
  return (
    <Row
      role="option"
      title={typeof label === "string" ? label : undefined}
      {...props}
      aria-selected={selected}
      data-active={active || undefined}
      data-leading={leading != null || undefined}
      data-description={description != null || undefined}
      className={cn("select-popup-option", className)}
    >
      <span className="select-popup-check" aria-hidden="true">
        {(checked ?? (selected === true || selected === "true")) && (
          <IconCheck className="size-[17px] [stroke-width:2.5]" />
        )}
      </span>
      {leading != null && <span aria-hidden="true">{leading}</span>}
      <span className="min-w-0">
        <span className="block truncate">{label}</span>
        {description != null && <span className="select-popup-description">{description}</span>}
        {children}
      </span>
    </Row>
  );
}
