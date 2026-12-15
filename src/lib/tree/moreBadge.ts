import { t } from "@lingui/core/macro";

/**
 * Nút ở góc dưới-phải thẻ: "+N ▾" khi còn người thân (cha mẹ / con) chưa hiện, "Thu gọn ▴" khi nhánh đang mở. Dùng chung cho
 * cây dòng họ, trang Chia sẻ và Đại gia phả. Không có `onToggle` thì chỉ là nhãn "+N", không bấm được.
 * Vẽ lại mỗi lần thẻ cập nhật.
 */
export function applyMoreBadge(
  card: SVGGElement,
  opts: {
    count: number;
    open?: boolean;
    /** Cỡ thẻ. */
    w: number;
    h: number;
    /** Lùi thêm khỏi mép phải (khi góc dưới-phải đã có huy hiệu khác). */
    right?: number;
    onToggle?: () => void;
  },
): void {
  const { count, open = false, w, h, right = 5, onToggle } = opts;
  card.querySelector(".more-badge")?.remove();
  const body = card.querySelector(".card");
  if (!body || !(count > 0 || open)) return;

  const NS = "http://www.w3.org/2000/svg";
  const g = document.createElementNS(NS, "g");
  g.setAttribute("class", "more-badge");
  const label = open
    ? `${t`Thu gọn`} ▴`
    : onToggle
      ? `+${count} ▾`
      : `+${count}`;
  const pw = 18 + label.length * 5.8;
  const pill = document.createElementNS(NS, "rect");
  pill.setAttribute("x", String(w - pw - right));
  pill.setAttribute("y", String(h - 25));
  pill.setAttribute("width", String(pw));
  pill.setAttribute("height", "20");
  pill.setAttribute("rx", "10");
  pill.setAttribute("fill", "rgba(184,134,42,0.95)");
  const text = document.createElementNS(NS, "text");
  text.setAttribute("x", String(w - pw / 2 - right));
  text.setAttribute("y", String(h - 11.5));
  text.setAttribute("text-anchor", "middle");
  text.style.fontSize = "10.5px";
  text.style.fontWeight = "700";
  text.style.fill = "#1d1608";
  text.textContent = label;
  g.append(pill, text);
  if (onToggle) {
    // Vùng bấm rộng hơn hình vẽ: trên điện thoại nút rất nhỏ khi cây thu nhỏ.
    const hit = document.createElementNS(NS, "rect");
    hit.setAttribute("x", String(w - pw - right - 12));
    hit.setAttribute("y", String(h - 42));
    hit.setAttribute("width", String(pw + 12 + right));
    hit.setAttribute("height", "46");
    hit.setAttribute("fill", "transparent");
    g.prepend(hit);
    // Cử chỉ kéo / chạm đúp của cây (d3-zoom) không được giành cú chạm vào nút.
    g.addEventListener("touchstart", (e) => e.stopPropagation(), {
      passive: true,
    });
    g.addEventListener("mousedown", (e) => e.stopPropagation());
    g.style.cursor = "pointer";
    g.setAttribute("role", "button");
    g.setAttribute(
      "aria-label",
      open ? t`Thu gọn nhánh này` : t`Mở rộng nhánh này`,
    );
    // Không để cú bấm lan xuống thẻ (mở hộp thoại) hay bị hiểu là phóng to.
    g.addEventListener("click", (e) => {
      e.stopPropagation();
      onToggle();
    });
    g.addEventListener("dblclick", (e) => e.stopPropagation());
  } else g.setAttribute("pointer-events", "none");
  body.appendChild(g);
}
