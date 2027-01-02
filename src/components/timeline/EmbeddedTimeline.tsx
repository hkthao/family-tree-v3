import { useLayoutEffect, useRef, useState, type ComponentProps } from "react";

import { PagerArrow } from "@/components/Pagination";
import { TimelinePoster } from "@/components/timeline/TimelinePoster";
import { useMediaQuery } from "@/hooks/useMediaQuery";

import { t } from "@lingui/core/macro";

const SMALL = "relative size-8 before:absolute before:-inset-1.5 lg:before:inset-y-[-6px] lg:before:inset-x-0";

/**
 * Dòng thời gian đặt TRONG THẺ (Tổng quan, trang một người): một kiểu duy nhất, sửa ở đây là đổi cả hai.
 * Dài thì đi từng mốc bằng hai nút: máy tính cuộn dải ngang tới mốc đó, điện thoại mỗi lần chỉ hiện một mốc.
 */
export function EmbeddedTimeline(
  props: Omit<ComponentProps<typeof TimelinePoster>, "layout" | "compact" | "iconFrames" | "plain" | "themeId">,
) {
  // Điện thoại: poster ngang rộng hơn màn hình, không đọc được — xếp dọc.
  const wide = useMediaQuery("(min-width: 640px)");
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const [overflow, setOverflow] = useState(false);
  const count = props.items.length;
  const index = Math.min(at, Math.max(count - 1, 0));

  // Máy tính: mọi mốc đã nằm vừa khung thì không cần nút.
  useLayoutEffect(() => {
    const strip = box.current?.querySelector<HTMLElement>(".overflow-x-auto");
    if (!wide || !strip) return;
    const check = () => setOverflow(strip.scrollWidth > strip.clientWidth + 1);
    check();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(check);
    ro.observe(strip);
    return () => ro.disconnect();
  }, [wide, count]);

  const go = (next: number) => {
    setAt(next);
    const strip = box.current?.querySelector<HTMLElement>(".overflow-x-auto");
    const stop = box.current?.querySelectorAll<HTMLElement>("[data-tl-stop]")[next];
    if (!wide || !strip || !stop) return;
    // Mốc được chọn đứng đầu khung.
    const left = strip.scrollLeft + stop.getBoundingClientRect().left - strip.getBoundingClientRect().left;
    strip.scrollTo({ left, behavior: "smooth" });
  };

  const pager = count > 1 && (!wide || overflow);

  return (
    <div ref={box} className={pager ? "relative [&>div:first-child]:pb-11" : "relative"}>
      <TimelinePoster
        {...props}
        items={wide ? props.items : props.items.slice(index, index + 1)}
        layout={wide ? "horizontal" : "vertical"}
        compact={wide}
        plain
        // Luôn theo màu sáng / tối của app, không dùng bảng màu poster.
        themeId="theo-app"
        iconFrames={!wide}
      />
      {/* Cùng kiểu thanh phân trang, cỡ nhỏ, nổi ở góc dưới phải; mũi tên 32px, vùng bấm nới ra 44px. */}
      {pager && (
        <nav
          aria-label={t`Chuyển mốc`}
          className="absolute bottom-2 right-2 z-20 flex items-center rounded-full border bg-card p-0.5 text-muted-foreground shadow-[0_2px_8px_rgba(44,26,17,.18)] lg:rounded-lg lg:border-0 lg:p-0"
        >
          <PagerArrow back className={`${SMALL} lg:rounded-l-lg`} label={t`Mốc trước`} disabled={index === 0} onClick={() => go(index - 1)} />
          <span
            aria-live="polite"
            className="whitespace-nowrap px-2 text-[13px] tabular-nums lg:flex lg:h-8 lg:items-center lg:border-y lg:bg-card"
          >
            {index + 1} / {count}
          </span>
          <PagerArrow className={`${SMALL} lg:rounded-r-lg`} label={t`Mốc sau`} disabled={index === count - 1} onClick={() => go(index + 1)} />
        </nav>
      )}
    </div>
  );
}
