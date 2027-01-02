import { cn } from "@/lib/utils";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import { IconPlus, IconX } from "@/components/icons";
import { PanelLink } from "@/components/panel/PanelLink";
import { useHideOnScroll } from "@/hooks/useHideOnScroll";
import type { PanelId, PanelParams } from "@/components/panel/usePanel";

import { t } from "@lingui/core/macro";
/** Vị trí chung của Fab / FabGroup (góc dưới phải, xem chú thích bên dưới). */
/** Mép phải của cột nút nổi trên desktop: thẳng với khung nội dung, né khung chat gắn phải. */
export const FAB_RIGHT_LG =
  "lg:right-[calc(var(--gutter)_+_var(--ai-dock-w,0px)_+_var(--home-side-w,0px))]";

/**
 * Điện thoại: cách viên thanh tab dưới 8px và lề phải bằng `--gutter`. `--tabbar-h` (BottomTabBar khai báo) đã gồm
 * 6px đệm trên viên thuốc nên chỉ cộng thêm 2px; màn không có thanh tab thì cách đáy 8px.
 */
export const FAB_POSITION = `app-fab print-hide fixed bottom-[max(calc(var(--tabbar-h,0px)_+_2px),calc(env(safe-area-inset-bottom)_+_8px))] right-[var(--gutter)] z-30 lg:bottom-6 ${FAB_RIGHT_LG}`;

/** Ẩn khi cuộn xuống (chỉ điện thoại): trượt xuống dưới mép + mờ, không bấm được. */
export const FAB_HIDDEN =
  "max-lg:[&:not(:focus-visible):not(:has(:focus-visible))]:invisible max-lg:[&:not(:focus-visible):not(:has(:focus-visible))]:pointer-events-none max-lg:[&:not(:focus-visible):not(:has(:focus-visible))]:translate-y-[calc(100%_+_6rem)] max-lg:[&:not(:focus-visible):not(:has(:focus-visible))]:opacity-0";

/** Viên thuốc có chữ (bản vẽ ONutNoi). */
export const FAB_SHAPE =
  "inline-flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-primary pl-3.5 pr-4 text-[15px] font-semibold text-primary-foreground shadow-[0_5px_14px_rgba(41,32,25,.22)] [&>svg]:size-[18px]";

/**
 * Nút nổi "Thêm…" của màn danh sách — thay nút ở header để tiết kiệm chỗ.
 * Mobile: ngay trên thanh tab dưới (hoặc sát đáy nếu màn không có thanh tab); cuộn xuống thì ẩn, cuộn lên thì hiện; linh vật (draggable) mặc định đặt cao hơn
 * nút này. Desktop: sát đáy (bottom-6); nút "Trợ lý" và linh vật nằm cao hơn nó. Dưới dialog (z-50) nên
 * không che hộp thoại.
 *
 * Desktop: mép phải thẳng với nội dung và thanh trên (cách mép --gutter, né cột phụ `--home-side-w`).
 *
 * Truyền `to` (liên kết) hoặc `onClick` (mở form). `active` = đang mở form →
 * hiện dấu X.
 */
export function Fab({
  to,
  onClick,
  label,
  iconOnly = false,
  active = false,
  icon,
  testId,
  panel,
}: {
  to?: string;
  onClick?: () => void;
  /** Chữ trên nút. */
  label: string;
  iconOnly?: boolean;
  active?: boolean;
  icon?: ReactNode;
  testId?: string;
  /** Có thì bấm thường mở ngăn kéo (route `to` vẫn là link dự phòng). */
  panel?: { id: PanelId; params?: PanelParams };
}) {
  // Cuộn xuống thì ẩn, cuộn lên thì hiện (như app điện thoại); đang mở form (active) thì luôn hiện.
  const hidden = useHideOnScroll({ disabled: active });
  const cls = `${FAB_POSITION} ${cn(FAB_SHAPE, iconOnly && "size-12 p-0")} transition duration-200 hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${hidden ? FAB_HIDDEN : ""}`;
  const content = (
    <>
      {active ? <IconX /> : (icon ?? <IconPlus />)}
      {!iconOnly && <span>{active ? t`Đóng` : label}</span>}
    </>
  );
  if (to && panel && !active) {
    return (
      <PanelLink
        to={to}
        panel={panel.id}
        panelParams={panel.params}
        aria-label={label}
        title={label}
        data-testid={testId}
        className={cls}
      >
        {content}
      </PanelLink>
    );
  }
  if (to && !active) {
    return (
      <Link
        to={to}
        aria-label={label}
        title={label}
        data-testid={testId}
        className={cls}
      >
        {content}
      </Link>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={active ? t`Đóng: ${label}` : label}
      title={label}
      data-testid={testId}
      className={cls}
    >
      {content}
    </button>
  );
}
