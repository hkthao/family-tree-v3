import * as React from "react";

import { InSidePanelContext } from "@/components/panel/context";
import { ActionArea } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Chiều rộng tự nhiên quyết định khi nào phải xuống hàng, kể cả với nhãn dịch dài.
const ACTIONS_CLASS =
  "flex flex-wrap items-center justify-end gap-[8px] [&>*]:max-w-full " +
  "[&>.ui-button]:text-[16px] lg:[&>.ui-button]:text-[15px] [&>.ui-button-text]:min-h-[44px] lg:[&>.ui-button-text]:min-h-[44px] lg:[&>.ui-button-sm]:min-h-[44px] [&>.ui-button>svg]:size-[20px] " +
  "[&>.ui-button-icon]:size-[44px] lg:[&>.ui-button-icon]:size-[44px] " +
  // Điện thoại: các nút chữ rộng bằng nhau, nhưng không hẹp hơn chữ (thiếu chỗ thì xuống hàng).
  "[&>.ui-button-text]:min-w-fit [&>.ui-button-text]:flex-[1_1_0%] [&>.ui-button-text]:px-[8px] " +
  "lg:[&>.ui-button-text]:flex-none lg:[&>.ui-button-text]:px-[16px]";

/** Hàng nút cuối form, theo thứ tự phá huỷ → phụ → chính. */
export function FormActions({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const inPanel = React.useContext(InSidePanelContext);
  if (inPanel)
    return <PanelActionBar className={className}>{children}</PanelActionBar>;
  return (
    <ActionArea>
      <div
        className={cn(
          ACTIONS_CLASS,
          "pt-2 lg:[&>.ui-button-text]:min-w-[min(120px,100%)]",
          className,
        )}
      >
        {children}
      </div>
    </ActionArea>
  );
}

/** Chân ngăn kéo dính đáy, với đệm ngang khớp lề nội dung. */
export const PANEL_ACTIONS_CLASS = cn(
  ACTIONS_CLASS,
  "panel-action-bar sticky bottom-0 z-10 !mt-auto -mx-4 bg-background px-4 pb-4 pt-2.5 sm:-mx-5 sm:px-5",
  "sm:[&>.ui-button-text]:min-w-[min(120px,100%)] sm:[&>.ui-button-text]:flex-none sm:[&>.ui-button-text]:px-4",
);

export function DrawerViewActions({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <PanelActionBar className={className}>{children}</PanelActionBar>;
}

/**
 * Thanh nút dính đáy của ngăn kéo + một khoảng đệm 1rem phía trên để nội dung
 * không dính sát thanh nút. Khoảng đệm là phần tử riêng (không phải margin) vì
 * `space-y-*` của form sẽ ghi đè margin.
 */
export function PanelActionBar({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <>
      <div aria-hidden="true" className="!mt-0 h-4 shrink-0" />
      <ActionArea>
        <div className={cn(PANEL_ACTIONS_CLASS, className)}>{children}</div>
      </ActionArea>
    </>
  );
}
