import { t } from "@lingui/core/macro";

import { makeQrDataUrl, nodeToPngBlob, sharePngBlob } from "@/lib/cards/exportCard";
import type { QuizQuestion } from "@/lib/quiz/generate";
import type { QuizResult } from "@/lib/quiz/progress";

const SIZE = 1080;

function line(text: string, size: number, extra = ""): HTMLDivElement {
  const d = document.createElement("div");
  d.textContent = text;
  d.style.cssText = `font-size:${size}px;line-height:1.3;${extra}`;
  return d;
}

/** Vẽ ảnh vuông 1080×1080 rồi mở bảng chia sẻ (hoặc tải về). Chữ đặt bằng textContent nên tên người không chèn được HTML. */
async function shareCard(build: (card: HTMLDivElement) => void, url: string, filename: string, text: string) {
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;left:-20000px;top:0;";
  const card = document.createElement("div");
  card.style.cssText = `width:${SIZE}px;height:${SIZE}px;box-sizing:border-box;padding:80px;display:flex;flex-direction:column;justify-content:space-between;align-items:center;text-align:center;gap:24px;background:linear-gradient(160deg,#fdf6e9,#f3dfc1);color:#2B2320;border:18px solid #8b1e1e;font-family:'Be Vietnam Pro',system-ui,sans-serif;`;
  build(card);
  const qr = await makeQrDataUrl(url);
  if (qr) {
    const img = document.createElement("img");
    img.src = qr;
    img.style.cssText = "width:230px;height:230px;border-radius:16px;";
    await img.decode().catch(() => {});
    card.appendChild(img);
  }
  card.appendChild(line(t`Quét mã để cùng chơi`, 30, "opacity:.75;"));
  host.appendChild(card);
  document.body.appendChild(host);
  try {
    const blob = await nodeToPngBlob(card, SIZE, SIZE);
    return await sharePngBlob(blob, filename, `${text} ${url}`);
  } finally {
    host.remove();
  }
}

export function shareInvite(clanName: string, teaser: QuizQuestion | undefined, url: string, total: number) {
  const title = t`Bạn biết gì về dòng họ ${clanName}?`;
  return shareCard(
    (card) => {
      card.appendChild(line(title, 68, "font-weight:800;color:#8b1e1e;"));
      if (teaser) card.appendChild(line(teaser.prompt, 44, "background:#fff;border-radius:28px;padding:36px 44px;width:100%;box-sizing:border-box;"));
      card.appendChild(line(t`${total} câu hỏi · có đếm giờ`, 36));
    },
    url,
    "do-vui-dong-ho.png",
    title,
  );
}

export function shareResult(clanName: string, player: string, result: QuizResult, url: string) {
  const who = player.trim() || t`Mình`;
  const text = t`${who} đúng ${result.correct}/${result.total} câu về dòng họ ${clanName}. Bạn hơn được không?`;
  return shareCard(
    (card) => {
      card.appendChild(line(t`Dòng họ ${clanName}`, 46, "font-weight:700;"));
      card.appendChild(line(t`${who} đúng`, 40));
      card.appendChild(line(`${result.correct}/${result.total}`, 190, "font-weight:800;color:#8b1e1e;line-height:1;"));
      card.appendChild(line(t`${result.score} điểm`, 44));
      card.appendChild(line(result.marks.map((m) => (m.ok ? "🟩" : "🟥")).join(""), 52));
      card.appendChild(line(t`Bạn hơn được không?`, 40, "font-weight:700;"));
    },
    url,
    "ket-qua-do-vui.png",
    text,
  );
}
