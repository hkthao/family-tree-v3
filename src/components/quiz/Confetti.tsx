import { useMemo } from "react";

const COLORS = ["#c48945", "#a74f47", "#788765", "#dfbd82"];

export function Confetti({ count = 60 }: { count?: number }) {
  const bits = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        left: `${Math.random() * 100}%`,
        background: COLORS[i % COLORS.length],
        animationDuration: `${1.4 + Math.random() * 1.6}s`,
        animationDelay: `${Math.random() * 0.4}s`,
        "--dx": `${(Math.random() - 0.5) * 160}px`,
      })),
    [count],
  );
  return (
    <div className="qz-confetti" aria-hidden>
      {bits.map((style, i) => (
        <i key={i} style={style as React.CSSProperties} />
      ))}
    </div>
  );
}
