import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** Khung chung của màn trống và màn lỗi (bản vẽ OTrongDuLieu): biểu tượng, tiêu đề, mô tả, hàng nút viên. */
export function StateCard({
  icon,
  title,
  description,
  tone = "default",
  actions,
  className,
  ...rest
}: {
  icon?: ReactNode;
  title: string;
  description?: ReactNode;
  tone?: "default" | "error";
  actions?: ReactNode;
  className?: string;
  role?: "alert";
  "data-testid"?: string;
}) {
  return (
    <div className={cn("flex w-full flex-col items-center gap-2 rounded-[18px] border bg-card px-3.5 py-[22px] text-center text-muted-foreground", className)} {...rest}>
      {icon && (
        <div aria-hidden="true" className={cn("flex justify-center [&>svg]:size-[26px]", tone === "error" && "text-destructive")}>
          {icon}
        </div>
      )}
      <h3 className="clan-name text-balance text-[19px] font-bold leading-[1.3] text-foreground [overflow-wrap:anywhere]">{title}</h3>
      {description && <p className="max-w-[440px] text-[15px] leading-[1.45]">{description}</p>}
      {actions && (
        <div className="mt-1 flex w-full max-w-[360px] flex-wrap justify-center gap-2 [&>*]:min-h-11 [&>*]:min-w-[120px] [&>*]:flex-auto [&>*]:gap-[7px] [&>*]:rounded-full [&>*]:text-[15px] [&>*]:font-semibold">
          {actions}
        </div>
      )}
    </div>
  );
}
