import { CHIP_TONE_CLASS } from "@/components/Chip";
import { isPersonRole, PERSON_ROLES } from "@/lib/personRoles";

export function drawPersonRole(
  card: Element,
  role: unknown,
  width: number,
  tall: boolean,
  avatar: boolean,
  isRoot = false,
  topOffset = 0,
) {
  card.querySelectorAll(".person-role-chip").forEach((chip) => chip.remove());
  const body = card.querySelector(".card-body");
  if (!body) return false;

  const chips = [
    ...(isRoot ? [{ label: "Thuỷ tổ", tone: "violet" as const }] : []),
    ...(isPersonRole(role) ? [PERSON_ROLES[role]] : []),
  ];
  const widths = chips.map(({ label }) =>
    Math.min(width - 12, label.length * 6 + 10),
  );
  const rowWidth =
    widths.reduce((total, badgeWidth) => total + badgeWidth, 0) +
    4 * (chips.length - 1);
  let rightX = width - rowWidth - 6;
  chips.forEach(({ label, tone }, index) => {
    const ns = "http://www.w3.org/2000/svg";
    const group = document.createElementNS(ns, "g");
    const badge = document.createElementNS(ns, "rect");
    const labelNode = document.createElementNS(ns, "text");
    const badgeWidth = widths[index];
    const x = tall ? (width - badgeWidth) / 2 : rightX;
    const y = (tall && avatar ? 58 : 6 + topOffset) + (tall ? index * 17 : 0);
    rightX += badgeWidth + 4;

    group.setAttribute("class", `person-role-chip ${CHIP_TONE_CLASS[tone]}`);
    group.setAttribute("pointer-events", "none");
    badge.setAttribute("x", String(x));
    badge.setAttribute("y", String(y));
    badge.setAttribute("width", String(badgeWidth));
    badge.setAttribute("height", "16");
    badge.setAttribute("rx", "8");
    badge.setAttribute("fill", "currentColor");
    badge.setAttribute("fill-opacity", "0.14");
    badge.setAttribute("stroke", "currentColor");
    badge.setAttribute("stroke-opacity", "0.35");
    labelNode.setAttribute("x", String(x + badgeWidth / 2));
    labelNode.setAttribute("y", String(y + 11));
    labelNode.setAttribute("text-anchor", "middle");
    labelNode.style.cssText =
      "font-size:10px;font-weight:700;fill:currentColor";
    labelNode.textContent = label;
    group.append(badge, labelNode);
    body.append(group);
  });
  return chips.length > 0;
}
