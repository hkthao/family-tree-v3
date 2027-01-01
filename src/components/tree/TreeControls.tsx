import type { ReactNode, Ref } from "react";

import { t } from "@lingui/core/macro";

import {
  IconDownload,
  IconMaximize,
  IconMinimize,
} from "@/components/icons";
import { FullscreenHint } from "@/components/tree/FullscreenHint";
import { MiniMapToggle } from "@/components/tree/MiniMapToggle";
import { cn } from "@/lib/utils";

/** Nút tải ảnh trên cây 2D đang ẩn; đổi thành true để hiện lại. */
export const SHOW_2D_IMAGE_EXPORT: boolean = false;

export const TREE_CONTROL_CLASS =
  "inline-flex size-[40px] shrink-0 items-center justify-center rounded-full text-foreground hover:bg-hover disabled:opacity-40";

/**
 * Cụm nút ở góc dưới trái của mọi kiểu xem cây (2D, 3D, Quạt, Bậc thang), cùng thứ tự như cây 2D trong app:
 * xuất ảnh · nút riêng · bản đồ · toàn cảnh · toàn màn hình · phóng to · thu nhỏ. Nút nào không truyền thì ẩn.
 */
export function TreeControls({
  onExport,
  exporting,
  onOverview,
  miniMap,
  fullscreen,
  onToggleFullscreen,
  fullscreenButtonRef,
  onZoomIn,
  onZoomOut,
  zoomInDisabled,
  zoomOutDisabled,
  extra,
  className,
  testIds,
}: {
  onExport?: () => void;
  exporting?: boolean;
  /** Thu cả cây vào giữa khung. */
  onOverview?: () => void;
  /** Cây có bản đồ thu nhỏ thì thêm nút bật / tắt. */
  miniMap?: boolean;
  fullscreen: boolean;
  onToggleFullscreen: () => void;
  fullscreenButtonRef?: Ref<HTMLButtonElement>;
  onZoomIn: () => void;
  onZoomOut: () => void;
  zoomInDisabled?: boolean;
  zoomOutDisabled?: boolean;
  extra?: ReactNode;
  className?: string;
  testIds?: { fullscreen: string; zoomIn: string; zoomOut: string };
}) {
  const fsLabel = fullscreen ? t`Thoát toàn màn hình` : t`Xem toàn màn hình`;
  return (
    <div
      data-no-export
      className={cn(
        "print-hide absolute bottom-2.5 left-2.5 z-10 flex items-center rounded-full border border-border bg-card",
        className,
  testIds,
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
          <svg aria-hidden="true" className="size-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5M9 9h6v6H9z" />
          </svg>
        </button>
      )}
      <button
        type="button"
        className={TREE_CONTROL_CLASS}
        ref={fullscreenButtonRef}
        data-testid={testIds?.fullscreen}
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
        data-testid={testIds?.zoomIn}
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
        data-testid={testIds?.zoomOut}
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
