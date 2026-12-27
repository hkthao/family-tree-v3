import { useCallback, useRef } from "react";

/**
 * Ghi vào `--stage-top` khoảng cách từ đỉnh trang tới khung chính (`[data-stage]`, `.tree-stage-height`) để CSS cho
 * khung cao vừa tới đáy menu trái. Đo thật thay vì trừ số cố định: mỗi màn có số dòng phía trên khác nhau.
 */
export function useStageTop() {
  const cleanup = useRef<(() => void) | null>(null);
  return useCallback((root: HTMLElement | null) => {
    cleanup.current?.();
    cleanup.current = null;
    if (!root || typeof ResizeObserver === "undefined") return;
    let frame = 0;
    const measure = () => {
      const stage = root.querySelector("[data-stage], .tree-stage-height");
      if (!stage) return;
      const top = `${Math.round(stage.getBoundingClientRect().top + window.scrollY)}px`;
      if (root.style.getPropertyValue("--stage-top") !== top) root.style.setProperty("--stage-top", top);
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    const resize = new ResizeObserver(schedule);
    resize.observe(root);
    // Đổi kiểu cây / tải xong phần lười: khung mới xuất hiện mà chiều cao trang có thể không đổi.
    const mutation = new MutationObserver(schedule);
    mutation.observe(root, { childList: true, subtree: true });
    window.addEventListener("resize", schedule);
    schedule();
    cleanup.current = () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      mutation.disconnect();
      window.removeEventListener("resize", schedule);
    };
  }, []);
}
