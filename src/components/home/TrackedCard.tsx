/**
 * Đo thẻ ở trang Tổng quan (Umami): `home_card_view` khi thẻ hiện đủ rõ trong 1 giây (mỗi phiên một lần),
 * `home_card_click` khi bấm nút / link trong thẻ. Chỉ gửi tên thẻ và loại thiết bị.
 */
import { useEffect, useRef, type ReactNode } from "react";

import { track } from "@/lib/analytics";

const seen = new Set<string>();
const VIEW_MS = 1000;

const device = () => (window.matchMedia?.("(max-width: 767px)").matches ? "mobile" : "desktop");

/** Chỉ cho test. */
export const __resetSeenCards = () => seen.clear();

export function TrackedCard({ card, children }: { card: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || seen.has(card) || typeof IntersectionObserver === "undefined") return;
    let timer = 0;
    const io = new IntersectionObserver(
      ([e]) => {
        // Thẻ cao hơn màn hình không bao giờ lộ đủ một nửa: khi đó lấy một nửa màn hình làm mốc.
        const need = Math.min(e.boundingClientRect.height, window.innerHeight) / 2;
        const visible = e.isIntersecting && need > 0 && e.intersectionRect.height >= need;
        if (visible && !timer) {
          timer = window.setTimeout(() => {
            seen.add(card);
            track("home_card_view", { card, device: device() });
            io.disconnect();
          }, VIEW_MS);
        } else if (!visible && timer) {
          window.clearTimeout(timer);
          timer = 0;
        }
      },
      { threshold: [0, 0.1, 0.25, 0.5, 0.75, 1] },
    );
    io.observe(el);
    return () => {
      window.clearTimeout(timer);
      io.disconnect();
    };
  }, [card]);

  return (
    <div
      ref={ref}
      data-home-card={card}
      className="space-y-3 empty:hidden"
      onClickCapture={(e) => {
        if ((e.target as Element).closest("a,button")) track("home_card_click", { card, device: device() });
      }}
    >
      {children}
    </div>
  );
}
