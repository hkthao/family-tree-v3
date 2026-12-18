/**
 * Xuất khung bậc thang thành PNG. Safari trên iPhone không kịp vẽ các <img> khi html-to-image dựng khung qua SVG
 * (ảnh ra chỉ còn biển tên), nên hình nền và người được vẽ thẳng lên canvas; html-to-image chỉ lo lớp chữ và đường nối.
 */

export type Glow = { color: string; blur: number };

export async function sceneToPng(
  node: HTMLElement,
  opts: {
    /** Độ rộng ảnh xuất (px). */
    width: number;
    /** Viền sáng quanh hình người (thay cho filter CSS, canvas của Safari không hỗ trợ). */
    glow?: (img: HTMLImageElement) => Glow | null;
  },
): Promise<Blob | null> {
  const box = node.getBoundingClientRect();
  if (!box.width || !box.height) return null;
  const ratio = opts.width / box.width;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(box.width * ratio);
  canvas.height = Math.round(box.height * ratio);
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  for (const img of Array.from(node.querySelectorAll("img"))) {
    // decode() hỏng (ảnh lỗi) thì dừng hẳn, thà báo lỗi còn hơn xuất ảnh thiếu người.
    await img.decode();
    const r = img.getBoundingClientRect();
    const x = (r.left - box.left) * ratio;
    const y = (r.top - box.top) * ratio;
    const w = r.width * ratio;
    const h = r.height * ratio;
    ctx.save();
    ctx.globalAlpha = Number(getComputedStyle(img).opacity || 1);
    const glow = opts.glow?.(img);
    if (glow) {
      ctx.shadowColor = glow.color;
      ctx.shadowBlur = glow.blur * ratio;
      // Vẽ chồng vài lần cho viền đậm như trên màn hình.
      ctx.drawImage(img, x, y, w, h);
      ctx.drawImage(img, x, y, w, h);
    }
    ctx.drawImage(img, x, y, w, h);
    ctx.restore();
  }

  const { toCanvas } = await import("html-to-image");
  const overlay = await toCanvas(node, {
    pixelRatio: ratio,
    filter: (n) =>
      !(n instanceof HTMLImageElement) &&
      !(n instanceof HTMLElement && "noExport" in n.dataset),
  });
  ctx.drawImage(overlay, 0, 0, canvas.width, canvas.height);

  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}
