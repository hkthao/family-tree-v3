import type { RefObject } from "react";

import { TreeMiniMap } from "@/components/tree/TreeMiniMap";
import type { MiniPoint, MiniScene } from "@/lib/tree/miniMap";

type Zoom = { x: number; y: number; k: number };
type F3Node = {
  x: number;
  y: number;
  exiting?: boolean;
  parent?: unknown;
  data?: unknown;
};

/** Phần tử đang giữ d3.zoom của family-chart (xem lib/tree/zoomF3). */
function zoomHostOf(root: HTMLElement | null) {
  const svg = root?.querySelector<SVGSVGElement>("svg.main_svg");
  if (!svg) return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const host = ((svg as any).__zoomObj ? svg : svg.parentElement) as any;
  return host?.__zoomObj ? { svg, host } : null;
}

/** Đọc thẳng dữ liệu d3 đã gắn trên từng thẻ: luôn khớp với thứ đang vẽ, kể cả sau khi mở / thu nhánh. */
function readScene(root: HTMLElement | null): MiniScene | null {
  const found = zoomHostOf(root);
  if (!found) return null;
  const zoom: Zoom = found.host.__zoom ?? { x: 0, y: 0, k: 1 };
  const nodes: MiniPoint[] = [];
  found.svg.querySelectorAll(".cards_view g.card_cont").forEach((el) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d = (el as any).__data__ as F3Node | undefined;
    if (d && !d.exiting) nodes.push({ x: d.x, y: d.y });
  });
  const links: MiniScene["links"] = [];
  found.svg.querySelectorAll(".links_view path.link").forEach((el) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d = (el as any).__data__?.d as [number, number][] | undefined;
    if (d) links.push(d.map(([x, y]) => ({ x, y })));
  });
  const { width, height } = found.svg.getBoundingClientRect();
  return {
    nodes,
    links,
    view: {
      x: -zoom.x / zoom.k,
      y: -zoom.y / zoom.k,
      w: width / zoom.k,
      h: height / zoom.k,
    },
  };
}

async function jumpTo(root: HTMLElement | null, p: MiniPoint) {
  const found = zoomHostOf(root);
  if (!found) return;
  const { select } = await import("d3-selection");
  await import("d3-transition");
  select(found.host as Element).call(
    found.host.__zoomObj.translateTo,
    p.x,
    p.y,
  );
}

/** Bản đồ thu nhỏ cho cây 2D (family-chart) dựng bên trong `rootRef`. */
export function F3MiniMap({
  rootRef,
  className,
}: {
  rootRef: RefObject<HTMLElement>;
  className?: string;
}) {
  return (
    <TreeMiniMap
      className={className}
      getScene={() => readScene(rootRef.current)}
      onJump={(p) => void jumpTo(rootRef.current, p)}
    />
  );
}
