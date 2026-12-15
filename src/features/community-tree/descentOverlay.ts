import { descentLabel } from "./descentClaims";
import { ERA_PREFIX } from "./toF3";
import type { DescentClaim } from "./types";

const SVG = "http://www.w3.org/2000/svg";
export const DESCENT_COLOR = "#a855c4";

interface CardPoint {
  x: number;
  y: number;
  hidden: boolean;
}

export function descentEndpoints(claim: DescentClaim, cards: ReadonlyMap<string, CardPoint>) {
  const target = cards.get(ERA_PREFIX + claim.clan_id);
  const ancestor = cards.get(claim.ancestor_id);
  const source = ancestor ?? cards.get(ERA_PREFIX + claim.ancestor_clan_id);
  if (!source || source.hidden || !target || target.hidden) return;
  return { source, target };
}

/** Cùng hệ toạ độ với các thẻ, nên nét đứt đi theo cả thao tác pan/zoom và hiệu ứng xếp lại thẻ. */
export function observeDescentOverlay(
  node: HTMLElement,
  claims: () => readonly DescentClaim[],
  dimensions: () => { w: number; h: number },
  orientation: "horizontal" | "vertical",
) {
  const view = node.querySelector<SVGGElement>(".cards_view");
  if (!view) return;
  const layer = document.createElementNS(SVG, "g");
  layer.setAttribute("class", "community-descent-overlay");
  layer.setAttribute("pointer-events", "none");
  layer.setAttribute("aria-hidden", "true");
  view.after(layer);

  let frame = 0;
  function draw() {
    frame = 0;
    layer.replaceChildren();
    const items = claims();
    if (!items.length || !view) return;
    const cards = new Map<string, CardPoint>();
    for (const g of view.querySelectorAll<SVGGElement>("g.card_cont")) {
      if (Number(g.style.opacity || 1) === 0) continue;
      const id = g.dataset.communityCard;
      const matrix = g.transform.baseVal.numberOfItems ? g.transform.baseVal.getItem(0).matrix : undefined;
      if (id && matrix) cards.set(id, {
        x: matrix.e, y: matrix.f, hidden: g.dataset.communityHidden === "true",
      });
    }

    const { w, h } = dimensions();
    for (const claim of items) {
      const endpoints = descentEndpoints(claim, cards);
      if (!endpoints) continue;
      const { source, target } = endpoints;
      const horizontal = orientation === "horizontal";
      const sign = Math.sign(horizontal ? target.x - source.x : target.y - source.y) || 1;
      const x1 = source.x + (horizontal ? sign * w / 2 : 0);
      const x2 = target.x - (horizontal ? sign * w / 2 : 0);
      const y1 = source.y + (horizontal ? 0 : sign * h / 2);
      const y2 = target.y - (horizontal ? 0 : sign * h / 2);
      const x = (x1 + x2) / 2;
      const y = (y1 + y2) / 2;

      const path = document.createElementNS(SVG, "path");
      path.setAttribute("d", horizontal
        ? `M ${x1},${y1} C ${x},${y1} ${x},${y2} ${x2},${y2}`
        : `M ${x1},${y1} C ${x1},${y} ${x2},${y} ${x2},${y2}`);
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", DESCENT_COLOR);
      path.setAttribute("stroke-width", "2.5");
      path.setAttribute("stroke-dasharray", "7 5");

      const label = document.createElementNS(SVG, "text");
      // Nhãn đặt sát thẻ dòng họ: giữa đường thường đè lên thẻ khác (vd nút "Thời nay").
      label.setAttribute("x", String(horizontal ? x2 - sign * 8 : x2));
      label.setAttribute("y", String(horizontal ? y2 - 8 : y2 - sign * 10));
      label.setAttribute("text-anchor", horizontal ? (sign > 0 ? "end" : "start") : "middle");
      label.style.fill = "hsl(var(--foreground))";
      label.style.stroke = "hsl(var(--background))";
      label.setAttribute("stroke-width", "4");
      label.setAttribute("stroke-linejoin", "round");
      label.setAttribute("paint-order", "stroke");
      label.setAttribute("font-size", "13");
      label.setAttribute("font-weight", "600");
      label.textContent = descentLabel(claim.gap);
      layer.append(path, label);
    }
  }

  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(draw);
  };
  const observer = new MutationObserver(schedule);
  observer.observe(view, {
    subtree: true, childList: true, attributes: true,
    attributeFilter: ["transform", "style", "data-community-card", "data-community-hidden"],
  });
  schedule();
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    layer.remove();
  };
}
