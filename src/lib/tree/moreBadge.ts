/** Nhãn "+N" ở góc dưới-phải thẻ: còn N người thân (cha mẹ / con) chưa hiện. Vẽ lại mỗi lần thẻ cập nhật. */
export function applyMoreBadge(
  card: SVGGElement,
  count: number,
  w: number,
  h: number,
): void {
  card.querySelector(".more-badge")?.remove();
  const body = card.querySelector(".card");
  if (!body || !(count > 0)) return;
  const t = document.createElementNS("http://www.w3.org/2000/svg", "text");
  t.setAttribute("class", "more-badge");
  t.setAttribute("x", String(w - 8));
  t.setAttribute("y", String(h - 8));
  t.setAttribute("text-anchor", "end");
  t.setAttribute("pointer-events", "none");
  t.style.fontSize = "11px";
  t.style.fontWeight = "700";
  t.style.fill = "currentColor";
  t.style.opacity = "0.7";
  t.textContent = `+${count}`;
  body.appendChild(t);
}
