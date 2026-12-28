import type { ReactNode } from "react";

/** Viền ngoài đỏ rượu vang (theo giao diện sáng/tối), đường chỉ và góc vàng kim như thẻ cây. */
const EDGE = "hsl(var(--primary))";
const INNER = "#D4A94A";

/** Góc chữ L vàng — cùng họa tiết "chạm khắc 4 góc" của thẻ trên cây. */
function CornerL({ className, d }: { className: string; d: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 22 22"
      className={`pointer-events-none absolute h-[22px] w-[22px] ${className}`}
    >
      <path
        d={d}
        fill="none"
        stroke={INNER}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Khung bức ảnh ghép — dùng lại ngôn ngữ thẻ của cây gia phả: nền thẻ
 * (`--tree-card-*`, tự đổi theo sáng/tối), viền đỏ rượu vang bo 4px, đường chỉ vàng
 * bên trong và bốn góc chữ L vàng.
 */
export function MosaicFrame({
  children,
  wide = false,
  plain = false,
}: {
  children: ReactNode;
  /** true = rộng hết khung chứa (trang chia sẻ); mặc định giới hạn 5xl và căn giữa (trong app). */
  wide?: boolean;
  /** true = khung trơn theo bản vẽ màn chi tiết (trang chia sẻ vẫn giữ khung trang trí). */
  plain?: boolean;
}) {
  if (plain)
    return (
      <figure className="mx-auto w-full max-w-5xl">
        <div className="rounded-[18px] border bg-card p-2 shadow-sm sm:p-3">{children}</div>
      </figure>
    );
  const card = {
    background: "var(--tree-card-male)",
    color: "var(--tree-card-text)",
    border: `4px solid ${EDGE}`,
    borderRadius: 4,
  } as const;

  return (
    <figure className={wide ? "w-full" : "mx-auto w-full max-w-5xl"}>
      <div className="relative p-5 shadow-md sm:p-7" style={card}>
        {/* Đường chỉ vàng bên trong */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-[8px]"
          style={{
            border: `1.5px solid ${INNER}`,
            opacity: 0.9,
            borderRadius: 2,
          }}
        />
        <CornerL className="left-[7px] top-[7px]" d="M2 14V2H14" />
        <CornerL className="right-[7px] top-[7px]" d="M8 2H20V14" />
        <CornerL className="bottom-[7px] left-[7px]" d="M2 8V20H14" />
        <CornerL className="bottom-[7px] right-[7px]" d="M20 8V20H8" />

        <div className="relative">{children}</div>
      </div>
    </figure>
  );
}
