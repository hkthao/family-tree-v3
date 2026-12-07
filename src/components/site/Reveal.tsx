import {
  Fragment,
  createElement,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

/**
 * Hiệu ứng "hiện chữ / hiện khối khi cuộn tới" của trang chia sẻ (theo trang mẫu phohe.vn: `home-word` + `home-reveal`).
 * Chỉ CSS (`.rv-*` trong index.css) + một IntersectionObserver; không thư viện. Máy bật "giảm chuyển động", trình duyệt
 * không có IntersectionObserver, hoặc lỗi → nội dung hiện ngay (không bao giờ bị ẩn mãi).
 */
export function useInView<T extends Element>(once = true) {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const still =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still || typeof IntersectionObserver === "undefined") {
      setSeen(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            setSeen(true);
            if (once) io.disconnect();
          } else if (!once) setSeen(false);
        }
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.05 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [once]);
  return [ref, seen] as const;
}

type Tag = "h1" | "h2" | "h3";

/** Tiêu đề: từng chữ hiện mờ nhoè + trồi lên lần lượt khi cuộn tới; gạch chân (nếu có `site-heading`) vẽ ra theo sau. */
export function RevealHeading({
  as = "h2",
  className,
  children,
}: {
  as?: Tag;
  className?: string;
  children: string;
}) {
  const [ref, seen] = useInView<HTMLHeadingElement>();
  const words = children.split(/\s+/).filter(Boolean);
  return createElement(
    as,
    { ref, className, "data-in": seen ? "" : undefined },
    // Bản chữ đầy đủ cho trình đọc màn hình / tìm kiếm; các span từng chữ chỉ để vẽ hiệu ứng nên ẩn khỏi cây truy cập.
    <span key="sr" className="sr-only">
      {children}
    </span>,
    ...words.map((w, i) => (
      <Fragment key={i}>
        <span
          aria-hidden="true"
          className="rv-word"
          style={{ "--i": Math.min(i, 14) } as CSSProperties}
        >
          {w}
        </span>
        {/* Khoảng trắng nằm NGOÀI span inline-block (trong đó nó bị nuốt mất). */}
        {i < words.length - 1 ? " " : null}
      </Fragment>
    )),
  );
}

/** Khối: các phần tử con hiện dần (mờ → rõ, trồi lên) lần lượt khi cuộn tới. */
export function Reveal({
  as = "div",
  className,
  children,
}: {
  as?: "div" | "section" | "ol" | "ul" | "dl";
  className?: string;
  children: ReactNode;
}) {
  const [ref, seen] = useInView<HTMLElement>();
  return createElement(
    as,
    { ref, className: ["rv", className].filter(Boolean).join(" "), "data-in": seen ? "" : undefined },
    children,
  );
}
