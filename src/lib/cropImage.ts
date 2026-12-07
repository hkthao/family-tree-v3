/**
 * Cắt ảnh vuông theo khung người dùng căn (kéo + phóng to). Toạ độ theo "khung cắt" cạnh `box` px:
 * ảnh vẽ ở kích thước (naturalW·scale × naturalH·scale), góc trên-trái tại (offsetX, offsetY) so với khung.
 */
export interface CropView {
  /** Cạnh khung cắt trên màn hình (px). */
  box: number;
  scale: number;
  offsetX: number;
  offsetY: number;
}

/** Tỉ lệ nhỏ nhất để ảnh phủ kín khung (không để hở viền). */
export const minCropScale = (w: number, h: number, box: number): number =>
  box / Math.min(w, h);

/** Mức thu nhỏ tối thiểu so với "phủ kín": ảnh nằm trọn trong khung (ảnh chữ nhật thấy đủ mặt, phần thừa tô nền trắng). */
export const minCropZoom = (w: number, h: number): number =>
  Math.min(w, h) / Math.max(w, h);

/** Kéo không để ảnh hở viền; chiều nào ảnh nhỏ hơn khung (đã thu nhỏ) thì giữ ảnh ở giữa. */
export function clampOffset(v: CropView, w: number, h: number): CropView {
  const iw = w * v.scale;
  const ih = h * v.scale;
  return {
    ...v,
    offsetX:
      iw <= v.box
        ? (v.box - iw) / 2
        : Math.min(0, Math.max(v.box - iw, v.offsetX)),
    offsetY:
      ih <= v.box
        ? (v.box - ih) / 2
        : Math.min(0, Math.max(v.box - ih, v.offsetY)),
  };
}

/** Vùng ảnh gốc (px ảnh) mà khung đang hiển thị. */
export function cropSourceRect(v: CropView, w: number, h: number) {
  const c = clampOffset(v, w, h);
  return {
    sx: -c.offsetX / c.scale,
    sy: -c.offsetY / c.scale,
    size: c.box / c.scale,
  };
}

/** Cạnh avatar chuẩn (vuông như Facebook); pipeline tải lên cũng nén về tối đa cạnh này. */
export const AVATAR_SIZE = 512;

/** Xuất vùng đã căn thành File JPEG vuông đúng `out`×`out` px (mặc định 512×512), sẵn để đưa vào pipeline nén/tải lên. */
export async function cropToFile(
  img: HTMLImageElement,
  v: CropView,
  name: string,
  out = AVATAR_SIZE,
  background = "#ffffff",
): Promise<File> {
  const c = clampOffset(v, img.naturalWidth, img.naturalHeight);
  const k = out / c.box;
  const px = out;
  const canvas = document.createElement("canvas");
  canvas.width = px;
  canvas.height = px;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Không xử lý được ảnh");
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, px, px);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(
    img,
    c.offsetX * k,
    c.offsetY * k,
    img.naturalWidth * c.scale * k,
    img.naturalHeight * c.scale * k,
  );
  const blob = await new Promise<Blob | null>((r) =>
    canvas.toBlob(r, "image/jpeg", 0.92),
  );
  if (!blob) throw new Error("Không xuất được ảnh");
  return new File([blob], name.replace(/\.[^.]+$/, "") + ".jpg", {
    type: "image/jpeg",
  });
}
