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
  onClose: () => void;
  /** Mobile full-width · sm: "md" 32rem / "lg" 40rem · desktop (lg+): 45% màn hình, tối thiểu bằng cỡ sm · "xl": 70% trên desktop · "sm": giữ 32rem, cho màn chỉ xem ít nội dung. */
  size?: "sm" | "md" | "lg" | "xl";
  /** Thân không padding / không tự cuộn — nội dung (vd. chat) tự quản bố cục. */
  bare?: boolean;
  /** Mặc định true: hỏi trước khi bỏ dữ liệu đã gõ. Tắt cho nội dung không phải form (chat). */
  guard?: boolean;
  trapFocus?: boolean;
  /** Dạng bảng trượt dưới trên điện thoại. */
  mobileBottom?: boolean;
  children: ReactNode;
}

/**
 * Ngăn kéo bên phải để nhập liệu / xem chi tiết mà không rời trang. Mobile:
 * full màn hình; desktop: cột 32–40rem, nền mờ phía sau, menu trái vẫn nhìn thấy.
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
  onClose,
  size = "md",
  bare = false,
  guard = true,
  trapFocus = false,
  mobileBottom = false,
  children,
}: SidePanelProps) {
  const confirm = useConfirm();
  const id = useId();
  const dirty = useRef(false);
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
    if (closeTimer.current !== undefined) return; // đang đóng
    if (guardRef.current && dirty.current) {
      const ok = await confirm({
        title: t`Bỏ thay đổi chưa lưu?`,
        description: t`Những gì bạn vừa nhập sẽ mất.`,
        confirmLabel: t`Bỏ thay đổi`,
        cancelLabel: t`Tiếp tục nhập`,
        destructive: true,
      });
      if (!ok) return;
    }
    animateClose();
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
        void requestClose();
      }
    };
    window.addEventListener("keydown", onKey);
    const releaseScroll = lockBodyScroll();
    return () => {
      window.removeEventListener("keydown", onKey);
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
  return createPortal(
    <div
      // Cao theo khung nhìn THỰC (100dvh), không `inset-0`: trên Safari iOS `inset-0` = khung nhìn lớn nhất (thanh
      // công cụ đã thu) nên khi thanh công cụ dưới đang hiện nó che mất đáy ngăn kéo (thanh nút, nội dung cuối).
      className={`print-hide fixed inset-x-0 top-0 z-50 flex h-[100dvh] justify-end bg-black/40 ${mobileBottom ? "max-sm:items-end" : ""} ${
        closing
          ? "animate-out fade-out duration-200 fill-mode-forwards"
          : "animate-in fade-in"
      }`}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label={t`Đóng`}
        onClick={() => void requestClose()}
        className="absolute inset-0 cursor-default"
      />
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
                const items = Array.from(
                  panel.querySelectorAll<HTMLElement>(
                    "a[href], button, input, textarea, select, [tabindex]",
                  ),
                ).filter(
                  (item) =>
                    item.tabIndex >= 0 &&
                    !item.matches(":disabled") &&
                    !item.closest("[hidden], [inert]"),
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
        className={`relative flex min-h-0 w-full flex-col border-l bg-background shadow-xl outline-none duration-200 sm:w-[32rem] ${
          mobileBottom ? "h-[60dvh] rounded-t-xl sm:h-full sm:rounded-none sm:pt-[env(safe-area-inset-top)]" : "h-full"
        } ${
          closing
            ? mobileBottom
              ? "animate-out max-sm:slide-out-to-bottom sm:slide-out-to-right fill-mode-forwards"
              : "animate-out slide-out-to-right fill-mode-forwards"
            : mobileBottom
              ? "animate-in max-sm:slide-in-from-bottom sm:slide-in-from-right"
              : "animate-in slide-in-from-right"
        } ${
          size === "xl"
            ? "lg:w-[70vw]"
            : size === "lg"
            ? "sm:w-[40rem] lg:w-[max(40rem,45vw)]"
            : size === "sm"
            ? ""
            : "lg:w-[max(32rem,45vw)]"
        }`}
        style={{
          paddingTop: mobileBottom ? undefined : "env(safe-area-inset-top)",
          paddingBottom: "env(safe-area-inset-bottom)",
        }}
      >
        <header className="flex shrink-0 items-start gap-3 border-b px-4 pb-3 pt-4 sm:px-5">
          <div className="min-w-0 flex-1">
            <h2
              id={`${id}-title`}
              className="text-lg font-semibold leading-tight"
            >
              {title}
            </h2>
            {subtitle && (
              <p
                id={`${id}-subtitle`}
                className="mt-0.5 text-sm text-muted-foreground"
              >
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => void requestClose()}
            aria-label={t`Đóng`}
            className={`-mr-2 -mt-1 inline-flex items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground ${trapFocus ? "h-12 w-12" : "h-10 w-10"}`}
          >
            <IconX className="h-5 w-5" />
          </button>
        </header>
        {/* min-h-0 + flex-1: để thân cuộn được trong cột flex. Không padding đáy
            vì form có thanh hành động dính đáy tự mang padding. */}
        <div
          className={
            bare
              ? "flex min-h-0 flex-1 flex-col"
              : "min-h-0 flex-1 overflow-y-auto px-4 pt-4 [scrollbar-gutter:stable] sm:px-5"
          }
          onInput={() => {
            dirty.current = true;
          }}
          onChange={() => {
            dirty.current = true;
          }}
          onSubmit={() => {
            dirty.current = false;
          }}
        >
          {bare ? (
            children
          ) : (
            // Cột flex cao tối thiểu bằng thân panel: gốc của form + <form> giãn hết
            // chiều cao để thanh nút (mt-auto) luôn nằm sát đáy ngăn kéo.
            <InSidePanelContext.Provider value>
              <div className="flex min-h-full flex-col [&>*]:flex [&>*]:flex-1 [&>*]:flex-col [&_form]:flex [&_form]:flex-1 [&_form]:flex-col">
                {children}
              </div>
            </InSidePanelContext.Provider>
          )}
        </div>
      </aside>
    </div>,
    document.body,
  );
}
