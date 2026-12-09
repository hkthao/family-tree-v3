import { t } from "@lingui/core/macro";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { IconX } from "@/components/icons";

/**
 * Ngăn kéo bên phải của trang dòng họ. Không có lớp phủ chặn trang nền trên màn hình rộng: danh sách phía sau
 * vẫn bấm được nên người xem chuyển sang mục khác ngay, không phải đóng rồi mở lại. Esc hoặc nút X để đóng.
 * Trên điện thoại ngăn kéo phủ kín màn hình.
 */
export function SiteDrawer({ title, onClose, footer, children }: { title: string; onClose: () => void; footer?: ReactNode; children: ReactNode }) {
  // Đóng có hiệu ứng trượt ra: đánh dấu `closing`, đợi hết hiệu ứng rồi mới báo cho trang cha gỡ ngăn kéo.
  const [closing, setClosing] = useState(false);
  const timer = useRef<number>();
  const close = useCallback(() => {
    setClosing((c) => {
      if (!c) timer.current = window.setTimeout(onClose, 200);
      return true;
    });
  }, [onClose]);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);
  return createPortal(
    <aside
      role="complementary"
      aria-label={title}
      className={`fixed inset-y-0 right-0 z-[70] flex h-dvh w-full flex-col border-l bg-background shadow-2xl sm:w-[30rem] lg:w-[34rem] motion-reduce:animate-none ${
        closing ? "animate-out slide-out-to-right fade-out duration-200 fill-mode-forwards" : "animate-in slide-in-from-right fade-in duration-300"
      }`}
    >
      <header className="flex items-center gap-2 border-b px-4 pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top))]">
        <h2 className="min-w-0 flex-1 truncate text-sm font-semibold text-muted-foreground">{title}</h2>
        <button
          type="button"
          onClick={close}
          aria-label={t`Đóng`}
          className="inline-flex h-11 w-11 shrink-0 sm:h-9 sm:w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
        >
          <IconX className="h-5 w-5" />
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5">{children}</div>
      {footer && (
        <footer className="flex flex-wrap justify-end gap-2 border-t bg-background px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">{footer}</footer>
      )}
    </aside>,
    document.body,
  );
}
