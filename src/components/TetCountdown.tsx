import { useEffect, useState } from "react";

import { currentLocale } from "@/lib/i18n";
import { nextTetStart, splitCountdown } from "@/lib/season";
import { useActiveTheme } from "@/lib/themes/runtime";
import { cn } from "@/lib/utils";

import { t } from "@lingui/core/macro";

const pad = (n: number) => String(n).padStart(2, "0");

// Chữ số kiểu đồng hồ điện tử (LED 7 đoạn) vẽ bằng SVG: không phụ thuộc font, ô cố định kích thước.
// Hệ toạ độ 10 × 18, mỗi đoạn là một hình lục giác dẹt.
const SEG_POINTS: Record<string, string> = {
  a: "1.4,1 2.4,0 7.6,0 8.6,1 7.6,2 2.4,2",
  b: "9,0.9 10,1.9 10,8.1 9,9.1 8,8.1 8,1.9",
  c: "9,8.9 10,9.9 10,16.1 9,17.1 8,16.1 8,9.9",
  d: "1.4,17 2.4,16 7.6,16 8.6,17 7.6,18 2.4,18",
  e: "1,8.9 2,9.9 2,16.1 1,17.1 0,16.1 0,9.9",
  f: "1,0.9 2,1.9 2,8.1 1,9.1 0,8.1 0,1.9",
  g: "1.4,9 2.4,8 7.6,8 8.6,9 7.6,10 2.4,10",
};
const DIGIT_SEGMENTS: Record<string, string> = {
  "0": "abcdef",
  "1": "bc",
  "2": "abdeg",
  "3": "abcdg",
  "4": "bcfg",
  "5": "acdfg",
  "6": "acdefg",
  "7": "abc",
  "8": "abcdefg",
  "9": "abcdfg",
};

function LedDigit({ ch, height }: { ch: string; height: number }) {
  const on = DIGIT_SEGMENTS[ch] ?? "";
  return (
    <svg
      viewBox="0 0 10 18"
      height={height}
      width={(height * 10) / 18}
      aria-hidden="true"
      style={{ overflow: "visible" }}
    >
      {/* Chỉ vẽ đoạn đang sáng: bỏ các nét mờ của đoạn tắt cho số dễ đọc. */}
      {Object.entries(SEG_POINTS)
        .filter(([k]) => on.includes(k))
        .map(([k, pts]) => (
          <polygon
            key={k}
            points={pts}
            fill="#ffd978"
            style={{ filter: "drop-shadow(0 0 2px rgba(255,217,120,.85))" }}
          />
        ))}
    </svg>
  );
}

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
  // Chủ đề có thể đặt đích đếm ngược riêng (vd. Giao thừa: countdown.target = "2027-02-06T00:00:00+07:00"); không có thì tới mùng 1 Tết sắp tới.
  const cd = useActiveTheme()?.countdown as
    { target?: string; label_vi?: string; label_en?: string } | undefined;
  const themed = cd?.target ? new Date(cd.target) : null;
  const target =
    themed && !Number.isNaN(themed.getTime()) && themed > now
      ? themed
      : nextTetStart(now);
  const themedLabel = currentLocale() === "en" ? cd?.label_en : cd?.label_vi;
  if (label === undefined && themed && target === themed && themedLabel)
    label = themedLabel;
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
  const dh = sm ? 28 : 44; // chiều cao một chữ số (px)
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
                className="flex flex-col justify-center"
                style={{ height: dh + (sm ? 16 : 22), gap: sm ? 7 : 11 }}
              >
                <i
                  className="block rounded-full bg-[#ffd978]"
                  style={{
                    width: sm ? 3 : 5,
                    height: sm ? 3 : 5,
                    boxShadow: "0 0 6px rgba(255,217,120,.8)",
                  }}
                />
                <i
                  className="block rounded-full bg-[#ffd978]"
                  style={{
                    width: sm ? 3 : 5,
                    height: sm ? 3 : 5,
                    boxShadow: "0 0 6px rgba(255,217,120,.8)",
                  }}
                />
              </span>
            )}
            <div className="text-center">
              <div
                className="box-border flex items-center justify-center rounded-[10px] border border-[#c8962e]"
                style={{
                  gap: sm ? 4 : 6,
                  padding: sm ? "8px 8px" : "11px 12px",
                  background: "linear-gradient(180deg,#1a0a0b,#2a0f12)",
                  boxShadow:
                    "inset 0 0 14px rgba(200,150,46,.25),0 0 18px rgba(231,200,115,.18)",
                }}
              >
                {pad(c.v)
                  .split("")
                  .map((ch, k) => (
                    <LedDigit key={k} ch={ch} height={dh} />
                  ))}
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
