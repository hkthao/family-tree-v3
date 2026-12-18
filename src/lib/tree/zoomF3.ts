/** Phóng to / thu nhỏ biểu đồ family-chart nằm trong `root`. */
export async function zoomF3(root: HTMLElement | null, factor: number) {
  const svg = root?.querySelector("svg.main_svg") as SVGSVGElement | null;
  if (!svg) return;
  // Gọi trên đúng phần tử đang giữ trạng thái zoom (svg hoặc khung bao), kẻo mức phóng bị reset về 1.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const zoomHost = (svg as any).__zoomObj ? svg : svg.parentElement;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const zoomObj = (zoomHost as any | null)?.__zoomObj;
  if (!zoomHost || !zoomObj) return;
  const { select } = await import("d3-selection");
  await import("d3-transition");
  select(zoomHost as Element)
    .transition()
    .duration(200)
    .call(zoomObj.scaleBy, factor);
}
