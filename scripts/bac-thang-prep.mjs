// Tách nền trắng các hình nhân vật "Bậc thang tổ tông" thành WebP trong suốt, cắt sát, thu nhỏ.
// Chạy: node scripts/bac-thang-prep.mjs   (đọc art-src/bac-thang/*.webp|png, ghi public/bac-thang/s/*.webp)
import { createRequire } from "node:module";
import { readdirSync, mkdirSync } from "node:fs";
import path from "node:path";

const sharp = createRequire(import.meta.url)("sharp");
const SRC = "art-src/bac-thang";
const OUT = "public/bac-thang/s";
const MAX_H = 900;
/** Hình cần khoét thêm mảng nền kín (hình khác giữ nguyên vì có áo quần trắng). */
const HOLES = new Set(["ban-than-nam", "thanh-nien-nam", "cu-ong-hien-dai", "cu-ba-hien-dai", "be-gai-co", "chat", "chat-2", "chat-nu", "chut", "cong-chua-be", "hoang-tu-be", "lai-ton", "lai-ton-nu", "nhi-ton-nam"]);
mkdirSync(OUT, { recursive: true });

const isBg = (d, i) => {
  const r = d[i], g = d[i + 1], b = d[i + 2];
  return Math.min(r, g, b) >= 228 && Math.max(r, g, b) - Math.min(r, g, b) <= 22;
};

for (const file of readdirSync(SRC).filter((f) => /\.(webp|png)$/i.test(f))) {
  const { data, info } = await sharp(path.join(SRC, file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  // Hình đã vẽ sẵn nền trong suốt (hơn 5% điểm trống) thì giữ nguyên kênh alpha, không tách nền nữa.
  let clear = 0;
  for (let p = 0; p < w * h; p++) if (data[p * 4 + 3] < 8) clear++;
  const transparent = clear > w * h * 0.05;
  const bg = new Uint8Array(w * h);
  const stack = [];
  const push = (x, y) => {
    const p = y * w + x;
    if (x < 0 || y < 0 || x >= w || y >= h || bg[p] || !isBg(data, p * 4)) return;
    bg[p] = 1;
    stack.push(p);
  };
  if (!transparent) {
    for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
    for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  }
  while (stack.length) {
    const p = stack.pop();
    const x = p % w, y = (p / w) | 0;
    push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1);
  }
  // Mảng nền bị kín giữa hai chân (loang từ mép không tới): chỉ xét nửa dưới, điểm gần trắng tinh, mảng đủ lớn.
  const name0 = file.replace(/\.(webp|png)$/i, "");
  if (!transparent && HOLES.has(name0)) {
    const white = (p) => Math.min(data[p * 4], data[p * 4 + 1], data[p * 4 + 2]) >= 243;
    const seen = new Uint8Array(w * h);
    for (let s = ((h * 0.6) | 0) * w; s < w * h; s++) {
      if (seen[s] || bg[s] || !white(s)) continue;
      const comp = [s];
      seen[s] = 1;
      for (let i = 0; i < comp.length; i++)
        for (const q of [comp[i] - 1, comp[i] + 1, comp[i] - w, comp[i] + w])
          if (q >= 0 && q < w * h && !seen[q] && !bg[q] && white(q)) { seen[q] = 1; comp.push(q); }
      if (comp.length > 250) for (const q of comp) bg[q] = 1;
    }
  }
  const alpha = Buffer.alloc(w * h);
  for (let p = 0; p < w * h; p++) alpha[p] = bg[p] ? 0 : 255;
  // làm mềm viền: trung bình 3x3, hai lượt
  let soft = alpha;
  if (transparent) soft = Buffer.from(Array.from({ length: w * h }, (_, p) => data[p * 4 + 3]));
  for (let pass = 0; !transparent && pass < 2; pass++) {
    const nxt = Buffer.alloc(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let sum = 0, n = 0;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const xx = x + dx, yy = y + dy;
            if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
            sum += soft[yy * w + xx]; n++;
          }
        nxt[y * w + x] = sum / n;
      }
    soft = nxt;
  }
  const sc = 1;
  const rgba = Buffer.alloc(w * h * 4);
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let p = 0; p < w * h; p++) {
    rgba[p * 4] = data[p * 4]; rgba[p * 4 + 1] = data[p * 4 + 1]; rgba[p * 4 + 2] = data[p * 4 + 2];
    rgba[p * 4 + 3] = soft[p * sc];
    if (soft[p * sc] > 24) {
      const x = p % w, y = (p / w) | 0;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  const name = file.replace(/\.(webp|png)$/i, "");
  await sharp(rgba, { raw: { width: w, height: h, channels: 4 } })
    .extract({ left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 })
    .resize({ height: MAX_H, withoutEnlargement: true })
    .webp({ quality: 82, alphaQuality: 90 })
    .toFile(path.join(OUT, `${name}.webp`));
  console.log(name, `${x1 - x0 + 1}x${y1 - y0 + 1}`);
}
