import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";

import { useQuery } from "@tanstack/react-query";

import { IconCheck, IconX } from "@/components/icons";
import { PopupFrame } from "@/components/PopupFrame";
import { Button } from "@/components/ui/button";
import { isMascotEnabled } from "@/lib/queries/platformSettings";
import { useMascotTip } from "@/hooks/useMascotTip";
import type { Tip, TipContext } from "@/lib/tipCatalogue";
import { cn } from "@/lib/utils";

import { t } from "@lingui/core/macro";
const AUTO_HIDE_MS = 5000;

/**
 * Routes mà linh vật KHÔNG xuất hiện — các trang công khai / pre-auth
 * hoặc share-view chỉ-đọc.
 */
const HIDE_ON_ROUTES = ["/login", "/signup", "/lien-he", "/changelog"];

function isHiddenRoute(pathname: string): boolean {
  return (
    HIDE_ON_ROUTES.some(
      (p) => pathname === p || pathname.startsWith(`${p}/`),
    ) ||
    pathname.startsWith("/share/") ||
    pathname.startsWith("/inlaws/confirm/")
  );
}

// ─── Draggable position state ────────────────────────────────────────
//
// Floating button có thể kéo BẤT KỲ ĐÂU và GIỮ NGUYÊN vị trí khi thả
// — không snap sang mép. Persist localStorage qua reload.
//
// Clamp x/y vào viewport để khi resize / xoay máy không bay ra ngoài.

const STORAGE_KEY = "mascot:position";
const BUTTON_SIZE = 48; // h-12 w-12
const EDGE_MARGIN = 12; // 0.75rem — lề tối thiểu cách viewport edge
const DRAG_THRESHOLD = 5; // px movement = drag, không phải click

interface MascotPosition {
  x: number; // px from left of viewport
  y: number; // px from top of viewport
}

function clamp(pos: MascotPosition): MascotPosition {
  if (typeof window === "undefined") return pos;
  const maxX = window.innerWidth - BUTTON_SIZE - EDGE_MARGIN;
  const maxY = window.innerHeight - BUTTON_SIZE - EDGE_MARGIN;
  return {
    x: Math.max(EDGE_MARGIN, Math.min(pos.x, maxX)),
    y: Math.max(EDGE_MARGIN, Math.min(pos.y, maxY)),
  };
}

function defaultPosition(): MascotPosition {
  // Đáy phải, phía trên thanh điều hướng và các nút nổi.
  if (typeof window === "undefined") return { x: 600, y: 600 };
  const isMobile = window.innerWidth < 1024;
  const bottomOffset = isMobile ? 148 : 96;
  return clamp({
    x: window.innerWidth - BUTTON_SIZE - (isMobile ? EDGE_MARGIN : 24),
    y: window.innerHeight - BUTTON_SIZE - bottomOffset,
  });
}

function loadPosition(): MascotPosition {
  if (typeof window === "undefined") return defaultPosition();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultPosition();
    const parsed = JSON.parse(raw) as Partial<MascotPosition> & {
      // Backward-compat: position cũ dùng {side, top} — drop nó.
      side?: string;
      top?: number;
    };
    if (typeof parsed.x !== "number" || typeof parsed.y !== "number") {
      return defaultPosition();
    }
    return clamp({ x: parsed.x, y: parsed.y });
  } catch {
    return defaultPosition();
  }
}

function savePosition(pos: MascotPosition): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(pos));
  } catch {
    // localStorage có thể disabled — không sao, mất state khi reload.
  }
}

export function MascotTip() {
  const { tip, cycle, muted } = useMascotTip();
  // Công tắc của quản trị nền tảng. Mặc định BẬT, và trong lúc chờ tải
  // cũng coi như bật — nếu không thì mỗi lần mở app linh vật lại nhấp
  // nháy hiện rồi biến mất.
  const { data: mascotOn = true } = useQuery({
    queryKey: ["mascot-enabled"],
    queryFn: () => isMascotEnabled(),
    staleTime: 5 * 60_000,
    retry: false,
  });
  const { pathname } = useLocation();
  const [showBubble, setShowBubble] = useState(false);
  const hideTimerRef = useRef<number | null>(null);

  // Position state.
  const [position, setPosition] = useState<MascotPosition>(loadPosition);
  // Khi đang drag, render style trực tiếp qua dragPos (không snap).
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  // Track xem có phải drag thực sự không (> threshold) để phân biệt click.
  const dragInfoRef = useRef<{
    startX: number;
    startY: number;
    offsetX: number;
    offsetY: number;
    moved: boolean;
  } | null>(null);

  function startAutoHide() {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
    }
    hideTimerRef.current = window.setTimeout(() => {
      setShowBubble(false);
      hideTimerRef.current = null;
    }, AUTO_HIDE_MS);
  }

  function clearAutoHide() {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }

  useEffect(() => {
    if (!tip) return;
    setShowBubble(true);
    startAutoHide();
    return () => clearAutoHide();
  }, [tip]);

  // Re-clamp position khi viewport resize (xoay máy, mở keyboard…).
  useEffect(() => {
    function onResize() {
      // Đọc lại chỗ đã lưu (hoặc mặc định): thu cửa sổ rồi mở to lại thì linh vật về chỗ cũ, không kẹt ở mép trên.
      setPosition(loadPosition());
    }
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // ─── Drag handlers ─────────────────────────────────────────────

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    // Ignore right-click + middle-click.
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const target = e.currentTarget as HTMLButtonElement;
    const rect = target.getBoundingClientRect();
    dragInfoRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      // Offset từ pointer tới góc top-left của button — giữ pointer
      // "dính" cùng điểm trên button khi drag.
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
      moved: false,
    };
    // Capture pointer để nhận move/up events kể cả khi ra ngoài button.
    target.setPointerCapture(e.pointerId);
  }, []);

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    const info = dragInfoRef.current;
    if (!info) return;
    const dx = e.clientX - info.startX;
    const dy = e.clientY - info.startY;
    if (!info.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    info.moved = true;
    setDragPos({
      x: e.clientX - info.offsetX,
      y: e.clientY - info.offsetY,
    });
  }, []);

  const onPointerUp = useCallback(
    (e: React.PointerEvent) => {
      const info = dragInfoRef.current;
      if (!info) return;
      dragInfoRef.current = null;
      try {
        (e.currentTarget as HTMLButtonElement).releasePointerCapture(
          e.pointerId,
        );
      } catch {
        // Ignore — capture có thể đã release.
      }

      if (!info.moved) {
        // Click thực sự — chạy click handler.
        setDragPos(null);
        handleMascotClick();
        return;
      }

      // Drag end — giữ nguyên vị trí thả, chỉ clamp vào viewport.
      const finalX = e.clientX - info.offsetX;
      const finalY = e.clientY - info.offsetY;
      const next = clamp({ x: finalX, y: finalY });
      setPosition(next);
      setDragPos(null);
      savePosition(next);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tip, showBubble],
  );

  if (!mascotOn) return null;
  if (muted) return null;
  if (isHiddenRoute(pathname)) return null;

  const hasTip = tip !== null;

  function handleMascotClick() {
    clearAutoHide();
    if (showBubble) {
      cycle();
      return;
    }
    if (tip) {
      setShowBubble(true);
      startAutoHide();
      return;
    }
    const next = cycle();
    if (next) {
      setShowBubble(true);
    }
  }

  function onCloseBubble() {
    clearAutoHide();
    setShowBubble(false);
  }

  // Compute style: dùng left/top trực tiếp (không snap edge).
  const activeX = dragPos ? dragPos.x : position.x;
  const activeY = dragPos ? dragPos.y : position.y;
  const buttonStyle: React.CSSProperties = {
    left: activeX,
    top: activeY,
    right: "auto",
    bottom: "auto",
  };

  const viewportWidth = typeof window === "undefined" ? 360 : window.innerWidth;
  const viewportHeight = typeof window === "undefined" ? 780 : window.innerHeight;
  const desktop = viewportWidth >= 1024;
  const gap = 8;
  const onRight = activeX + BUTTON_SIZE / 2 > viewportWidth / 2;
  const room = onRight
    ? activeX - gap - EDGE_MARGIN
    : viewportWidth - activeX - BUTTON_SIZE - gap - EDGE_MARGIN;
  const beside = room >= 250;
  const upper = activeY + BUTTON_SIZE / 2 < viewportHeight / 2;
  const bubbleStyle: React.CSSProperties = {
    width: Math.min(desktop ? 288 : 250, beside ? room : viewportWidth - 2 * EDGE_MARGIN),
    left: onRight ? undefined : beside ? activeX + BUTTON_SIZE + gap : EDGE_MARGIN,
    right: onRight ? beside ? viewportWidth - activeX + gap : EDGE_MARGIN : undefined,
    // Bong bóng bám linh vật: ở nửa trên thì mọc xuống, ở nửa dưới thì mọc lên. Đủ chỗ bên cạnh thì canh ngang mép.
    top: upper ? activeY + (beside ? 0 : BUTTON_SIZE + gap) : undefined,
    bottom: upper ? undefined : viewportHeight - activeY - (beside ? BUTTON_SIZE : -gap),
    maxHeight: "calc(50dvh - 12px)",
  };

  return (
    <>
      <button
        type="button"
        onClick={(event) => {
          if (event.detail === 0) handleMascotClick();
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        aria-label={hasTip ? t`Có gợi ý mới — bấm để xem` : t`Linh vật`}
        title={hasTip ? t`Có gợi ý mới` : t`Linh vật (kéo để di chuyển)`}
        style={buttonStyle}
        className={cn(
          "mascot-icon",
          hasTip && !showBubble && "mascot-has-tip",
          "fixed z-50",
          dragPos ? "cursor-grabbing" : "cursor-grab",
          // 48px tròn — vừa to để dễ chạm, không quá to thành CTA.
          "h-12 w-12 p-1.5 inline-flex items-center justify-center rounded-full",
          "border bg-card shadow-md hover:bg-hover",
          "overflow-hidden touch-none select-none",
        )}
      >
        <img
          src="/mascot/dragon.svg"
          alt=""
          aria-hidden="true"
          className={cn(
            "mascot-emoji",
            "h-full w-full object-contain pointer-events-none select-none",
          )}
          draggable={false}
        />
      </button>

      {tip && showBubble && !dragPos && (
        <PopupFrame
          asChild
          className="fixed z-50 overflow-y-auto rounded-[20px] border border-border bg-card p-3 shadow-[0_12px_30px_rgba(0,0,0,.24)]"
        >
          <div
            role="dialog"
            aria-label={tip.title}
            onMouseEnter={clearAutoHide}
            onMouseLeave={startAutoHide}
            onFocus={clearAutoHide}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) startAutoHide();
            }}
            style={bubbleStyle}
          >
            <div className="flex items-start gap-1">
              <h3 className="min-w-0 flex-1 font-sans text-[16px] font-bold leading-[1.4] tracking-normal">{tip.title}</h3>
              <button
                type="button"
                onClick={onCloseBubble}
                aria-label={t`Đóng`}
                className="-mr-1.5 -mt-1.5 grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-hover hover:text-foreground"
              >
                <IconX className="size-5" />
              </button>
            </div>
            <p className="mt-1 text-[15px] leading-[1.45] text-muted-foreground">{tip.body}</p>
            <TipActions tip={tip} onClose={onCloseBubble} />
          </div>
        </PopupFrame>
      )}
    </>
  );
}

function TipActions({ tip, onClose }: { tip: Tip; onClose: () => void }) {
  const ctx: TipContext = {
    route: window.location.pathname,
    appVersion: typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : "",
    lastSeenVersion: "",
    clanId:
      /^\/clans\/([0-9a-f-]{36})/i.exec(window.location.pathname)?.[1] ?? null,
    sessionAgeMs: 0,
    seenCount: 0,
  };
  const action = tip.action?.(ctx);

  return (
    <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
      {action && (
        <Button asChild variant="ghost" className="!min-h-9 !px-3 !py-1 !text-[14px]">
          <Link to={action.to} onClick={onClose}>{action.label} →</Link>
        </Button>
      )}
      {/* Nút trong bong bóng gợi ý nhỏ hơn nút form (36px thay vì 44px). */}
      <Button type="button" onClick={onClose} className="!min-h-9 !px-3 !py-1 whitespace-nowrap !text-[14px]">
        <IconCheck className="size-4" />
        {t`Đã hiểu`}
      </Button>
    </div>
  );
}
