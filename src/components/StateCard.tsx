import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** Khung chung của màn trống và màn lỗi (bản vẽ OTrongDuLieu): biểu tượng, tiêu đề, mô tả, hàng nút viên. */
export function StateCard({
  icon,
  title,
  description,
  tone = "default",
  actions,
  inlineError = false,
  className,
  ...rest
}: {
  icon?: ReactNode;
  title: string;
  description?: ReactNode;
  tone?: "default" | "error";
  actions?: ReactNode;
  inlineError?: boolean;
  className?: string;
  role?: "alert";
  "data-testid"?: string;
}) {
  return (
    <div className={cn("flex w-full flex-col items-center gap-2 rounded-[18px] border bg-card px-3.5 py-[22px] text-center text-muted-foreground", inlineError && "gap-3.5 rounded-[14px] border-0 px-5 py-8", className)} {...rest}>
      {icon && (
        <div aria-hidden="true" className={cn("flex justify-center [&>svg]:size-[26px]", tone === "error" && "text-destructive")}>
          {icon}
        </div>
      )}
      <h3 className={cn("clan-name text-balance text-[19px] font-bold leading-[1.3] text-foreground [overflow-wrap:anywhere]", inlineError && "text-[20px] text-primary")}>{title}</h3>
      {description && <p className={cn("max-w-[440px] text-[15px] leading-[1.45]", inlineError && "max-w-none text-[17px] lg:text-[16px]")}>{description}</p>}
      {actions && (
        <div className={cn(
          "flex w-full flex-wrap justify-center gap-2 [&>*]:flex-auto",
          inlineError
            ? "max-w-[180px]"
            : "mt-1 max-w-[360px] [&>*]:min-h-11 [&>*]:min-w-[120px] [&>*]:gap-[7px] [&>*]:rounded-full [&>*]:text-[15px] [&>*]:font-semibold",
        )}>
          {actions}
        </div>
      )}
    </div>
  );
}
