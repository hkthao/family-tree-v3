import type { ReactNode } from "react";

import { t } from "@lingui/core/macro";

import {
  IconDownload,
  IconMaximize,
  IconMinimize,
  IconOverview,
} from "@/components/icons";
import { FullscreenHint } from "@/components/tree/FullscreenHint";
import { MiniMapToggle } from "@/components/tree/MiniMapToggle";
import { cn } from "@/lib/utils";

/** Nút tải ảnh trên cây 2D đang ẩn; đổi thành true để hiện lại. */
export const SHOW_2D_IMAGE_EXPORT: boolean = false;

export const TREE_CONTROL_CLASS =
  "inline-flex h-9 w-9 items-center justify-center rounded-md bg-card/90 border shadow-sm text-foreground hover:bg-card hover:border-primary backdrop-blur-sm disabled:opacity-40";

/**
 * Cụm nút ở góc dưới phải của mọi kiểu xem cây (2D, 3D, Quạt, Bậc thang), cùng thứ tự như cây 2D trong app:
 * xuất ảnh · nút riêng · bản đồ · toàn cảnh · toàn màn hình · phóng to · thu nhỏ. Nút nào không truyền thì ẩn.
 */
export function TreeControls({
  onExport,
  exporting,
  onOverview,
  miniMap,
  fullscreen,
  onToggleFullscreen,
  onZoomIn,
  onZoomOut,
  zoomInDisabled,
  zoomOutDisabled,
  extra,
  className,
}: {
  onExport?: () => void;
  exporting?: boolean;
  /** Thu cả cây vào giữa khung. */
  onOverview?: () => void;
  /** Cây có bản đồ thu nhỏ thì thêm nút bật / tắt. */
  miniMap?: boolean;
  fullscreen: boolean;
  onToggleFullscreen: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  zoomInDisabled?: boolean;
  zoomOutDisabled?: boolean;
  extra?: ReactNode;
  className?: string;
}) {
  const fsLabel = fullscreen ? t`Thoát toàn màn hình` : t`Xem toàn màn hình`;
  return (
    <div
      data-no-export
      className={cn(
        "print-hide absolute bottom-2 right-2 z-10 flex flex-col gap-1",
        className,
      )}
    >
      {fullscreen && <FullscreenHint onExit={onToggleFullscreen} />}
      {onExport && (
        <button
          type="button"
          className={TREE_CONTROL_CLASS}
          onClick={onExport}
          disabled={exporting}
          aria-label={t`Xuất ảnh cây đang hiển thị (PNG)`}
          title={exporting ? t`Đang xuất…` : t`Xuất ảnh cây (PNG)`}
        >
          <IconDownload className="h-4 w-4" />
        </button>
      )}
      {extra}
      {miniMap && <MiniMapToggle className={TREE_CONTROL_CLASS} />}
      {onOverview && (
        <button
          type="button"
          className={TREE_CONTROL_CLASS}
          onClick={onOverview}
          aria-label={t`Toàn cảnh`}
          title={t`Toàn cảnh`}
        >
          <IconOverview className="h-4 w-4" />
        </button>
      )}
      <button
        type="button"
        className={TREE_CONTROL_CLASS}
        onClick={onToggleFullscreen}
        aria-label={fsLabel}
        title={fsLabel}
      >
        {fullscreen ? (
          <IconMinimize className="h-4 w-4" />
        ) : (
          <IconMaximize className="h-4 w-4" />
        )}
      </button>
      <button
        type="button"
        className={cn(TREE_CONTROL_CLASS, "text-lg font-medium")}
        onClick={onZoomIn}
        disabled={zoomInDisabled}
        aria-label={t`Phóng to`}
        title={t`Phóng to`}
      >
        +
      </button>
      <button
        type="button"
        className={cn(TREE_CONTROL_CLASS, "text-lg font-medium")}
        onClick={onZoomOut}
        disabled={zoomOutDisabled}
        aria-label={t`Thu nhỏ`}
        title={t`Thu nhỏ`}
      >
        −
      </button>
    </div>
  );
}
