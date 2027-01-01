import * as React from "react";
import { t } from "@lingui/core/macro";

import { IconAlertTriangle, IconCheck, IconInfo, IconX } from "@/components/icons";
import { cn } from "@/lib/utils";

/**
 * Khung thông báo nội tuyến — MỘT kiểu duy nhất cho mọi ghi chú / cảnh báo / kết quả trong
 * trang và form. Đừng tự dựng `rounded border bg-muted/…` hay `border-amber-…` ở từng nơi.
 *
 *  - `note`    ghi chú trung tính, giải thích thêm (mặc định)
 *  - `info`    thông tin cần chú ý
 *  - `success` đã làm xong / kết quả tốt
 *  - `warning` cảnh báo, hành động có hệ quả
 *  - `danger`  lỗi
 *
 * Nền chỉ nhuộm nhẹ, chữ luôn là màu chữ chính để đọc rõ trên cả nền sáng lẫn tối; màu tông
 * dồn vào viền và icon. Thông báo ngắn có thể kèm `title` và `action` (nút/liên kết bên phải).
 */
export type CalloutTone = "note" | "info" | "success" | "warning" | "danger";

const TONE: Record<
  CalloutTone,
  {
    box: string;
    icon: string;
    Icon: (p: { className?: string }) => JSX.Element;
  }
> = {
  note: {
    box: "border-border bg-muted/40",
    icon: "text-muted-foreground",
    Icon: IconInfo,
  },
  info: {
    box: "border-sky-500/40 bg-sky-500/10",
    icon: "text-sky-600 dark:text-sky-400",
    Icon: IconInfo,
  },
  success: {
    box: "border-emerald-500/40 bg-emerald-500/10",
    icon: "text-emerald-600 dark:text-emerald-400",
    Icon: IconCheck,
  },
  warning: {
    box: "border-amber-500/40 bg-amber-500/10",
    icon: "text-amber-600 dark:text-amber-400",
    Icon: IconAlertTriangle,
  },
  danger: {
    box: "border-destructive/50 bg-destructive/10",
    icon: "text-destructive",
    Icon: IconAlertTriangle,
  },
};

export function calloutBoxClass(tone: CalloutTone): string {
  return cn(
    "flex w-full flex-wrap items-start gap-3 rounded-lg border px-3.5 py-3 text-sm leading-relaxed text-foreground",
    TONE[tone].box,
  );
}

/** Khoá ghi nhớ theo nội dung (băm, không lưu chữ): nội dung đổi thì hộp hiện lại. */
function noticeKey(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return `family-tree:notice-hidden:${(h >>> 0).toString(36)}`;
}

export interface CalloutProps extends Omit<
  React.HTMLAttributes<HTMLDivElement>,
  "title"
> {
  tone?: CalloutTone;
  /** Icon riêng; `false` = không icon. Mặc định theo tông. */
  icon?: React.ReactNode | false;
  title?: React.ReactNode;
  /** Nút / liên kết bên phải (vd. Khôi phục, Bỏ). */
  action?: React.ReactNode;
  /** Nút × để tắt. Mặc định có ở hộp thông tin / ghi chú; cảnh báo và lỗi luôn hiện. */
  dismissible?: boolean;
  /** Nhớ lần tắt cho những lần mở sau. Tắt với kết quả thao tác (lần sau cần báo lại). */
  persist?: boolean;
}

export const Callout = React.forwardRef<HTMLDivElement, CalloutProps>(
  (
    { tone = "note", icon, title, action, dismissible, persist = true, className, children, ...props },
    ref,
  ) => {
    const { Icon, icon: iconCls } = TONE[tone];
    const canClose = dismissible ?? (tone === "note" || tone === "info");
    const textRef = React.useRef<HTMLDivElement>(null);
    const closedText = React.useRef<string | null>(null);
    const [hidden, setHidden] = React.useState(false);
    // Chạy sau mỗi lần vẽ: nội dung có thể đổi (số liệu, thông báo mới) thì phải hiện lại.
    React.useLayoutEffect(() => {
      if (!canClose) {
        setHidden(false);
        return;
      }
      const text = textRef.current?.textContent ?? "";
      let stored = false;
      try {
        stored = persist && !!localStorage.getItem(noticeKey(text));
      } catch {
        // Trình duyệt chặn bộ nhớ: chỉ tắt trong lượt này.
      }
      setHidden(stored || closedText.current === text);
    });
    function close() {
      const text = textRef.current?.textContent ?? "";
      closedText.current = text;
      if (persist) {
        try {
          localStorage.setItem(noticeKey(text), "1");
        } catch {
          // Bỏ qua.
        }
      }
      setHidden(true);
    }
    return (
      <div
        ref={ref}
        data-callout=""
        {...props}
        hidden={hidden}
        className={cn(calloutBoxClass(tone), className, hidden && "hidden")}
      >
        {icon !== false && (
          <span className={cn("mt-0.5 shrink-0", iconCls)} aria-hidden="true">
            {icon ?? <Icon className="h-4 w-4" />}
          </span>
        )}
        <div ref={textRef} className={cn("min-w-0 flex-1", action && "min-w-[min(12rem,100%)]")}>
          {title && <p className="mb-0.5 font-medium">{title}</p>}
          <div className="[&_p+p]:mt-1.5">{children}</div>
        </div>
        {action && <div className="ml-auto shrink-0">{action}</div>}
        {canClose && (
          <button
            type="button"
            className="print-hide -my-1.5 -mr-1.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-hover"
            aria-label={t`Tắt thông báo này`}
            title={t`Tắt thông báo này`}
            onClick={close}
          >
            <IconX aria-hidden="true" className="size-4" />
          </button>
        )}
      </div>
    );
  },
);
Callout.displayName = "Callout";
