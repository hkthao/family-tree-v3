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
export const minCropScale = (w: number, h: number, box: number): number => box / Math.min(w, h);

/** Giữ ảnh luôn phủ kín khung khi kéo. */
export function clampOffset(v: CropView, w: number, h: number): CropView {
  const iw = w * v.scale;
  const ih = h * v.scale;
  return {
    ...v,
    offsetX: Math.min(0, Math.max(v.box - iw, v.offsetX)),
    offsetY: Math.min(0, Math.max(v.box - ih, v.offsetY)),
  };
}

/** Vùng ảnh gốc (px ảnh) mà khung đang hiển thị. */
export function cropSourceRect(v: CropView, w: number, h: number) {
  const c = clampOffset(v, w, h);
  return { sx: -c.offsetX / c.scale, sy: -c.offsetY / c.scale, size: c.box / c.scale };
}

/** Cạnh avatar chuẩn (vuông như Facebook); pipeline tải lên cũng nén về tối đa cạnh này. */
export const AVATAR_SIZE = 512;

/** Xuất vùng đã căn thành File JPEG vuông đúng `out`×`out` px (mặc định 512×512), sẵn để đưa vào pipeline nén/tải lên. */
export async function cropToFile(img: HTMLImageElement, v: CropView, name: string, out = AVATAR_SIZE): Promise<File> {
  const { sx, sy, size } = cropSourceRect(v, img.naturalWidth, img.naturalHeight);
  const px = out;
  const canvas = document.createElement("canvas");
  canvas.width = px;
  canvas.height = px;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Không xử lý được ảnh");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, px, px);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, sx, sy, size, size, 0, 0, px, px);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.92));
  if (!blob) throw new Error("Không xuất được ảnh");
  return new File([blob], name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
}
