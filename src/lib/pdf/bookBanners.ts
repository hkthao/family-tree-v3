/**
 * Hoành phi in ở trang bìa Sổ gia phả, tên dòng họ in đè lên khoảng trống giữa tấm.
 *
 * Không nhập gì từ @react-pdf (hộp "Xuất sổ" cần bảng này để liệt kê lựa chọn).
 * Thêm mẫu mới: đặt PNG nền trong vào /public/hoanh-phi rồi khai ở đây.
 * `box` là vùng đặt chữ [trái, trên, phải, dưới] theo tỉ lệ 0..1 của ảnh.
 * `arc` là bán kính đường cong của tên, tính theo bề ngang ảnh (càng nhỏ càng cong).
 */
const GOLD = "#F6E6BD";

export const BOOK_BANNERS = {
  "long-phung": { label: "Long phụng", ratio: 1500 / 643, box: [0.3, 0.11, 0.7, 0.56], color: GOLD, arc: 0.42 },
  "luong-long": { label: "Lưỡng long", ratio: 1073 / 382, box: [0.31, 0.32, 0.69, 0.625], color: GOLD, arc: 0.58 },
  "rong-vang": { label: "Rồng vàng", ratio: 1097 / 290, box: [0.31, 0.285, 0.69, 0.735], color: GOLD, arc: 1.6 },
  "rong-may": { label: "Rồng mây", ratio: 975 / 249, box: [0.39, 0.22, 0.61, 0.76], color: GOLD, arc: 0.9 },
  "hac-dao": { label: "Hạc và đào", ratio: 1231 / 424, box: [0.35, 0.26, 0.65, 0.64], color: GOLD, arc: 0.55 },
  "hoa-dieu": { label: "Hoa điểu", ratio: 1500 / 659, box: [0.33, 0.376, 0.67, 0.67], color: GOLD, arc: 0.47 },
  "hoang-chi": { label: "Cuốn thư vàng", ratio: 1367 / 454, box: [0.3, 0.33, 0.7, 0.62], color: "#7A2230", arc: 0.5 },
} as const;

export type BookBannerId = keyof typeof BOOK_BANNERS;

export const bannerSrc = (id: BookBannerId) => `/hoanh-phi/${id}.png`;

/** Bề rộng ước lượng của một chữ cái hoa, theo đơn vị cỡ chữ. */
function emWidth(ch: string): number {
  const base = ch.normalize("NFD")[0];
  if (" I,.;:'-()".includes(base)) return 0.32;
  if (base === "M" || base === "W") return 0.92;
  if (base === "J" || base === "L") return 0.58;
  return 0.71;
}

/**
 * Xếp từng chữ cái theo cung tròn võng lên giữa: trả về tâm mỗi chữ (lệch so
 * với đỉnh cung) và góc nghiêng. `maxWidth` giới hạn cỡ chữ cho tên dài.
 */
export function arcLetters(text: string, radius: number, maxWidth: number, maxSize: number) {
  const chars = [...text.normalize("NFC")];
  const widths = chars.map(emWidth);
  const total = widths.reduce((a, b) => a + b, 0);
  const fontSize = Math.min(maxSize, maxWidth / total);
  let run = (-total * fontSize) / 2;
  const letters = chars.map((ch, i) => {
    const angle = (run + (widths[i] * fontSize) / 2) / radius;
    run += widths[i] * fontSize;
    return {
      ch,
      x: radius * Math.sin(angle),
      y: radius * (1 - Math.cos(angle)),
      deg: (angle * 180) / Math.PI,
    };
  });
  return { fontSize, letters };
}

const sumEm = (t: string) => [...t.normalize("NFC")].reduce((a, c) => a + emWidth(c), 0);

/**
 * Xếp tên lên tấm hoành phi: một dòng; nếu phải thu chữ quá nhỏ thì ngắt làm
 * hai dòng cong đồng tâm, chia ở khoảng trắng sao cho hai dòng dài gần bằng nhau.
 * `dy` là độ lệch của dòng so với giữa vùng chữ.
 */
export function layoutTitle(text: string, radius: number, maxWidth: number, boxHeight: number) {
  const oneMax = Math.min(34, boxHeight * 0.5);
  const one = Math.min(oneMax, maxWidth / sumEm(text));
  const words = text.trim().split(/\s+/);
  if (words.length > 2 && one < Math.min(20, oneMax * 0.75)) {
    const splits = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")]);
    const longest = (p: string[]) => Math.max(...p.map(sumEm));
    const best = splits.reduce((a, b) => (longest(b) < longest(a) ? b : a));
    const size = Math.min(boxHeight * 0.36, maxWidth / longest(best), 26);
    if (size > one) {
      const gap = size * 1.3;
      return best.map((line, i) => {
        const dy = (i - 0.5) * gap;
        return { dy, ...arcLetters(line, radius - dy, size * sumEm(line), size) };
      });
    }
  }
  return [{ dy: 0, ...arcLetters(text, radius, maxWidth, oneMax) }];
}
