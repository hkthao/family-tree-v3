import { Slot } from "@radix-ui/react-slot";
import type { ComponentPropsWithoutRef } from "react";

import { cn } from "@/lib/utils";

export function PopupFrame({
  asChild,
  className,
  ...props
}: ComponentPropsWithoutRef<"div"> & { asChild?: boolean }) {
  const Frame = asChild ? Slot : "div";
  return <Frame className={cn("rounded-[28px] bg-background text-foreground", className)} {...props} />;
}

export function PopupActions({
  stacked,
  className,
  ...props
}: ComponentPropsWithoutRef<"div"> & { stacked?: boolean }) {
  return (
    <div
      className={cn(
        "flex gap-2 lg:justify-end [&>.ui-button]:whitespace-nowrap lg:[&>.ui-button]:min-h-11",
        stacked
          ? "flex-col-reverse lg:flex-row"
          : "[&>.ui-button]:flex-1 lg:[&>.ui-button]:flex-none",
        "lg:[&>.ui-button]:min-w-[130px]",
        className,
      )}
      {...props}
    />
  );
}
