import { useSwipeClose } from "@/hooks/useSwipeClose";
import { cn } from "@/lib/utils";
import { InSidePanelContext } from "@/components/panel/context";
import { SHEET_FOOTER_CLASS, SheetHeader } from "@/components/ui/sheet-parts";
import { useId, useLayoutEffect, useRef, type CSSProperties, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";

import { IconCheck, IconUndo } from "@/components/icons";
import { ActionArea, Button } from "@/components/ui/button";
import { DESKTOP_QUERY } from "@/hooks/useMediaQuery";
import { lockBodyScroll } from "@/lib/scrollLock";
import { DRAWER_WIDTH, useExitAnimation } from "@/lib/drawerExit";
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
  presentation = "drawer",
  guard = false,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  /** Dòng phụ dưới tiêu đề. */
  subtitle: string | null | undefined;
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
  const rootRef = useRef<HTMLDivElement>(null);
  useExitAnimation(open, rootRef);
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

  useSwipeClose(panelRef, () => void requestClose(), open);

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
    <div ref={rootRef} data-filter-presentation={presentation} className={cn("print-hide fixed inset-x-0 top-0 z-50 h-[100dvh] animate-in fade-in", presentation === "popover" && "lg:animate-none", className)}>
      <div aria-hidden="true" onClick={() => void requestClose()} className={cn("absolute inset-0 bg-black/40", presentation !== "dialog" && presentation !== "drawer" && "lg:bg-transparent")} />
      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={subtitle ? `${titleId}-sub` : undefined}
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
        className={cn("absolute inset-x-[var(--gutter)] bottom-[max(8px,env(safe-area-inset-bottom))] flex max-h-[calc(100%-max(8px,env(safe-area-inset-bottom))-max(8px,env(safe-area-inset-top)))] flex-col rounded-[28px] bg-background shadow-xl outline-none lg:left-auto lg:right-[var(--filter-right)] lg:top-[var(--filter-top)] lg:bottom-[var(--filter-bottom)] lg:max-h-[var(--filter-height)] lg:w-[380px] lg:rounded-[20px] lg:border", presentation === "popover" && "lg:w-[400px] lg:rounded-2xl",
          "duration-200 max-lg:animate-in max-lg:slide-in-from-bottom",
          // Ngăn kéo nhập liệu / xem chi tiết: cùng chỗ đứng, cỡ và hiệu ứng với SidePanel.
          presentation === "drawer" && cn("lg:bottom-2 lg:right-[14px] lg:top-2 lg:max-h-none lg:rounded-[28px] lg:border-0 lg:slide-in-from-right", DRAWER_WIDTH, "lg:animate-in"),
          presentation === "dialog" &&
          "lg:left-1/2 lg:right-auto lg:top-1/2 lg:bottom-auto lg:max-h-[calc(100%-48px)] lg:w-[420px] lg:-translate-x-1/2 lg:-translate-y-1/2")}
        style={{
          "--filter-top": "72px",
          "--filter-bottom": "auto",
          "--filter-right": "14px",
          "--filter-height": "calc(100% - 80px)",
        } as CSSProperties}
      >
        {presentation !== "dialog" && <div aria-hidden="true" className="mx-auto mt-2 h-1 w-9 shrink-0 rounded-full bg-muted-foreground/35 lg:hidden" />}
        <SheetHeader titleId={titleId} title={heading} subtitleId={`${titleId}-sub`} subtitle={subtitle} onClose={() => void requestClose()} />
        <ActionArea>
          <InSidePanelContext.Provider value>
          <div data-filter-body className={cn(
            "flex min-h-0 flex-auto flex-col space-y-3 overflow-y-auto overscroll-contain px-[var(--sheet-x)] pt-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&>*]:shrink-0 [&>form]:flex [&>form]:flex-[1_0_auto] [&>form]:flex-col",
            noFooter ? "mb-3.5" : "pb-3",
            // Form có hàng nút: hàng nút là chân ngăn, dính sát đáy.
            "[&:has(.panel-action-bar)]:mb-0 [&:has(.panel-action-bar)]:pb-0",
          )}>
            {children}
          </div>
          </InSidePanelContext.Provider>
          {noFooter ? null : footer ? (
            <footer className={SHEET_FOOTER_CLASS}>
              {typeof footer === "function" ? footer(() => void requestClose()) : footer}
            </footer>
          ) : (
            <footer className={cn(SHEET_FOOTER_CLASS, presentation === "popover" && "lg:hidden")}>
            {onReset && (
                <Button type="button" variant="outline" onClick={onReset}>
                  <IconUndo className="size-[18px]" />
                  {t`Đặt lại`}
                </Button>
              )}
              <Button type="button" onClick={() => void requestClose()}>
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
