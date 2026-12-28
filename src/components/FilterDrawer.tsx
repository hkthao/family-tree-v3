import { cn } from "@/lib/utils";
import { useId, useLayoutEffect, useRef, type CSSProperties, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";

import { IconCheck, IconUndo, IconX } from "@/components/icons";
import { ActionArea, Button } from "@/components/ui/button";
import { DESKTOP_QUERY } from "@/hooks/useMediaQuery";
import { lockBodyScroll } from "@/lib/scrollLock";
import { useOptionalConfirm } from "@/components/ConfirmDialog";

import { t } from "@lingui/core/macro";

export function FilterDrawer({
  open,
  onClose,
  title,
  subtitle,
  className,
  onReset,
  footer,
  noFooter,
  anchorRef,
  presentation = "anchored",
  guard = false,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  /** Dòng phụ dưới tiêu đề. */
  subtitle?: string | null;
  /** Lớp thêm cho lớp phủ ngoài cùng, vd `z-[80]` khi phải nổi trên khung cây. */
  className?: string;
  onReset?: () => void;
  /** Nội dung thay thế cho các nút mặc định ở chân bảng. */
  footer?: ReactNode | ((requestClose: () => void) => ReactNode);
  noFooter?: boolean;
  /** `dialog`: máy tính hiện giữa màn hình (điện thoại vẫn là ngăn kéo đáy). */
  presentation?: "anchored" | "drawer" | "dialog" | "popover";
  /** Ask before discarding edits made inside this drawer. */
  guard?: boolean;
  /** Nút mở bảng. Mặc định dùng phần tử đang có focus khi mở. */
  anchorRef?: RefObject<HTMLElement | null>;
  children: ReactNode;
}) {
  const heading = title ?? t`Bộ lọc & tuỳ chọn`;
  const titleId = useId();
  const panelRef = useRef<HTMLElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const guardRef = useRef(guard);
  guardRef.current = guard;
  const dirty = useRef(false);
  const confirming = useRef(false);
  const confirm = useOptionalConfirm();
  const requestClose = async () => {
    if (confirming.current) return;
    if (guardRef.current && dirty.current) {
      confirming.current = true;
      const ok = confirm ? await confirm({
        title: t`Bạn có chắc muốn bỏ thay đổi chưa lưu?`,
        description: t`Những gì bạn vừa nhập sẽ mất.`,
        confirmLabel: t`Bỏ thay đổi`,
        cancelLabel: t`Tiếp tục nhập`,
        destructive: true,
      }) : false;
      confirming.current = false;
      if (!ok) return;
    }
    closeRef.current();
  };

  useLayoutEffect(() => {
    if (!open || !panelRef.current) return;
    dirty.current = false;
    const panel = panelRef.current;
    const focused = document.activeElement;
    const opener = anchorRef?.current ??
      (focused instanceof HTMLElement && focused !== document.body ? focused : null);
    const desktopPopover = presentation === "popover" && window.matchMedia?.(DESKTOP_QUERY).matches;
    const releaseScroll = desktopPopover ? () => {} : lockBodyScroll();

    const body = panel.querySelector("[data-filter-body]");
    const place = (event?: Event) => {
      if (event?.target instanceof Node && panel.contains(event.target)) return;
      if ((presentation !== "anchored" && presentation !== "popover") || !window.matchMedia?.(DESKTOP_QUERY).matches || !opener?.isConnected) return;
      const anchor = opener.getBoundingClientRect();
      const gap = 8;
      const right = Math.min(window.innerWidth - panel.offsetWidth - gap, window.innerWidth - anchor.right - 4);
      const anchorTop = Math.max(gap, Math.min(anchor.top, window.innerHeight - gap));
      const anchorBottom = Math.max(gap, Math.min(anchor.bottom, window.innerHeight - gap));
      const below = window.innerHeight - anchorBottom - 2 * gap;
      const above = anchorTop - 2 * gap;
      const header = panel.querySelector("header");
      const footer = panel.querySelector("footer");
      const height = presentation === "popover"
        ? (body?.scrollHeight ?? panel.scrollHeight) + (header?.offsetHeight ?? 0) + (footer?.offsetHeight ?? 0)
        : panel.offsetHeight + (body ? body.scrollHeight - body.clientHeight : 0);
      const placeAbove = below < height && above > below;
      panel.style.setProperty("--filter-top", placeAbove ? "auto" : `${anchorBottom + gap}px`);
      panel.style.setProperty("--filter-bottom", placeAbove ? `${window.innerHeight - anchorTop + gap}px` : "auto");
      panel.style.setProperty("--filter-right", `${Math.max(gap, right)}px`);
      panel.style.setProperty("--filter-height", `${Math.max(0, placeAbove ? above : below)}px`);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented ||
          (!panel.contains(document.activeElement) && document.activeElement !== document.body)) return;
      if (event.key === "Escape") {
        event.preventDefault();
        void requestClose();
      }
    };

    place();
    panel.focus({ preventScroll: true });
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("keydown", onKeyDown);
      releaseScroll();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, [open, anchorRef, presentation]);

  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div data-filter-presentation={presentation} className={cn("print-hide fixed inset-x-0 top-0 z-50 h-[100dvh]", className)}>
      <div aria-hidden="true" onClick={() => void requestClose()} className={cn("absolute inset-0 bg-black/40", presentation !== "dialog" && "lg:bg-transparent")} />
      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onInputCapture={() => { dirty.current = true; }}
        onChangeCapture={() => { dirty.current = true; }}
        onKeyDown={(event) => {
          const panel = event.currentTarget;
          if (event.defaultPrevented || !panel.contains(event.target as Node)) return;
          if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            void requestClose();
            return;
          }
          if (event.key !== "Tab") return;
          const candidates = Array.from(panel.querySelectorAll<HTMLElement>(
            "a[href], button, input, textarea, select, [tabindex]",
          )).filter((item) => item.tabIndex >= 0 && !item.matches(":disabled") &&
            !item.closest("[inert]") && item.getClientRects().length &&
            getComputedStyle(item).visibility !== "hidden");
          const items = candidates.filter((item) => {
            if (!(item instanceof HTMLInputElement) || item.type !== "radio" || !item.name) return true;
            const group = candidates.filter((other): other is HTMLInputElement =>
              other instanceof HTMLInputElement && other.type === "radio" &&
              other.name === item.name && other.form === item.form,
            );
            return item === (group.find((radio) => radio.checked) ??
              group.find((radio) => radio === document.activeElement) ??
              group[event.shiftKey ? group.length - 1 : 0]);
          });
          const index = items.indexOf(document.activeElement as HTMLElement);
          if (index === -1 || (event.shiftKey ? index === 0 : index === items.length - 1)) {
            event.preventDefault();
            (items[event.shiftKey ? items.length - 1 : 0] ?? panel).focus();
          }
        }}
        className={cn("absolute inset-x-4 bottom-[max(8px,env(safe-area-inset-bottom))] flex max-h-[calc(100%-max(8px,env(safe-area-inset-bottom))-max(8px,env(safe-area-inset-top)))] flex-col rounded-[28px] bg-background shadow-xl outline-none lg:left-auto lg:right-[var(--filter-right)] lg:top-[var(--filter-top)] lg:bottom-[var(--filter-bottom)] lg:max-h-[var(--filter-height)] lg:w-[380px] lg:rounded-[20px] lg:border", presentation === "popover" && "lg:w-[320px] lg:rounded-2xl", presentation === "dialog" &&
          "lg:left-1/2 lg:right-auto lg:top-1/2 lg:bottom-auto lg:max-h-[calc(100%-48px)] lg:w-[420px] lg:-translate-x-1/2 lg:-translate-y-1/2")}
        style={{
          "--filter-top": "72px",
          "--filter-bottom": "auto",
          "--filter-right": "14px",
          "--filter-height": "calc(100% - 80px)",
        } as CSSProperties}
      >
        <header className="flex shrink-0 items-center justify-between gap-2 px-4 pb-3 pt-3.5 lg:pb-4">
          <div className="min-w-0">
            <h2 id={titleId} className="break-words font-serif text-[24px] font-bold leading-tight">{heading}</h2>
            {subtitle && <p className="mt-0.5 text-[15px] text-muted-foreground">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={() => void requestClose()}
            aria-label={t`Đóng`}
            // Điện thoại có nút Xong ở chân thì chỉ giữ X cho bàn phím và trình đọc màn hình; chân riêng hoặc không có chân thì X vẫn hiện.
            className={cn(
              "grid size-11 shrink-0 place-items-center rounded-full bg-card text-muted-foreground hover:bg-soft sm:relative sm:size-8 sm:before:absolute sm:before:-inset-1.5 sm:before:content-[''] focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring",
              presentation === "popover" && "lg:hidden",
              !noFooter && !footer && "max-lg:sr-only max-lg:focus:not-sr-only max-lg:focus:grid max-lg:focus:size-11",
            )}
          >
            <IconX className="size-5 sm:size-4" />
          </button>
        </header>
        <ActionArea>
          <div data-filter-body className={cn("min-h-0 space-y-3 overflow-y-auto overscroll-contain rounded-[18px] px-3.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden", noFooter ? "mb-3.5" : "pb-3")}>
            {children}
          </div>
          {noFooter ? null : footer ? (
            <footer className="flex shrink-0 gap-2 overflow-x-auto border-t px-4 pb-4 pt-3 [&>*>svg]:!mr-0 [&>*]:flex-[1_0_auto] [&>*]:min-h-11 [&>*]:whitespace-nowrap [&>*]:gap-1.5 [&>*]:px-2.5">
              {typeof footer === "function" ? footer(() => void requestClose()) : footer}
            </footer>
          ) : (
            <footer className={cn("flex shrink-0 gap-2 px-4 pb-4 pt-[26px] lg:pt-3", presentation === "popover" && "lg:hidden")}>
            {onReset && (
                <Button type="button" variant="outline" className="flex-1 lg:min-h-[44px] lg:border-border" onClick={onReset}>
                  <IconUndo className="size-[18px]" />
                  {t`Đặt lại`}
                </Button>
              )}
              <Button type="button" className="flex-1 lg:min-h-[44px]" onClick={() => void requestClose()}>
                <IconCheck className="size-[18px]" />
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
