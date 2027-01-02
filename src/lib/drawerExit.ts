import { useLayoutEffect, type RefObject } from "react";

/** Bề rộng ngăn kéo trên máy tính — một cỡ cho cả app (docs/design-language.md, mục "Độ rộng ngăn kéo"). */
export const DRAWER_WIDTH = "lg:w-[max(32rem,45vw)]";

const EXIT_MS = 200;

/**
 * Hiệu ứng tắt cho ngăn kéo. Nhiều nơi đóng bằng cách gỡ thẳng component (Huỷ, lưu xong, đổi URL, nút Back) nên
 * không kịp chạy hiệu ứng: giữ một bản sao tĩnh của ngăn kéo, cho nó trượt ra rồi bỏ.
 * Đã tự chạy hiệu ứng đóng (`data-closing`) thì thôi. Môi trường không có Web Animations (jsdom) thì bỏ qua.
 */
export function useExitAnimation(open: boolean, rootRef: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    if (!open) return;
    const root = rootRef.current;
    return () => {
      if (!root || root.dataset.closing || typeof root.animate !== "function") return;
      if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
      const ghost = root.cloneNode(true) as HTMLElement;
      // StrictMode chạy cleanup cả khi chưa gỡ: chỉ dựng bản sao khi nút thật đã rời trang.
      queueMicrotask(() => {
        // Có ngăn khác mở thay (xem → sửa) thì nó tự có nền mờ: thêm bản sao chỉ làm nền đậm nhạt giật cục.
        if (root.isConnected || document.querySelector('aside[role="dialog"]')) return;
        ghost.setAttribute("aria-hidden", "true");
        ghost.setAttribute("inert", "");
        ghost.style.pointerEvents = "none";
        ghost.querySelectorAll("[id], [role], [data-testid]").forEach((el) => {
          el.removeAttribute("id");
          el.removeAttribute("role");
          el.removeAttribute("data-testid");
        });
        // Bản sao mang theo lớp animate-in: phải tắt, không thì nó chạy lại hiệu ứng MỞ (nền chớp từ trong suốt).
        const panel = ghost.querySelector("aside");
        for (const el of [ghost, panel]) if (el) el.style.animation = "none";
        document.body.appendChild(ghost);
        const away = window.matchMedia?.("(min-width: 1024px)").matches ? "translateX(110%)" : "translateY(110%)";
        const timing: KeyframeAnimationOptions = { duration: EXIT_MS, easing: "ease-in", fill: "forwards" };
        // Máy tính: hộp nổi cạnh nút / hộp giữa màn chỉ mờ đi, không trượt.
        const floating = window.matchMedia?.("(min-width: 1024px)").matches && ["anchored", "popover", "dialog"].includes(ghost.dataset.filterPresentation ?? "");
        // Đang vuốt dở thì trượt tiếp từ chỗ ngón tay, không giật về vị trí đầu.
        if (!floating) panel?.animate([{ transform: panel.style.transform || "none" }, { transform: away }], timing);
        ghost.animate([{ opacity: 1 }, { opacity: 0 }], timing);
        window.setTimeout(() => ghost.remove(), EXIT_MS);
      });
    };
  }, [open, rootRef]);
}
