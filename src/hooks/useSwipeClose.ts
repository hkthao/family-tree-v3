import { useEffect, useRef, type RefObject } from "react";

/** Kéo quá ngần này, hoặc vuốt nhanh, thì đóng. */
const CLOSE_AT = 120;
const FLICK = 0.5; // px mỗi mili giây
const SLOP = 6;

/** Chỉ kéo khi mọi vùng cuộn dưới ngón tay đang ở trên cùng, và không đè lên thứ tự nó có thao tác kéo. */
function canDrag(target: Element, sheet: Element, direction: "down" | "left") {
  if (target.closest('input[type="range"], canvas, .leaflet-container, [data-no-swipe]')) return false;
  if (direction === "left") return true;
  for (let el: Element | null = target; el && el !== sheet; el = el.parentElement) {
    if (el.scrollTop > 0) return false;
  }
  return true;
}

/**
 * Vuốt để đóng, như iOS: ngăn kéo đáy vuốt xuống, menu bên trái vuốt sang trái.
 * `onSwipe` tự quyết đóng ngay hay hỏi lại; không đóng thì ngăn bật về chỗ cũ.
 * Đang kéo dở rồi đóng thì hiệu ứng đóng chạy tiếp từ chỗ ngón tay thả.
 */
export function useSwipeClose(ref: RefObject<HTMLElement | null>, onSwipe: () => void, active: boolean, direction: "down" | "left" = "down") {
  const latest = useRef(onSwipe);
  latest.current = onSwipe;

  useEffect(() => {
    const sheet = ref.current;
    if (!active || !sheet) return;
    let start: { x: number; y: number; at: number } | null = null;
    let pulled = 0;
    let dragging = false;
    let timer = 0;

    const settle = () => {
      sheet.style.transition = "transform .25s cubic-bezier(.32, .72, 0, 1)";
      sheet.style.transform = "";
    };
    const down = (event: TouchEvent) => {
      const touch = event.touches[0];
      // Thêm ngón thứ hai khi đang kéo thì bỏ, trả ngăn về chỗ cũ.
      if (dragging) settle();
      // Từ lg trở lên ngăn đứng bên phải: không có gì để vuốt xuống.
      const ok = event.touches.length === 1 && !window.matchMedia?.("(min-width: 1024px)").matches
        && canDrag(event.target as Element, sheet, direction);
      start = ok ? { x: touch.clientX, y: touch.clientY, at: event.timeStamp } : null;
      pulled = 0;
      dragging = false;
    };
    const move = (event: TouchEvent) => {
      if (!start) return;
      const x = event.touches[0].clientX - start.x;
      const y = event.touches[0].clientY - start.y;
      const along = direction === "down" ? y : -x;
      const across = direction === "down" ? x : y;
      if (!dragging) {
        // Run tay vài px chưa tính là vuốt, kẻo khoá mất cuộn.
        if (Math.abs(along) < SLOP && Math.abs(across) < SLOP) return;
        if (along <= 0 || Math.abs(across) > along) {
          start = null;
          return;
        }
        dragging = true;
        sheet.style.transition = "none";
      }
      event.preventDefault();
      pulled = Math.max(0, along);
      sheet.style.transform = direction === "down" ? `translateY(${pulled}px)` : `translateX(${-pulled}px)`;
    };
    const up = (event: TouchEvent) => {
      if (!start || !dragging) return;
      const fast = pulled > 64 && pulled / Math.max(1, event.timeStamp - start.at) > FLICK;
      start = null;
      dragging = false;
      if (event.type === "touchcancel" || (pulled <= CLOSE_AT && !fast)) return settle();
      latest.current();
      // Chờ một nhịp xem ngăn có thật sự đang đóng; còn đứng đó (đang hỏi bỏ thay đổi) thì bật về.
      timer = window.setTimeout(() => {
        if (sheet.isConnected && !sheet.closest("[data-closing]")) settle();
      }, 80);
    };

    sheet.addEventListener("touchstart", down, { passive: true });
    sheet.addEventListener("touchmove", move, { passive: false });
    sheet.addEventListener("touchend", up);
    sheet.addEventListener("touchcancel", up);
    return () => {
      window.clearTimeout(timer);
      sheet.removeEventListener("touchstart", down);
      sheet.removeEventListener("touchmove", move);
      sheet.removeEventListener("touchend", up);
      sheet.removeEventListener("touchcancel", up);
      sheet.style.transition = "";
      sheet.style.transform = "";
    };
  }, [ref, active, direction]);
}
