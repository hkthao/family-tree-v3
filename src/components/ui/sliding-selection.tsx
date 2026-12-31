import { useLayoutEffect, useRef } from "react";

import { cn } from "@/lib/utils";

/** Nền trượt dùng chung. Đo lại khi nhãn, số đếm hoặc chiều rộng hàng thay đổi. */
export function SlidingSelection({ soft = false }: { /** Nền đỏ nhạt như thanh tab; mặc định nền thẻ cho nhóm nút chế độ. */ soft?: boolean }) {
  const indicatorRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const indicator = indicatorRef.current;
    const track = indicator?.parentElement;
    if (!indicator || !track) return;

    const update = () => {
      const selected = track.querySelector<HTMLButtonElement>(
        ':scope > button:is([aria-selected="true"], [aria-pressed="true"])',
      );
      indicator.hidden = !selected;
      if (!selected) return;
      indicator.style.width = `${selected.offsetWidth}px`;
      indicator.style.height = `${selected.offsetHeight}px`;
      indicator.style.transform = `translate(${selected.offsetLeft}px, ${selected.offsetTop}px)`;
    };

    update();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(update);
    observer.observe(track);
    for (const button of track.querySelectorAll(":scope > button")) {
      observer.observe(button);
    }
    return () => observer.disconnect();
  });

  return (
    <span
      ref={indicatorRef}
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-auto left-0 top-0 rounded-[inherit] motion-safe:transition-[transform,width,height] motion-safe:duration-200",
        soft ? "bg-soft" : "sliding-thumb bg-card shadow-[0_2px_6px_rgba(44,26,17,.18)]",
      )}
    />
  );
}
