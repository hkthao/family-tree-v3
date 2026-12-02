import { useEffect, useState } from "react";

import "@fontsource/orbitron/700.css";

import { nextTetStart, splitCountdown } from "@/lib/season";
import { cn } from "@/lib/utils";

import { t } from "@lingui/core/macro";

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Đồng hồ đếm ngược tới Giao thừa (0 giờ mùng 1 Tết): bốn ô NGÀY : GIỜ : PHÚT : GIÂY, số vàng trên nền đỏ sẫm,
 * khớp thiết kế "Giao diện Tết 2027" (trang chủ chia sẻ). Dùng được ở trang công khai lẫn trong app; màu cố định
 * (không theo token sáng/tối) vì luôn đặt trên nền tối hoặc ảnh phủ tối. `size="sm"` cho điện thoại / chỗ hẹp.
 * Hết giờ thì không hiện gì (trang gọi tự đổi sang lời chúc).
 */
export function TetCountdown({
  size = "md",
  label,
  className,
  now: nowProp,
}: {
  size?: "md" | "sm";
  /** Dòng nhãn phía trên; mặc định "Đếm ngược đến Giao thừa". Truyền "" để ẩn. */
  label?: string;
  className?: string;
  /** Chỉ để thử nghiệm: cố định giờ hiện tại (không chạy đồng hồ). */
  now?: Date;
}) {
  const [tick, setTick] = useState(() => new Date());
  useEffect(() => {
    if (nowProp) return;
    const id = window.setInterval(() => setTick(new Date()), 1000);
    return () => window.clearInterval(id);
  }, [nowProp]);
  const now = nowProp ?? tick;
  const target = nextTetStart(now);
  if (!target) return null;
  const ms = target.getTime() - now.getTime();
  if (ms <= 0) return null;
  const p = splitCountdown(ms);
  const cells = [
    { v: p.days, l: t`Ngày` },
    { v: p.hours, l: t`Giờ` },
    { v: p.minutes, l: t`Phút` },
    { v: p.seconds, l: t`Giây` },
  ];
  const sm = size === "sm";
  const heading = label ?? t`Đếm ngược đến Giao thừa`;
  return (
    <div
      role="timer"
      aria-label={`${heading}: ${p.days} ${t`ngày`} ${p.hours} ${t`giờ`} ${p.minutes} ${t`phút`}`}
      className={cn("inline-block", className)}
    >
      {heading && (
        <div
          className={cn(
            "mb-2 font-semibold uppercase text-[#e7c873]",
            sm
              ? "text-[11px] tracking-[0.2em]"
              : "text-[11px] tracking-[0.2em]",
          )}
        >
          {heading}
        </div>
      )}
      <div
        className={cn("inline-flex items-start", sm ? "gap-[5px]" : "gap-2")}
        aria-hidden="true"
      >
        {cells.map((c, i) => (
          <div
            key={c.l}
            className="flex items-start"
            style={{ gap: sm ? 5 : 8 }}
          >
            {i > 0 && (
              <span
                className={cn(
                  "font-[Orbitron,monospace] font-bold leading-none text-[#c8962e] opacity-80",
                  sm ? "pt-2 text-[22px]" : "pt-2.5 text-[34px]",
                )}
              >
                :
              </span>
            )}
            <div className="text-center">
              <div
                className={cn(
                  "box-border flex items-center justify-center rounded-[10px] border border-[#c8962e] text-center font-[Orbitron,monospace] font-bold leading-none tracking-[0.04em] tabular-nums text-[#ffd978]",
                  // Ô vuông cỡ CỐ ĐỊNH: số đổi mỗi giây (1 ↔ 0) không làm ô co giãn. Ngày ≥ 100 thì ô đầu rộng ra một lần.
                  sm
                    ? "h-10 text-[22px] " +
                        (String(c.v).length > 2
                          ? "min-w-[64px] px-2"
                          : "w-[50px]")
                    : "h-[58px] text-[34px] " +
                        (String(c.v).length > 2
                          ? "min-w-[96px] px-3"
                          : "w-[76px]"),
                )}
                style={{
                  background: "linear-gradient(180deg,#1a0a0b,#2a0f12)",
                  boxShadow:
                    "inset 0 0 14px rgba(200,150,46,.25),0 0 18px rgba(231,200,115,.18)",
                  textShadow: "0 0 10px rgba(255,217,120,.7)",
                }}
              >
                {pad(c.v)}
              </div>
              <div
                className={cn(
                  "mt-1.5 font-semibold uppercase text-[#f1e1b4]",
                  sm
                    ? "text-[8px] tracking-[0.14em]"
                    : "text-[10px] tracking-[0.14em]",
                )}
              >
                {c.l}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
