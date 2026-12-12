import { useEffect, useRef, useState } from "react";

import { IconMaximize, IconMinimize } from "@/components/icons";

import { TreeBackdrop } from "@/components/tree/TreeBackdrop";
import { TreeGuide } from "@/components/tree/TreeGuide";
import { useTreeViewPrefs } from "@/lib/tree/viewPrefs";
import type { F3Datum } from "@/lib/familyChartAdapter";
import {
  applyCardColor,
  cardRole,
  readCardColors,
} from "@/lib/tree/cardColors";
import { titleCaseName } from "@/lib/tree/tallCard";

import "family-chart/styles/family-chart.css";

/**
 * Cây cộng đồng vẽ bằng ĐÚNG thư viện family-chart như cây 2D của dòng họ (cùng kiểu thẻ, màu thẻ, đường nối).
 * Phần khởi tạo được sao chép có chủ ý và rút gọn từ pages/clan/Tree.tsx (không import ngược, không sửa file đó),
 * để hai bên đổi độc lập. Cây chỉ vẽ MỘT CỬA SỔ quanh người làm tâm (xem community_window); bấm một thẻ → đổi tâm.
 */
interface F3Like {
  setCardYSpacing: (n: number) => F3Like;
  setCardXSpacing: (n: number) => F3Like;
  setOrientationVertical?: () => F3Like;
  setOrientationHorizontal?: () => F3Like;
  setTransitionTime: (n: number) => F3Like;
  setSingleParentEmptyCard: (b: boolean) => F3Like;
  setCardSvg?: () => F3CardLike;
  updateTree: (o: { initial?: boolean; tree_position?: string }) => void;
  updateMainId?: (id: string) => void;
}
interface ZoomHost extends SVGSVGElement {
  __zoomObj?: unknown;
}
interface F3CardLike {
  setCardDisplay: (l: unknown[]) => F3CardLike;
  setCardDim: (d: Record<string, number>) => F3CardLike;
  setOnCardClick: (
    fn: (e: unknown, d: { data?: { id?: string } }) => void,
  ) => F3CardLike;
  setOnCardUpdate: (
    fn: (this: SVGGElement, d: { data?: F3Datum }) => void,
  ) => F3CardLike;
}

let f3Module: typeof import("family-chart") | null = null;
async function loadF3() {
  if (!f3Module) f3Module = await import("family-chart");
  return f3Module;
}

const CARD_W = 248;
const CARD_H = 64;

export function CommunityChart({
  data,
  focal,
  onPick,
  orientation = "vertical",
}: {
  data: F3Datum[];
  focal: string;
  onPick: (id: string) => void;
  orientation?: "vertical" | "horizontal";
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { backdrop } = useTreeViewPrefs();
  const chartRef = useRef<F3Like | null>(null);
  // Toàn màn hình bằng lớp phủ CSS (không dùng Fullscreen API vì iOS Safari không hỗ trợ) — như cây 2D.
  const [full, setFull] = useState(false);

  useEffect(() => {
    const refit = requestAnimationFrame(() =>
      chartRef.current?.updateTree({ initial: false }),
    );
    if (!full) return () => cancelAnimationFrame(refit);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFull(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(refit);
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [full]);

  // Zoom qua đối tượng d3.zoom mà family-chart giữ trên svg chính (cùng cách với cây 2D).
  async function zoomBy(factor: number) {
    const svg = ref.current?.querySelector<ZoomHost>("svg.main_svg");
    const zoomObj = (svg?.__zoomObj ??
      (svg?.parentElement as ZoomHost | null)?.__zoomObj) as
      { scaleBy: unknown } | undefined;
    if (!svg || !zoomObj) return;
    const { select } = await import("d3-selection");
    await import("d3-transition");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (select(svg as Element) as any)
      .transition()
      .duration(200)
      .call(zoomObj.scaleBy, factor);
  }
  const pickRef = useRef(onPick);
  pickRef.current = onPick;

  useEffect(() => {
    const node = ref.current;
    if (!node || data.length === 0) return;
    let disposed = false;
    let linkObserver: MutationObserver | null = null;
    let linkRaf = 0;

    (async () => {
      const f3 = await loadF3();
      if (disposed) return;
      node.innerHTML = "";
      try {
        const chart = (
          f3 as unknown as {
            createChart: (el: HTMLElement, d: unknown) => F3Like;
          }
        ).createChart(node, data);
        chartRef.current = chart;
        chart.setSingleParentEmptyCard(false);
        const card = chart.setCardSvg?.();
        const colors = readCardColors();

        card
          ?.setCardDisplay([
            // Hàm hiển thị nhận DATUM ngoài {id, data, rels}; các trường nằm ở d.data.
            (d: { data?: Record<string, unknown> }) =>
              titleCaseName(String(d.data?.["full name"] ?? "")),
            (d: { data?: Record<string, unknown> }) => {
              const f = d.data ?? {};
              if (f["is_virtual_root"]) return "Mọi nhánh bắt đầu từ đây";
              const b = (f["birthday"] as string) || "?";
              const dd = (f["death_year"] as string) || "?";
              return `${b} - ${dd}`;
            },
          ])
          .setCardDim({
            w: CARD_W,
            h: CARD_H,
            text_x: 64,
            text_y: 18,
            img_w: 50,
            img_h: 50,
            img_x: 8,
            img_y: 7,
          })
          .setOnCardClick((_e, d) => {
            if (d.data?.id) pickRef.current(d.data.id);
          })
          .setOnCardUpdate(function (d) {
            const fields = (d.data?.data ?? {}) as Record<string, unknown>;
            applyCardColor(
              this,
              colors,
              cardRole(fields["gender"] as string | undefined, false),
            );
            // Người bị ẩn: thẻ mờ đi (nội dung đã được che từ server).
            this.style.opacity = fields["hidden"] === true ? "0.5" : "";
            // Tên dài tự thu nhỏ để không tràn thẻ.
            const name = this.querySelector<SVGTSpanElement>(
              ".card-text text tspan",
            );
            if (name) {
              const len = (name.textContent ?? "").length;
              name.style.fontSize = len > 24 ? "11px" : len > 19 ? "12px" : "";
            }
            // Nút "+N": còn con / cha mẹ chưa tải (bấm thẻ để xem sâu hơn).
            this.querySelector(".community-more")?.remove();
            const hc = Number(fields["hidden_children"] ?? 0);
            const hp = Number(fields["hidden_parents"] ?? 0);
            const more = hc + hp;
            const cardEl = this.querySelector(".card");
            if (more > 0 && cardEl) {
              const t = document.createElementNS(
                "http://www.w3.org/2000/svg",
                "text",
              );
              t.setAttribute("class", "community-more");
              t.setAttribute("x", String(CARD_W - 8));
              t.setAttribute("y", String(CARD_H - 8));
              t.setAttribute("text-anchor", "end");
              t.setAttribute("pointer-events", "none");
              t.style.fontSize = "11px";
              t.style.fontWeight = "700";
              t.style.fill = "currentColor";
              t.style.opacity = "0.7";
              t.textContent = `+${more}`;
              cardEl.appendChild(t);
            }
          });

        chart.setTransitionTime(200);
        if (orientation === "horizontal") {
          chart.setOrientationHorizontal?.();
          chart.setCardXSpacing(300).setCardYSpacing(92);
        } else {
          chart.setOrientationVertical?.();
          chart.setCardXSpacing(292).setCardYSpacing(152);
        }
        // Nhánh độc lập treo dưới cặp gốc (chưa nối được bằng quan hệ thật): đường nối nét đứt.
        // family-chart không có hook cho đường nối, nên chỉnh SVG sau khi vẽ (cùng cách với cây 2D): mỗi path.link có
        // __data__ = {spouse?, source, target}, người con là đầu KHÔNG phải mảng cha-mẹ.
        const dashLinks = () => {
          node
            .querySelectorAll<SVGPathElement>(".links_view .link")
            .forEach((p) => {
              const d = (
                p as unknown as {
                  __data__?: {
                    spouse?: boolean;
                    source?: unknown;
                    target?: unknown;
                  };
                }
              ).__data__;
              if (!d || d.spouse) return;
              const child = Array.isArray(d.source) ? d.target : d.source;
              const unlinked = (
                child as
                  { data?: { data?: { unlinked?: boolean } } } | undefined
              )?.data?.data?.unlinked;
              p.style.strokeDasharray = unlinked ? "7 6" : "";
            });
        };
        const linksView = node.querySelector(".links_view");
        if (linksView) {
          linkObserver = new MutationObserver(() => {
            if (linkRaf) cancelAnimationFrame(linkRaf);
            linkRaf = requestAnimationFrame(dashLinks);
          });
          linkObserver.observe(linksView, { childList: true });
        }
        if (chart.updateMainId) chart.updateMainId(focal);
        chart.updateTree({ initial: true });
      } catch (err) {
        console.error("community chart init failed:", err);
      }
    })();

    return () => {
      disposed = true;
      linkObserver?.disconnect();
      if (linkRaf) cancelAnimationFrame(linkRaf);
      node.innerHTML = "";
    };
  }, [data, focal, orientation]);

  const btn =
    "inline-flex h-9 w-9 items-center justify-center rounded-md border bg-card/90 text-lg font-medium text-foreground shadow-sm backdrop-blur-sm hover:border-primary hover:bg-card";
  return (
    // Cùng nền với cây 2D của dòng họ (phượng / rồng, hoa văn mây) theo Tuỳ chọn hiển thị.
    <div
      className={full ? "fixed inset-0 z-[60] bg-background p-2" : "relative"}
    >
      <div className={full ? "relative h-full" : "relative"}>
        <TreeBackdrop backdrop={backdrop} />
        <div
          ref={ref}
          // Lớp `f3` bắt buộc: stylesheet của family-chart gắn kích thước svg theo lớp này.
          className={`f3 relative overflow-hidden rounded-lg border bg-transparent text-foreground ${
            full
              ? "h-full max-h-none min-h-0"
              : "h-[70vh] max-h-[820px] min-h-[420px]"
          }`}
          style={
            {
              "--male-color": "var(--tree-card-male)",
              "--female-color": "var(--tree-card-female)",
              "--genderless-color": "var(--tree-card-genderless)",
            } as React.CSSProperties
          }
        />
        {/* Cách xem: cùng bảng hướng dẫn + chú thích màu với cây 2D. */}
        <TreeGuide cardColors={readCardColors()} clickAction="menu" />
        <div className="absolute right-2 top-2 z-10 flex flex-col items-end gap-1">
          <button
            type="button"
            className={btn}
            onClick={() => setFull((v) => !v)}
            aria-label={full ? "Thoát toàn màn hình" : "Xem toàn màn hình"}
            title={full ? "Thoát toàn màn hình" : "Xem toàn màn hình"}
          >
            {full ? (
              <IconMinimize className="h-4 w-4" />
            ) : (
              <IconMaximize className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            className={btn}
            onClick={() => zoomBy(1.3)}
            aria-label="Phóng to"
            title="Phóng to"
          >
            +
          </button>
          <button
            type="button"
            className={btn}
            onClick={() => zoomBy(1 / 1.3)}
            aria-label="Thu nhỏ"
            title="Thu nhỏ"
          >
            −
          </button>
        </div>
      </div>
    </div>
  );
}
