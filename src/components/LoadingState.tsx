import { t } from "@lingui/core/macro";
import { cn } from "@/lib/utils";

interface LoadingProps {
  /** Nhãn cạnh spinner. Mặc định "Đang tải…". */
  label?: string;
  /** Căn giữa toàn màn hình (min-h-dvh) — dùng cho loading cả trang. */
  fullscreen?: boolean;
  className?: string;
}

/**
 * Trạng thái tải dùng chung — thay cho các đoạn "Đang tải…" thô rải rác,
 * để nhịp chờ nhất quán khắp app. Cùng họ với [[EmptyState]] / [[ErrorState]].
 */
export function LoadingState({ label, fullscreen, className }: LoadingProps) {
  label = label ?? t`Đang tải…`;
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex items-center justify-center gap-3 text-muted-foreground",
        fullscreen ? "min-h-dvh" : "min-h-[118px]",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="h-5 w-5 shrink-0 motion-safe:animate-spin rounded-full border-2 border-muted-foreground/30 border-t-primary"
      />
      <span className="text-[17px]">{label}</span>
    </div>
  );
}

/**
 * Khối skeleton nhấp nháy — dùng làm placeholder cho nội dung đang tải
 * (dòng chữ, thẻ, ảnh). Truyền kích thước qua className.
 */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("motion-safe:animate-pulse rounded-md bg-muted/60", className)}
    />
  );
}
