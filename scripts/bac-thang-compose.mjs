// Ghép phông nền chủ đề: lấy phong cảnh mới (art-src/bac-thang/nen/<tên>-<doc|ngang>.png, vẽ bằng AI, chừa dải sương chéo)
// rồi dán lại NGUYÊN lớp bậc thang + tường đá của phông gốc lên trên, nên vị trí bậc thang không đổi.
// Chạy: node scripts/bac-thang-compose.mjs <tên-chủ-đề> [doc|ngang]  → public/bac-thang/nen/<tên>-<kind>.webp
import sharp from "sharp";
import fs from "node:fs";

const KIND = {
  doc: {
    src: "public/bac-thang/phong-nen-doc.webp",
    size: [1500, 2000],
    pads: [[245, 858], [772, 1322], [1212, 1684]],
    n0: 0,
    top: -58,
    solid: [100, 110],
    fade: [190, 150],
  },
  ngang: {
    src: "public/bac-thang/phong-nen-ngang.webp",
    size: [2000, 1125],
    pads: [[245, 341], [939, 658], [1500, 895]],
    n0: 1,
    top: -48,
    solid: [70, 85],
    fade: [125, 105],
  },
};

const [name, only] = process.argv.slice(2);
if (!name) throw new Error("Thiếu tên chủ đề");
for (const [kind, K] of Object.entries(KIND)) {
  if (only && only !== kind) continue;
  const scenery = `${process.env.NEN_DIR ?? "art-src/bac-thang/nen"}/${name}-${kind}.png`;
  if (!fs.existsSync(scenery)) {
    console.log("bỏ qua (chưa có ảnh):", scenery);
    continue;
  }
  const [W, H] = K.size;
  const at = (i, n) => {
    const [p1, p11, p18] = K.pads;
    const d1 = (p11[i] - p1[i]) / 10;
    const c = (p18[i] - p1[i] - 17 * d1) / (17 * 7);
    return p1[i] + d1 * (n - 1) + c * (n - 1) * (n - 11);
  };
  // Đường đi qua tâm các bậc (kéo dài hai đầu), rồi dựng hai vùng: phần bậc + tường mỏng (đặc) và dải tường mờ dần.
  const path = [];
  for (let n = -1.8; n <= 20.6; n += 0.4) path.push([at(0, n + K.n0), at(1, n + K.n0), (n + 1.8) / 22.4]);
  const mix = (a, t) => a[0] + (a[1] - a[0]) * t;
  const poly = (upper, lower) => [...path.map(([x, y, t]) => [Math.max(0, x), y + upper(t)]), ...path.map(([x, y, t]) => [Math.max(0, x), y + lower(t)]).reverse()];
  const toPts = (poly) => poly.map((p) => p.map((v) => v.toFixed(0)).join(",")).join(" ");
  const solidPts = toPts(poly(() => K.top, (t) => mix(K.solid, t)));
  const fadePts = toPts(poly((t) => mix(K.solid, t) - 14, (t) => mix(K.fade, t)));
  const svg = (pts, fill = "white") => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="black"/><polygon points="${pts}" fill="${fill}"/></svg>`;
  const solidM = await sharp(Buffer.from(svg(solidPts))).blur(2.5).greyscale().raw().toBuffer();
  const fadeM = await sharp(Buffer.from(svg(fadePts))).blur(Math.round(W / 70)).greyscale().raw().toBuffer();
  const mask = Buffer.alloc(W * H);
  for (let i = 0; i < W * H; i++) mask[i] = Math.max(solidM[i], Math.round(fadeM[i] * 0.85));
  const orig = await sharp(K.src).ensureAlpha().raw().toBuffer();
  const st = await sharp(scenery).resize(W, H, { fit: "cover", position: "centre" }).stats();
  const [mr, mg, mb] = st.channels.map((c) => c.mean);
  for (let i = 0; i < W * H; i++) {
    // pha tông của cảnh vào bậc thang (ấm hơn, hợp tranh) rồi gán độ trong suốt theo mặt nạ
    orig[i * 4] = orig[i * 4] * 0.8 + mr * 0.2;
    orig[i * 4 + 1] = orig[i * 4 + 1] * 0.8 + mg * 0.2;
    orig[i * 4 + 2] = orig[i * 4 + 2] * 0.8 + mb * 0.2;
    orig[i * 4 + 3] = mask[i];
  }
  const stairs = await sharp(orig, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer();
  // Dải trống do AI vẽ thường lệch đường bậc thang: dò dải "yên tĩnh" (ít chi tiết) từng hàng, rồi dịch ngang từng hàng
  // ảnh (theo đường thẳng khớp) để dải trùng đúng đường đi của bậc thang.
  const fitted = await sharp(scenery).resize(W, H, { fit: "cover", position: "centre" }).removeAlpha().raw().toBuffer();
  const grad = await sharp(fitted, { raw: { width: W, height: H, channels: 3 } }).greyscale().blur(2).convolve({ width: 3, height: 3, kernel: [-1, 0, 1, -2, 0, 2, -1, 0, 1], scale: 1, offset: 128 }).blur(Math.round(W / 90)).raw().toBuffer();
  const energy = (x, y) => Math.abs(grad[y * W + x] - 128);
  const pathX = (y) => {
    // x của đường tâm bậc tại hàng y (nội suy tuyến tính trên mẫu đường đi)
    for (let i = 1; i < path.length; i++) {
      const [x0, y0] = path[i - 1], [x1, y1] = path[i];
      if ((y >= y0 && y <= y1) || (y <= y0 && y >= y1)) return y1 === y0 ? x0 : x0 + ((y - y0) / (y1 - y0)) * (x1 - x0);
    }
    return null;
  };
  const bw = Math.round(W * 0.14);
  const ys = [], xs = [];
  const yMin = Math.round(Math.max(path[0][1], 0)), yMax = Math.round(Math.min(path[path.length - 1][1], H - 1));
  for (let y = yMin + 20; y < yMax - 20; y += 6) {
    const xe = pathX(y);
    if (xe == null) continue;
    let best = null, bestSum = Infinity;
    for (let c = Math.max(bw / 2, xe - W * 0.22); c <= Math.min(W - bw / 2, xe + W * 0.22); c += 8) {
      let sum = 0;
      for (let x = c - bw / 2; x < c + bw / 2; x += 6) sum += energy(Math.round(x), y);
      sum += Math.abs(c - xe) * 0.02; // ưu tiên dải gần đường bậc thang
      if (sum < bestSum) { bestSum = sum; best = c; }
    }
    if (best != null) { ys.push(y); xs.push(best); }
  }
  // khớp đường thẳng x = a*y + b cho dải dò được; đường bậc thang cũng khớp thẳng; độ lệch = hiệu của hai đường
  const fit = (Y, X) => { const n = Y.length, my = Y.reduce((a, b) => a + b) / n, mx = X.reduce((a, b) => a + b) / n; let sxy = 0, syy = 0; for (let i = 0; i < n; i++) { sxy += (Y[i] - my) * (X[i] - mx); syy += (Y[i] - my) ** 2; } const a = sxy / syy; return [a, mx - a * my]; };
  const [ba, bb] = fit(ys, xs);
  const py = ys.map((y) => y), px = ys.map((y) => pathX(y));
  const [pa, pb] = fit(py, px);
  const lim = W * 0.14;
  const base = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++) {
    const d = process.env.NO_ALIGN ? 0 : Math.max(-lim, Math.min(lim, Math.round((pa * y + pb) - (ba * y + bb))));
    for (let x = 0; x < W; x++) {
      let sx = x - d;
      if (sx < 0) sx = -sx; // phản chiếu mép thay vì kéo dãn một cột pixel
      if (sx > W - 1) sx = 2 * (W - 1) - sx;
      sx = Math.max(0, Math.min(W - 1, sx));
      base[(y * W + x) * 3] = fitted[(y * W + sx) * 3];
      base[(y * W + x) * 3 + 1] = fitted[(y * W + sx) * 3 + 1];
      base[(y * W + x) * 3 + 2] = fitted[(y * W + sx) * 3 + 2];
    }
  }
  console.log(`  dịch ảnh: đầu ${Math.round(pa * yMin + pb - (ba * yMin + bb))}px, cuối ${Math.round(pa * yMax + pb - (ba * yMax + bb))}px`);
  const baseImg = await sharp(base, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer();
  const out = `public/bac-thang/nen/${name}-${kind}.webp`;
  await sharp(baseImg)
    .composite([{ input: stairs }])
    .webp({ quality: 84 })
    .toFile(out);
  console.log("ok", out);
}
