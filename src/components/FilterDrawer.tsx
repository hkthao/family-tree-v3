import { lockBodyScroll } from "@/lib/scrollLock";
import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { IconX } from "@/components/icons";
import { ActionArea, Button } from "@/components/ui/button";

import { t } from "@lingui/core/macro";
/**
 * Ngăn kéo bên phải chứa bộ lọc / tuỳ chọn của một màn hình. Mở bằng icon phễu
 * (xem CollapsibleFilters), nên danh sách/cây phía sau không bị các ô chọn
 * chiếm chỗ. Esc, bấm nền mờ hoặc "Xong" để đóng; `onReset` (nếu có) thêm nút
 * "Đặt lại".
 */
export function FilterDrawer({
  open,
  onClose,
  title,
  onReset,
  footer,
  noFooter,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  onReset?: () => void;
  /** Nút thao tác ở thanh đáy (chia đều, như Đặt lại / Xong) — có thì thay hẳn Đặt lại / Xong. */
  footer?: ReactNode;
  /** Bỏ hẳn thanh đáy (đóng bằng ✕, Esc hoặc bấm nền mờ). */
  noFooter?: boolean;
  children: ReactNode;
}) {
  const heading = title ?? t`Bộ lọc & tuỳ chọn`;
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    // Khoá cuộn trang phía sau (iOS: trang cuộn dưới ngăn kéo làm thanh công cụ co giãn, lệch khung).
    const releaseScroll = lockBodyScroll();
    return () => {
      window.removeEventListener("keydown", onKey);
      releaseScroll();
    };
  }, [open, onClose]);

  // Portal ra <body> (giống SidePanel): nằm trong trang có `transform` (hiệu ứng chuyển trang, lớp GPU)
  // thì `position: fixed` bị tính theo khung đó → ngăn kéo lệch xuống, hở phía trên.
  if (typeof document === "undefined") return null;
  return createPortal(
    <div
      // 100dvh thay `inset-0`: Safari iOS có thanh công cụ dưới che đáy khung `inset-0` (xem SidePanel).
      className={`print-hide fixed inset-x-0 top-0 z-50 h-[100dvh] ${open ? "" : "pointer-events-none"}`}
      aria-hidden={!open}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label={t`Đóng`}
        onClick={onClose}
        className={`absolute inset-0 bg-black/40 transition-opacity ${open ? "opacity-100" : "opacity-0"}`}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={heading}
        className={`absolute right-0 top-0 flex h-full w-[min(22rem,90vw)] flex-col border-l bg-background shadow-xl transition-transform duration-200 ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
        style={{
          paddingTop: "env(safe-area-inset-top)",
          paddingBottom: "env(safe-area-inset-bottom)",
        }}
      >
        <header className="flex items-center justify-between gap-2 border-b px-4 h-14 shrink-0">
          <h2 className="text-base font-semibold">{heading}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t`Đóng`}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md hover:bg-muted"
          >
            <IconX className="h-5 w-5" />
          </button>
        </header>
        <ActionArea>
          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {open ? children : null}
          </div>
          {noFooter ? null : footer ? (
            <footer className="flex gap-2 border-t p-3 shrink-0 overflow-x-auto [&>*>svg]:!mr-0 [&>*]:flex-[1_0_auto] [&>*]:gap-1.5 [&>*]:px-2.5">
              {footer}
            </footer>
          ) : (
            <footer className="flex gap-2 border-t p-3 shrink-0">
              {onReset && (
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1"
                  onClick={onReset}
                >
                  {t`Đặt lại`}
                </Button>
              )}
              <Button type="button" className="flex-1" onClick={onClose}>
                {t`Xong`}
              </Button>
            </footer>
          )}
        </ActionArea>
      </aside>
    </div>,
    document.body,
  );
}
