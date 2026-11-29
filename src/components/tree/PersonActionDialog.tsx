import { useEffect, useId, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { IconX } from "@/components/icons";
import { lockBodyScroll } from "@/lib/scrollLock";

import { t } from "@lingui/core/macro";

export interface PersonAction {
  key: string;
  icon: ReactNode;
  /** Tên việc, ngắn. */
  title: string;
  /** Mô tả rõ việc này làm gì, để người xem không phải đoán. */
  desc: string;
  onSelect: () => void;
}

/**
 * Hộp thoại chọn việc cho một người khi bấm vào thẻ trên cây (cây trong app lẫn các trang chia sẻ). Thay cho dãy nút
 * tròn nhỏ trên thẻ (khó bấm, khó hiểu trên điện thoại): mỗi lựa chọn là một hàng lớn có biểu tượng + tên + mô tả.
 */
export function PersonActionDialog({
  open,
  name,
  subtitle,
  actions,
  onClose,
}: {
  open: boolean;
  name: string;
  subtitle?: string | null;
  actions: PersonAction[];
  onClose: () => void;
}) {
  const titleId = useId();
  useEffect(() => {
    if (!open) return;
    const unlock = lockBodyScroll();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      unlock();
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-2xl border bg-card text-card-foreground shadow-xl sm:rounded-2xl"
      >
        <div className="flex items-start gap-3 border-b px-4 py-3">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="truncate text-base font-semibold">
              {name}
            </h2>
            {subtitle ? <p className="truncate text-sm text-muted-foreground">{subtitle}</p> : null}
            <p className="mt-0.5 text-xs text-muted-foreground">{t`Chọn việc muốn làm với người này`}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t`Đóng`}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
          >
            <IconX className="h-5 w-5" />
          </button>
        </div>
        <ul className="max-h-[70dvh] divide-y overflow-y-auto pb-[env(safe-area-inset-bottom)]">
          {actions.map((a) => (
            <li key={a.key}>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  a.onSelect();
                }}
                className="flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none"
              >
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary [&>svg]:h-5 [&>svg]:w-5">
                  {a.icon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{a.title}</span>
                  <span className="mt-0.5 block text-sm text-muted-foreground">{a.desc}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>,
    document.body,
  );
}
