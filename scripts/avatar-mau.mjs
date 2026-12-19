// Cắt đầu + vai của các hình bậc thang thành avatar mẫu 256×256 (public/avatar-mau). Chạy lại khi thêm hình mới:
//   node scripts/avatar-mau.mjs
import fs from "node:fs";
import sharp from "sharp";

const SRC = "public/bac-thang/s";
const OUT = "public/avatar-mau";
/** Trẻ nhỏ: đầu lớn hơn so với người nên lấy phần cao hơn. */
const BABY = { "nhi-ton-nam": 0.66, "lai-ton": 0.42, "lai-ton-nu": 0.42, chut: 0.42, chat: 0.4, "chat-2": 0.4, "chat-nu": 0.4, "be-gai-co": 0.42 };
/** Không làm avatar: hai hình gần như trùng nhau. */
const SKIP = new Set(["chat-2", "chau-nu-2"]);

fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(SRC).filter((x) => x.endsWith(".webp"))) {
  const name = f.replace(".webp", "");
  if (SKIP.has(name)) continue;
  const img = sharp(`${SRC}/${f}`).ensureAlpha().trim();
  const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
  const side = Math.round(info.height * (BABY[name] ?? 0.34));
  // Tâm ngang của đầu: trung vị các điểm ảnh đặc ở 12% trên cùng.
  const xs = [];
  for (let y = 0; y < Math.round(info.height * 0.12); y++)
    for (let x = 0; x < info.width; x++) if (data[(y * info.width + x) * 4 + 3] > 128) xs.push(x);
  xs.sort((a, b) => a - b);
  const cx = xs[xs.length >> 1] ?? info.width / 2;
  const pad = side;
  const padded = await sharp(data, { raw: info }).extend({ left: pad, right: pad, top: Math.round(side * 0.04), bottom: pad, background: { r: 0, g: 0, b: 0, alpha: 0 } }).raw().toBuffer({ resolveWithObject: true });
  await sharp(padded.data, { raw: padded.info })
    .extract({ left: Math.round(cx + pad - side / 2), top: 0, width: side, height: side })
    .resize(256, 256)
    .flatten({ background: "#f4ead6" })
    .webp({ quality: 80 })
    .toFile(`${OUT}/${name}.webp`);
}
