import { DIALOG_ENTER, DIALOG_EXIT, useDialogExit } from "@/hooks/useDialogExit";
import { t } from "@lingui/core/macro";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState, useId } from "react";

import { Button } from "@/components/ui/button";

export interface ConfirmOptions {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
}

type Resolver = (ok: boolean) => void;

const Ctx = createContext<((opts: ConfirmOptions) => Promise<boolean>) | null>(
  null,
);

interface Pending {
  /** Mỗi lần hỏi một số mới: hộp mở lại khi đang mờ dần vẫn đặt focus lại. */
  id?: number;
  opts: ConfirmOptions;
  resolve: Resolver;
}

/**
 * Provider for an in-app confirm dialog that matches the seal-red /
 * paper brand instead of the native browser dialog. Render once near
 * the root of the React tree (App.tsx wraps Routes with this).
 *
 * Usage:
 *   const confirm = useConfirm();
 *   const ok = await confirm({ title: "Xoá ảnh?", destructive: true });
 *   if (ok) deletePhoto();
 */
export function ConfirmDialogProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [pending, setPending] = useState<Pending | null>(null);
  const active = useRef<Pending | null>(null);
  const seq = useRef(0);
  const { content, exiting } = useDialogExit(pending);
  const dialogRef = useRef<HTMLDivElement>(null);

  const titleId = useId();
  // Ghi phần tử đang focus TRƯỚC khi hộp mở (autoFocus chạy trước effect).
  const returnFocus = useRef<HTMLElement | null>(null);

  const confirm = useCallback((opts: ConfirmOptions) => {
    returnFocus.current = document.activeElement as HTMLElement | null;
    return new Promise<boolean>((resolve) => {
      active.current?.resolve(false);
      active.current = { opts, resolve, id: ++seq.current };
      setPending(active.current);
    });
  }, []);

  const close = useCallback((ok: boolean) => {
    const current = active.current;
    if (!current) return;
    active.current = null;
    setPending(null);
    current.resolve(ok);
  }, []);

  // ESC / Back huỷ · Enter theo nút đang được chọn · Tab bị giữ trong hộp thoại (focus-trap) ·
  // trả focus về phần tử đang focus trước đó khi đóng (a11y).
  useEffect(() => {
    if (!pending) return;
    const prevFocus = returnFocus.current;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close(false);
        return;
      }
      if (e.key === "Tab") {
        const root = dialogRef.current;
        if (!root) return;
        const f = root.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        );
        if (f.length === 0) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    // Back của điện thoại: hộp này là lớp trên cùng nên nhận trước, coi như bấm Huỷ.
    const browser = window as Window & {
      CloseWatcher?: new () => EventTarget & { destroy(): void };
    };
    const watcher = browser.CloseWatcher ? new browser.CloseWatcher() : undefined;
    watcher?.addEventListener("close", () => close(false));
    return () => {
      watcher?.destroy();
      window.removeEventListener("keydown", onKey);
      prevFocus?.focus?.();
    };
  }, [pending, close]);

  return (
    <Ctx.Provider value={confirm}>
      {children}
      {content && (
        <div
          className={`fixed inset-0 z-[60] flex items-center justify-center px-[var(--gutter)] py-4 bg-black/40 ${exiting ? DIALOG_EXIT : DIALOG_ENTER}`}
          aria-hidden={exiting || undefined}
          {...(exiting ? { inert: "" } : {})}
          data-confirm-dialog={exiting ? undefined : true}
          onClick={() => close(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
        >
          <div
            key={content.id}
            ref={dialogRef}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-[28px] bg-card px-[18px] pb-3.5 pt-[18px] shadow-[0_12px_36px_rgba(0,0,0,.24)]"
          >
            <div>
              <h2 id={titleId} className="break-words font-serif text-[16px] font-bold leading-[1.4] tracking-[-.01em] sm:text-[17px] sm:tracking-normal text-foreground">
                {content.opts.title}
              </h2>
              {content.opts.description && (
                <p className="mt-2.5 whitespace-pre-line text-pretty text-[17px] leading-[1.45] text-muted-foreground">
                  {content.opts.description}
                </p>
              )}
            </div>
            {/* icon-audit: ok — nhãn do nơi gọi truyền vào, mặc định là "Huỷ"/"Xác nhận" */}
            <div className="mt-4 flex flex-wrap justify-end gap-2 max-sm:[&>button]:flex-[1_1_0%] max-sm:[&>button]:min-w-fit">
              <Button
                size="sm"
                className="min-h-[44px] min-w-24 px-[18px] text-[15px] lg:min-h-[44px]"
                variant="outline"
                onClick={() => close(false)}
                autoFocus={content.opts.destructive}
              >
                {content.opts.cancelLabel ?? t`Huỷ`}
              </Button>
              <Button
                size="sm"
                className="min-h-[44px] min-w-24 px-[18px] text-[15px] lg:min-h-[44px]"
                data-testid="confirm-dialog-confirm"
                variant={content.opts.destructive ? "destructive" : "default"}
                onClick={() => close(true)}
                autoFocus={!content.opts.destructive}
              >
                {content.opts.confirmLabel ?? t`Đồng ý`}
              </Button>
            </div>
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}

export function useConfirm() {
  const ctx = useContext(Ctx);
  if (!ctx) {
    throw new Error("useConfirm() must be called inside ConfirmDialogProvider");
  }
  return ctx;
}

/** Optional variant for shared UI that only opens a confirmation when explicitly guarded. */
export function useOptionalConfirm() {
  return useContext(Ctx);
}
