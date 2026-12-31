import { G, Path, Rect, Svg } from "@react-pdf/renderer";
import QRCode from "qrcode";
import { shareTokenPath } from "@/lib/shareUrls";
import type { SitePageKey } from "@/lib/siteSections";

/**
 * TẠM ẨN mã QR trên thẻ: link chia sẻ cây hết hạn sau 90 ngày nên mã đã in sẽ hỏng. Bật lại = đổi thành true,
 * sau khi chốt hạn cho link dùng để in. QR ở trang bìa không theo cờ này.
 */
export const PDF_CARD_QR_ENABLED: boolean = false;

/** QR nhỏ, bo góc, dùng chung cho các thẻ trong PDF. */
export function InlineQr({ token, origin, page, id, size = 32 }: {
  token?: string;
  origin: string;
  page: SitePageKey;
  id: string;
  size?: number;
}) {
  if (!PDF_CARD_QR_ENABLED || !token) return null;
  const url = `${origin.replace(/\/+$/, "")}${shareTokenPath(token, page, id)}`;
  const qr = QRCode.create(url, { errorCorrectionLevel: "L" });
  const n = qr.modules.size;
  const cell = size / (n + 4); // chừa viền trắng 2 ô mỗi bên để máy quét nhận được
  const finders = [[0, 0], [n - 7, 0], [0, n - 7]];
  // Gộp mọi chấm vào MỘT Path: sổ đông người có hàng nghìn mã, vẽ từng hình tròn sẽ rất chậm và tốn bộ nhớ.
  const r = cell * 0.48;
  let dots = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (finders.some(([fx, fy]) => x >= fx && x < fx + 7 && y >= fy && y < fy + 7)) continue;
    if (qr.modules.get(y, x)) dots += `M${((x + 0.5) * cell - r).toFixed(2)} ${((y + 0.5) * cell).toFixed(2)}a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(2 * r).toFixed(2)} 0a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(-2 * r).toFixed(2)} 0Z`;
  }
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <Rect x={0} y={0} width={size} height={size} rx={5} fill="#FFFFFF" />
      <G transform={`translate(${2 * cell}, ${2 * cell})`}>
      {finders.map(([x, y], i) => <G key={i}>
        <Rect x={x * cell} y={y * cell} width={7 * cell} height={7 * cell} rx={cell * 1.5} fill="#1F1A17" />
        <Rect x={(x + 1) * cell} y={(y + 1) * cell} width={5 * cell} height={5 * cell} rx={cell} fill="#FFFFFF" />
        <Rect x={(x + 2) * cell} y={(y + 2) * cell} width={3 * cell} height={3 * cell} rx={cell * 0.7} fill="#1F1A17" />
      </G>)}
      <Path d={dots} fill="#1F1A17" />
      </G>
    </Svg>
  );
}
