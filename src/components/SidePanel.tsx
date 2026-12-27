import { lockBodyScroll } from "@/lib/scrollLock";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

import { useConfirm } from "@/components/ConfirmDialog";
import { PopupFrame } from "@/components/PopupFrame";
import { cn } from "@/lib/utils";
import { IconX } from "@/components/icons";
import { InSidePanelContext } from "@/components/panel/context";

import { t } from "@lingui/core/macro";
/** Các SidePanel đang mở (cái cuối là trên cùng) — Esc chỉ đóng cái trên cùng. */
const openStack: string[] = [];
/** Thời gian hiệu ứng đóng (khớp duration-200 của lớp animate-out). */
const CLOSE_MS = 200;

export interface SidePanelProps {
  open: boolean;
  title: string;
  subtitle?: string;
  headerAction?: ReactNode;
  desktopCloseOnly?: boolean;
  onClose: () => void;
  canClose?: () => boolean;
  /** Mobile full-width · desktop (lg+): 45% màn hình, tối thiểu 32rem cho "md" và 40rem cho "lg" · "xl": 70% trên desktop · "sm": giữ 32rem, cho màn chỉ xem ít nội dung. */
  size?: "sm" | "narrow" | "md" | "lg" | "xl";
  /** Thân không padding / không tự cuộn — nội dung (vd. chat) tự quản bố cục. */
  bare?: boolean;
  /** Mặc định true: hỏi trước khi bỏ dữ liệu đã gõ. Tắt cho nội dung không phải form (chat). */
  guard?: boolean;
  trapFocus?: boolean;
  layout?: "default" | "compact";
  className?: string;
  /** Tương thích với nơi gọi cũ: mọi ngăn kéo đều trượt từ dưới trên điện thoại. */
  mobileBottom?: boolean;
  children: ReactNode | ((requestClose: () => void) => ReactNode);
}

/**
 * Ngăn kéo bên phải để nhập liệu / xem chi tiết mà không rời trang. Mobile:
 * ngăn kéo nổi ở đáy; desktop: cột nổi bên phải, nền mờ phía sau.
 *
 * Bảo vệ dữ liệu: nếu người dùng đã gõ vào ô nào trong thân panel, đóng bằng
 * X / nền mờ / Esc sẽ hỏi xác nhận. Form tự đóng sau khi lưu thành công (gọi
 * thẳng `onClose` của cha) thì KHÔNG bị hỏi. Gửi form (submit) xoá cờ "đã sửa",
 * nên "Lưu & thêm nữa" không bị hỏi oan.
 */
export function SidePanel({
  open,
  title,
  subtitle,
  headerAction,
  desktopCloseOnly = false,
  onClose,
  canClose,
  size = "md",
  bare = false,
  guard = true,
  trapFocus = true,
  layout = "default",
  className,
  children,
}: SidePanelProps) {
  const confirm = useConfirm();
  const id = useId();
  const dirty = useRef(false);
  const confirmingClose = useRef(false);
  const panelRef = useRef<HTMLElement>(null);
  // Đang chạy hiệu ứng đóng (trượt ra phải + mờ nền) trước khi gỡ khỏi trang.
  const [closing, setClosing] = useState(false);
  const closeTimer = useRef<number | undefined>(undefined);

  // onClose thường là hàm inline (đổi identity mỗi lần cha render). Giữ qua ref để
  // các callback bên dưới ổn định — nếu không, effect mở panel chạy lại sau MỖI
  // lần gõ ký tự và `panelRef.focus()` cướp focus khỏi ô đang nhập.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  // `guard` cũng hay đổi theo nội dung đang gõ (vd. `guard={!!name.trim()}` bật ở ký tự đầu tiên) — giữ qua ref vì cùng lý do.
  const canCloseRef = useRef(canClose);
  canCloseRef.current = canClose;
  const guardRef = useRef(guard);
  guardRef.current = guard;

  const animateClose = useCallback(() => {
    if (closeTimer.current !== undefined) return;
    const reduce = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduce) {
      onCloseRef.current();
      return;
    }
    setClosing(true);
    closeTimer.current = window.setTimeout(() => {
      closeTimer.current = undefined;
      onCloseRef.current();
    }, CLOSE_MS);
  }, []);

  useEffect(
    () => () => {
      if (closeTimer.current !== undefined)
        window.clearTimeout(closeTimer.current);
    },
    [],
  );

  const requestClose = useCallback(async () => {
    if (closeTimer.current !== undefined || confirmingClose.current || canCloseRef.current?.() === false) return;
    if (guardRef.current && dirty.current) {
      confirmingClose.current = true;
      // Chạm nền để đóng thì focus đang ở ngoài ngăn kéo: đưa vào trong trước, để "Tiếp tục nhập" trả về đúng chỗ.
      if (!panelRef.current?.contains(document.activeElement)) panelRef.current?.focus();
      const ok = await confirm({
        title: t`Bạn có chắc muốn bỏ thay đổi chưa lưu?`,
        description: t`Những gì bạn vừa nhập sẽ mất.`,
        confirmLabel: t`Bỏ thay đổi`,
        cancelLabel: t`Tiếp tục nhập`,
        destructive: true,
      });
      confirmingClose.current = false;
      if (!ok) return;
    }
    if (canCloseRef.current?.() !== false) animateClose();
  }, [confirm, animateClose]);

  useEffect(() => {
    if (!open) return;
    dirty.current = false;
    setClosing(false);
    const prevFocus = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    openStack.push(id);
    const onKey = (e: KeyboardEvent) => {
      // Hộp thoại xác nhận đang mở (nằm ngoài panel) tự xử lý Esc của nó;
      // nhiều panel lồng nhau thì chỉ cái trên cùng đóng.
      if (
        e.key === "Escape" &&
        openStack[openStack.length - 1] === id &&
        !document.querySelector("[data-confirm-dialog]")
      ) {
        if (watcher) e.preventDefault();
        void requestClose();
      }
    };
    window.addEventListener("keydown", onKey);
    // Back qua lịch sử của router đã đóng panel mở bằng usePanel().
    // Panel cục bộ nhận thao tác Back hệ thống trên trình duyệt có CloseWatcher.
    const browser = window as Window & {
      CloseWatcher?: new () => EventTarget & { destroy(): void };
    };
    const urlPanel =
      openStack.length === 1 &&
      new URLSearchParams(window.location.search).has("panel") &&
      window.history.state?.usr?.panelOpened;
    const mobile = window.matchMedia?.("(max-width: 1023px)");
    let watcher:
      | InstanceType<NonNullable<typeof browser.CloseWatcher>>
      | undefined;
    const closeFromBack = () => {
      if (
        openStack[openStack.length - 1] === id &&
        !document.querySelector("[data-confirm-dialog]")
      ) {
        void requestClose();
      }
    };
    const syncWatcher = () => {
      watcher?.destroy();
      watcher = undefined;
      if (!mobile?.matches || urlPanel || !browser.CloseWatcher) return;
      watcher = new browser.CloseWatcher();
      watcher.addEventListener("cancel", (event) => {
        // Không huỷ được thì "close" sẽ đến ngay sau: để nó xử lý, khỏi đóng hai lần.
        if (!event.cancelable) return;
        event.preventDefault();
        closeFromBack();
      });
      // Một số yêu cầu đóng của trình duyệt không thể bị huỷ.
      watcher.addEventListener("close", () => {
        closeFromBack();
        syncWatcher();
      });
    };
    syncWatcher();
    mobile?.addEventListener?.("change", syncWatcher);
    const releaseScroll = lockBodyScroll();
    return () => {
      window.removeEventListener("keydown", onKey);
      mobile?.removeEventListener?.("change", syncWatcher);
      watcher?.destroy();
      const i = openStack.lastIndexOf(id);
      if (i >= 0) openStack.splice(i, 1);
      // Khoá cuộn có đếm (lib/scrollLock): panel khác / lớp phủ khác còn mở thì trang vẫn khoá.
      releaseScroll();
      prevFocus?.focus?.();
    };
  }, [open, requestClose, id]);

  if (!open) return null;

  // Portal ra <body>: panel lồng trong panel (vd. thêm quan hệ trong Chi tiết người)
  // không bị `transform` của panel cha làm lệch `position: fixed`.
  const content = typeof children === "function" ? children(requestClose) : children;

  const compact = layout === "compact";
  const panel = (
      <aside
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={subtitle ? `${id}-subtitle` : undefined}
        onKeyDown={
          trapFocus
            ? (event) => {
                if (event.key !== "Tab" || event.defaultPrevented) return;
                const panel = event.currentTarget;
                // Sự kiện React nổi lên cả từ lớp portal (ô chọn người…): để lớp đó tự lo.
                if (!panel.contains(event.target as Node)) return;
                const items = Array.from(
                  panel.querySelectorAll<HTMLElement>(
                    "a[href], button, input, textarea, select, summary, [tabindex]",
                  ),
                ).filter(
                  (item) => {
                    const closedGroup = item.closest("details:not([open])");
                    return (item.tabIndex >= 0 || item.matches("details > summary:first-child:not([tabindex])")) &&
                      !item.matches(":disabled") &&
                      !item.closest("[hidden], [inert]") &&
                      (!closedGroup || closedGroup.querySelector(":scope > summary")?.contains(item)) &&
                      getComputedStyle(item).display !== "none";
                  },
                );
                const index = items.indexOf(
                  document.activeElement as HTMLElement,
                );
                const target = event.shiftKey
                  ? index <= 0
                    ? items[items.length - 1]
                    : undefined
                  : index < 0 || index === items.length - 1
                    ? items[0]
                    : undefined;
                if (target || items.length === 0) {
                  event.preventDefault();
                  (target ?? panel).focus();
                }
              }
            : undefined
        }
        className={cn(
          "relative flex min-h-0 w-full max-h-full flex-col overflow-hidden rounded-[28px] bg-background shadow-[0_12px_36px_rgba(0,0,0,.24)] outline-none duration-200 lg:h-full lg:w-[32rem]",
          closing
            ? "animate-out max-lg:slide-out-to-bottom lg:slide-out-to-right fill-mode-forwards"
            : "animate-in max-lg:slide-in-from-bottom lg:slide-in-from-right",
          size === "xl"
            ? "lg:w-[70vw]"
            : size === "lg"
              ? "lg:w-[max(40rem,45vw)]"
              : size === "md" ? "lg:w-[max(32rem,45vw)]" : size === "narrow" ? "lg:w-[430px]" : undefined,
          compact && "lg:w-[420px] dark:border dark:border-[#60534D]",
          className,
        )}
      >
        {!compact && !desktopCloseOnly && <div aria-hidden="true" className="mx-auto mt-2 h-1 w-9 shrink-0 rounded-full bg-muted-foreground/35 lg:hidden" />}
        <header className={cn(
          "flex shrink-0 items-center gap-1.5 px-[12px] pb-2 pt-3.5 lg:px-[14px]",
          compact && "items-start gap-2 px-4 pt-4 lg:px-4",
        )}>
          <div className="min-w-0 flex-1">
            <h2
              id={`${id}-title`}
              className={cn("font-serif text-[22px] font-bold leading-[1.3]", compact && "text-[21px]")}
            >
              {title}
            </h2>
            {subtitle && (
              <p
                id={`${id}-subtitle`}
                className={cn(
                  "mt-[3px] text-[17px] leading-[1.4] text-muted-foreground lg:text-[15px]",
                  compact && "mt-1 text-[15px] leading-[1.45]",
                )}
              >
                {subtitle}
              </p>
            )}
          </div>
          {headerAction}
          <button
            type="button"
            onClick={() => void requestClose()}
            aria-label={t`Đóng`}
            className={cn(
              "grid size-11 shrink-0 place-items-center self-start rounded-full bg-card text-muted-foreground hover:bg-soft hover:text-foreground",
              compact ? "hidden lg:grid" : "lg:relative lg:size-8 lg:before:absolute lg:before:-inset-1.5 lg:before:content-['']",
              desktopCloseOnly && "hidden lg:grid",
            )}
          >
            <IconX className={compact ? "size-5" : "size-[22px] lg:size-4"} />
          </button>
        </header>
        {/* min-h-0 + flex-1: để thân cuộn được trong cột flex. Không padding đáy
            vì form có thanh hành động dính đáy tự mang padding. */}
        <div
          className={
            bare
              ? "flex min-h-0 flex-auto flex-col"
              : cn(
                  "side-panel-body mx-[8px] mt-1 min-h-0 flex-auto overflow-y-auto rounded-[18px] px-[4px] [scrollbar-width:none] lg:mx-[10px] lg:flex-1",
                  compact && "mx-0 mt-0 px-4 pt-1 lg:mx-0",
                )
          }
          onInput={() => {
            dirty.current = true;
          }}
          onChange={() => {
            dirty.current = true;
          }}
          onSubmitCapture={(e) => {
            // Đang trượt ra thì form không được gửi nữa: người dùng đã chọn đóng.
            if (closeTimer.current === undefined) return;
            e.preventDefault();
            e.stopPropagation();
          }}
          onSubmit={() => {
            dirty.current = false;
          }}
        >
          {bare ? (
            content
          ) : (
            // Cột flex cao tối thiểu bằng thân panel: gốc của form + <form> giãn hết
            // chiều cao để thanh nút (mt-auto) luôn nằm sát đáy ngăn kéo.
            <InSidePanelContext.Provider value>
              <div className="flex min-h-full flex-col [&>*]:flex [&>*]:flex-1 [&>*]:flex-col [&_form]:flex [&_form]:flex-1 [&_form]:flex-col">
                {content}
              </div>
            </InSidePanelContext.Provider>
          )}
        </div>
      </aside>
  );

  return createPortal(
    <div
      // Cao theo khung nhìn THỰC (100dvh), không `inset-0`: trên Safari iOS `inset-0` = khung nhìn lớn nhất (thanh
      // công cụ đã thu) nên khi thanh công cụ dưới đang hiện nó che mất đáy ngăn kéo (thanh nút, nội dung cuối).
      className={cn(
        "print-hide fixed inset-x-0 top-0 z-50 flex h-[100dvh] items-end justify-end bg-black/40 px-4 pb-[max(8px,env(safe-area-inset-bottom))] pt-[calc(env(safe-area-inset-top)+56px)] lg:px-0 lg:pr-[14px] lg:pt-[max(8px,env(safe-area-inset-top))]",
        closing ? "animate-out fade-out duration-200 fill-mode-forwards" : "animate-in fade-in",
        compact && "bg-black/[.45] px-2 pt-[max(8px,env(safe-area-inset-top))] lg:pr-2",
      )}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label={t`Đóng`}
        onClick={() => void requestClose()}
        className="absolute inset-0 cursor-default"
      />
      {compact ? <PopupFrame asChild>{panel}</PopupFrame> : panel}
    </div>,
    document.body,
  );
}
