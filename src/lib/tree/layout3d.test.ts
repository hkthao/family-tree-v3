import { describe, expect, it } from "vitest";

import {
  layoutFamilyTree,
  SPOUSE_STEP,
  type LayoutLink,
  type Placed,
} from "./layout3d";

const blood = (id: string) => ({ id, inLaw: false });
const inLaw = (id: string) => ({ id, inLaw: true });
const parent = (source: string, target: string): LayoutLink => ({
  source,
  target,
  kind: "parent",
});
const marry = (source: string, target: string): LayoutLink => ({
  source,
  target,
  kind: "marriage",
});

const gap = (a: Placed, b: Placed) => Math.hypot(a.x - b.x, a.z - b.z);

describe("layoutFamilyTree", () => {
  it("đặt vợ chồng cạnh nhau, con ở vòng ngoài và đời dưới", () => {
    const at = layoutFamilyTree(
      [blood("bo"), inLaw("me"), blood("c1"), blood("c2")],
      [marry("bo", "me"), parent("bo", "c1"), parent("bo", "c2")],
    );
    expect(gap(at.get("me")!, at.get("bo")!)).toBeCloseTo(SPOUSE_STEP);
    expect(at.get("c1")!.depth).toBe(1);
    expect(Math.hypot(at.get("c1")!.x, at.get("c1")!.z)).toBeGreaterThan(0);
  });

  it("không để hai người cùng đời đè lên nhau", () => {
    const nodes = [blood("g")];
    const links: LayoutLink[] = [];
    for (const c of ["a", "b", "c"]) {
      nodes.push(blood(c), inLaw(`${c}-v`));
      links.push(parent("g", c), marry(c, `${c}-v`));
      for (let i = 0; i < 4; i++) {
        nodes.push(blood(`${c}${i}`));
        links.push(parent(c, `${c}${i}`));
      }
    }
    const at = layoutFamilyTree(nodes, links);
    expect(at.size).toBe(nodes.length);
    for (const depth of [1, 2]) {
      const ring = [...at.values()].filter((p) => p.depth === depth);
      ring.forEach((a, i) =>
        ring
          .slice(i + 1)
          .forEach((b) =>
            expect(gap(a, b)).toBeGreaterThanOrEqual(SPOUSE_STEP - 0.001),
          ),
      );
    }
  });

  it("vẫn xếp đủ người khi có vòng quan hệ", () => {
    const at = layoutFamilyTree(
      [blood("a"), blood("b")],
      [parent("a", "b"), parent("b", "a")],
    );
    expect(at.size).toBe(2);
  });
});
