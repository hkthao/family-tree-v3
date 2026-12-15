/**
 * Cập nhật cây family-chart TẠI CHỖ (mở / thu nhánh): thư viện chỉ vẽ thêm thẻ mới, thẻ cũ trượt tới vị trí mới; khung nhìn
 * được dời để thẻ vừa bấm đứng yên trên màn hình.
 */
type ZoomHost = Element & { __zoomObj?: unknown };

/** Toạ độ (trong hệ của cây) của thẻ người `id`; null nếu người đó không có trên cây. */
export function cardPosition(
  node: HTMLElement,
  id: string,
): { x: number; y: number } | null {
  for (const el of node.querySelectorAll("g.card_cont")) {
    const d = (
      el as unknown as {
        __data__?: { data?: { id?: string }; x: number; y: number };
      }
    ).__data__;
    if (d?.data?.id === id) return { x: d.x, y: d.y };
  }
  return null;
}

/**
 * Tắt chạm đúp / nhấp đúp để phóng to của cây (d3-zoom gắn trên khung bao svg): trên điện thoại bấm liên tiếp vào thẻ hay
 * nút mở rộng là cây phóng to ngoài ý muốn. Vẫn phóng bằng hai ngón và nút +/−.
 */
export async function disableDoubleTapZoom(node: HTMLElement) {
  const host = node.querySelector("svg.main_svg")?.parentElement;
  if (!host) return;
  const { select } = await import("d3-selection");
  select(host).on("dblclick.zoom", null);
}

/** Dời khung nhìn một đoạn theo toạ độ cây (không đổi mức phóng). */
export async function panBy(node: HTMLElement, dx: number, dy: number) {
  const svg = node.querySelector<ZoomHost>("svg.main_svg");
  // Hành vi zoom gắn trên svg (cây dòng họ) hoặc trên khung bao svg (cây Đại gia phả). PHẢI gọi translateBy trên đúng phần tử
  // đang giữ trạng thái zoom: gọi nhầm trên svg trong khi trạng thái nằm ở khung bao thì d3 coi như chưa phóng gì (k = 1) và
  // cây nhảy về mức phóng gốc mỗi lần mở / thu nhánh.
  const parent = svg?.parentElement as ZoomHost | null;
  const host = svg?.__zoomObj ? svg : parent;
  const zoomObj = (host?.__zoomObj) as { translateBy: unknown } | undefined;
  if (!host || !zoomObj || (!dx && !dy)) return;
  const { select } = await import("d3-selection");
  await import("d3-transition");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (select(host) as any)
    .transition()
    .duration(200)
    .call(zoomObj.translateBy, dx, dy);
}

/**
 * Đổi dữ liệu của cây đang hiện. `anchor` = người vừa mở / thu nhánh: giữ nguyên khung nhìn quanh thẻ đó. Không có (hoặc người
 * đó không còn trên cây) thì căn lại cho vừa khung.
 */
export function redrawInPlace(
  node: HTMLElement,
  chart: {
    updateData: (data: unknown) => unknown;
    updateTree: (o: {
      initial: boolean;
      tree_position: "inherit" | "fit";
    }) => unknown;
  },
  data: unknown,
  anchor: string | null,
): void {
  const before = anchor ? cardPosition(node, anchor) : null;
  chart.updateData(structuredClone(data));
  chart.updateTree({
    initial: false,
    tree_position: before ? "inherit" : "fit",
  });
  if (!anchor || !before) return;
  const after = cardPosition(node, anchor);
  if (after) void panBy(node, before.x - after.x, before.y - after.y);
}

/** Người vừa được thêm vào / bỏ khỏi danh sách mở rộng. */
export function toggledId(prev: string[], next: string[]): string | null {
  return (
    next.find((x) => !prev.includes(x)) ??
    prev.find((x) => !next.includes(x)) ??
    null
  );
}
