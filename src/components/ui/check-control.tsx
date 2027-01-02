import * as React from "react";

import { cn } from "@/lib/utils";

type CheckControlProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> & {
  type: "checkbox" | "radio";
};

export const CheckControl = React.forwardRef<HTMLInputElement, CheckControlProps>(
  ({ className, type, ...props }, ref) => (
    <input
      ref={ref}
      type={type}
      className={cn("check-control", className)}
      {...props}
    />
  ),
);
CheckControl.displayName = "CheckControl";

export function CheckMark({ checked, className }: { checked: boolean; className?: string }) {
  return <span aria-hidden="true" data-checked={checked} className={cn("check-mark", className)} />;
}

export function CheckRow({
  children,
  className,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn("check-row flex min-h-[52px] cursor-pointer items-start gap-[12px] px-[14px] py-[13px] text-base leading-[26px]", className)}
      {...props}
    >
      {children}
    </label>
  );
}
