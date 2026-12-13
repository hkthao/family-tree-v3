import { CHIP_TONE_CLASS } from "@/components/Chip";
import { isPersonRole, PERSON_ROLES } from "@/lib/personRoles";
import { rootRoleText, roleText } from "@/lib/personRoleText";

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
    ...(isRoot ? [{ label: rootRoleText(), tone: "violet" as const }] : []),
    ...(isPersonRole(role)
      ? [{ label: roleText(role)!, tone: PERSON_ROLES[role].tone }]
      : []),
  ];
  // Cỡ chữ tự thu nhỏ để TẤT CẢ chip nằm trên MỘT hàng (tối đa 10px, sàn 6.5px).
  const GAP = 3;
  const PAD = 8;
  const totalChars = chips.reduce((n, c) => n + c.label.length, 0);
  const avail = width - 10 - PAD * chips.length - GAP * (chips.length - 1);
  const fs = Math.max(6.5, Math.min(10, avail / Math.max(1, totalChars) / 0.6));
  const chipH = Math.round(fs + 7);
  const widths = chips.map(({ label }) =>
    Math.min(width - 12, label.length * 0.6 * fs + PAD),
  );
  const rowWidth =
    widths.reduce((total, badgeWidth) => total + badgeWidth, 0) +
    GAP * (chips.length - 1);
  let cursorX = tall ? (width - rowWidth) / 2 : width - rowWidth - 6;
  chips.forEach(({ label, tone }, index) => {
    const ns = "http://www.w3.org/2000/svg";
    const group = document.createElementNS(ns, "g");
    const badge = document.createElementNS(ns, "rect");
    const labelNode = document.createElementNS(ns, "text");
    const badgeWidth = widths[index];
    const x = cursorX;
    const y = tall && avatar ? 58 : 6 + topOffset;
    cursorX += badgeWidth + GAP;

    group.setAttribute("class", `person-role-chip ${CHIP_TONE_CLASS[tone]}`);
    group.setAttribute("pointer-events", "none");
    badge.setAttribute("x", String(x));
    badge.setAttribute("y", String(y));
    badge.setAttribute("width", String(badgeWidth));
    badge.setAttribute("height", String(chipH));
    badge.setAttribute("rx", String(chipH / 2));
    badge.setAttribute("fill", "currentColor");
    badge.setAttribute("fill-opacity", "0.14");
    badge.setAttribute("stroke", "currentColor");
    badge.setAttribute("stroke-opacity", "0.35");
    labelNode.setAttribute("x", String(x + badgeWidth / 2));
    labelNode.setAttribute("y", String(y + chipH / 2 + fs * 0.35));
    labelNode.setAttribute("text-anchor", "middle");
    labelNode.style.cssText = `font-size:${fs}px;font-weight:700;fill:currentColor`;
    labelNode.textContent = label;
    group.append(badge, labelNode);
    body.append(group);
  });
  return chips.length > 0;
}
