import { useCallback, useEffect, useLayoutEffect, useRef } from "react";

import { PhotoContent, type PosterMilestone } from "@/components/timeline/TimelinePoster";

/**
 * Dòng thời gian dạng đường uốn (trang chia sẻ): đường cong S nối các con dấu năm, vẽ dần theo cuộn trang với đốm sáng
 * dẫn đầu; mỗi mốc "đóng dấu" và hiện chữ / ảnh khi cuộn tới, xen kẽ trái–phải (một cột trên điện thoại).
 * Chỉ DOM + CSS (`.wt-*` trong index.css), không thư viện; tôn trọng prefers-reduced-motion.
 */
export function WindingTimeline({ items }: { items: PosterMilestone[] }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const len = useRef(0);

  const update = useCallback(() => {
    const root = rootRef.current;
    if (!root || !len.current) return;
    const curve = root.querySelector<HTMLElement>(".wt-curve");
    const svg = curve?.querySelector("svg");
    const draw = root.querySelector<SVGPathElement>(".wt-draw");
    const tip = root.querySelector<HTMLElement>(".wt-tip");
    if (!curve || !svg || !draw || !tip) return;
    // Reduced-motion, hoặc đã cuộn chạm đáy trang (mốc cuối không bao giờ qua được vạch 60%) → coi như đã tới hết.
    const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cr = curve.getBoundingClientRect();
    const mark = window.innerHeight * 0.6;
    const prog = still || atEnd ? 1 : Math.max(0, Math.min(1, (mark - cr.top) / Math.max(1, cr.height)));
    draw.style.strokeDashoffset = String(len.current * (1 - prog));
    const pt = draw.getPointAtLength(len.current * prog);
    tip.style.transform = `translate(${pt.x}px, ${pt.y}px)`;
    tip.style.opacity = !still && !atEnd && prog > 0 && prog < 1 ? "1" : "0";
    root.querySelectorAll<HTMLElement>(".wt-row").forEach((r) => {
      const d = r.querySelector(".wt-dot")?.getBoundingClientRect();
      const on = still || atEnd || (!!d && d.top + d.height / 2 < mark);
      r.classList.toggle("on", on);
    });
  }, []);

  const build = useCallback(() => {
    const root = rootRef.current;
    const curve = root?.querySelector<HTMLElement>(".wt-curve");
    const svg = curve?.querySelector("svg");
    const paths = root?.querySelectorAll<SVGPathElement>(".wt-ghost, .wt-draw");
    const draw = root?.querySelector<SVGPathElement>(".wt-draw");
    if (!root || !curve || !svg || !paths || !draw) return;
    const cr = curve.getBoundingClientRect();
    if (!cr.width || !cr.height) return;
    const pts = [...root.querySelectorAll(".wt-dot")].map((el) => {
      const d = el.getBoundingClientRect();
      return { x: d.left + d.width / 2 - cr.left, y: d.top + d.height / 2 - cr.top };
    });
    if (!pts.length) return;
    const all = [{ x: pts[0].x, y: 0 }, ...pts, { x: pts[pts.length - 1].x, y: cr.height }];
    let d = `M${all[0].x} ${all[0].y}`;
    for (let i = 1; i < all.length; i++) {
      const p = all[i - 1];
      const q = all[i];
      const my = (p.y + q.y) / 2;
      d += ` C${p.x} ${my} ${q.x} ${my} ${q.x} ${q.y}`;
    }
    svg.setAttribute("viewBox", `0 0 ${cr.width} ${cr.height}`);
    paths.forEach((p) => p.setAttribute("d", d));
    len.current = draw.getTotalLength();
    draw.style.strokeDasharray = String(len.current);
    update();
  }, [update]);

  useLayoutEffect(() => {
    build();
  }, [build, items]);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      if (!raf) raf = requestAnimationFrame(() => ((raf = 0), update()));
    };
    window.addEventListener("scroll", tick, { passive: true });
    window.addEventListener("resize", build);
    // Ảnh tải xong làm đổi chiều cao hàng → dựng lại đường.
    const ro = typeof ResizeObserver !== "undefined" && rootRef.current ? new ResizeObserver(build) : null;
    if (ro && rootRef.current) ro.observe(rootRef.current);
    return () => {
      window.removeEventListener("scroll", tick);
      window.removeEventListener("resize", build);
      ro?.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [build, update]);

  return (
    <div ref={rootRef} className="wt">
      <div className="wt-curve" aria-hidden="true">
        <svg preserveAspectRatio="none">
          <path className="wt-ghost" />
          <path className="wt-draw" />
        </svg>
        <span className="wt-tip" />
      </div>
      <ol className="wt-list">
        {items.map(({ c, photoUrl }) => (
          <li key={c.key} className="wt-row">
            <div className="wt-media">
              <span className="wt-halo" aria-hidden="true" />
              <div className="wt-frame">
                <PhotoContent c={c} photoUrl={photoUrl} />
              </div>
            </div>
            <div className="wt-axis" aria-hidden="true">
              <span className="wt-dot">
                <span className="wt-seal">{c.year}</span>
              </span>
            </div>
            <div className="wt-body">
              {c.era && <span className="wt-era">{c.era}</span>}
              <h3 className="clan-name">{c.title}</h3>
              <span className="wt-flourish" aria-hidden="true" />
              {c.body && <p>{c.body}</p>}
              {c.context && c.context.title && (
                <p className="wt-context">
                  <b>{c.context.title}</b>
                  {c.context.bullets.length > 0 && <span> — {c.context.bullets.join("; ")}</span>}
                </p>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
