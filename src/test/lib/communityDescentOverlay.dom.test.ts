// @vitest-environment jsdom
import { expect, it, vi } from "vitest";

import { observeDescentOverlay } from "@/features/community-tree/descentOverlay";
import type { DescentClaim } from "@/features/community-tree/types";

it("vẽ SVG theo thẻ đang hiện và cập nhật khi cây đổi vị trí hoặc thu gọn", async () => {
  const node = document.createElement("div");
  node.innerHTML = '<svg><g class="view"><g class="cards_view"></g></g></svg>';
  const cards = node.querySelector(".cards_view")!;

  function addCard(id: string, x: number, y: number) {
    const card = document.createElementNS("http://www.w3.org/2000/svg", "g");
    card.classList.add("card_cont");
    card.dataset.communityCard = id;
    const matrix = { e: x, f: y };
    Object.defineProperty(card, "transform", {
      value: { baseVal: { numberOfItems: 1, getItem: () => ({ matrix }) } },
    });
    cards.appendChild(card);
    return {
      card,
      move(newX: number, newY: number) {
        matrix.e = newX;
        matrix.f = newY;
        card.setAttribute("transform", `translate(${newX}, ${newY})`);
      },
    };
  }

  addCard("era:historic", 10, 20);
  addCard("era:modern", 100, 220);
  const claim: DescentClaim = {
    clan_id: "modern", clan_name: "Họ Nguyễn", ancestor_id: "ancestor", ancestor_name: "Nguyễn Văn An",
    ancestor_clan_id: "historic", ancestor_clan_name: "Họ Nguyễn thời Lê",
    ancestor_clan_category: null, ancestor_birth_year: 1520, gap: 8, evidence: "Bia đá",
  };
  const stop = observeDescentOverlay(node, () => [claim], () => ({ w: 100, h: 40 }), "vertical");
  const path = () => node.querySelector(".community-descent-overlay path");

  try {
    await vi.waitFor(() => expect(path()?.getAttribute("d")).toMatch(/^M 10,40 /));
    expect(path()?.getAttribute("stroke-dasharray")).toBe("7 5");
    expect(node.querySelector(".community-descent-overlay text")?.textContent).toBe("Tự khai · thất truyền 8 đời");

    const { card, move } = addCard("ancestor", 30, 60);
    await vi.waitFor(() => expect(path()?.getAttribute("d")).toMatch(/^M 30,80 /));
    move(40, 70);
    await vi.waitFor(() => expect(path()?.getAttribute("d")).toMatch(/^M 40,90 /));
    card.dataset.communityHidden = "true";
    await vi.waitFor(() => expect(path()).toBeNull());
    card.remove();
    await vi.waitFor(() => expect(path()?.getAttribute("d")).toMatch(/^M 10,40 /));
  } finally {
    stop?.();
  }
  expect(node.querySelector(".community-descent-overlay")).toBeNull();
});
