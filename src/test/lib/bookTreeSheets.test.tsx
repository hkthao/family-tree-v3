import { isValidElement, type ReactElement } from "react";
import { describe, expect, it } from "vitest";

import { renderTreePages } from "@/lib/pdf/ClanBookPdf";
import type { PersonDetail } from "@/lib/queries/persons";

const person = (id: string, generation: number) =>
  ({ id, generation, full_name: id, gender: "M" }) as PersonDetail;

type SheetProps = { roots: PersonDetail[]; memberFilter?: Set<string> };

describe("chia tờ sơ đồ cây khi đông con", () => {
  it("40 con + gốc thứ hai: không tờ nào quá 16 con, không mất ai", () => {
    const root = person("root", 1);
    const other = person("other", 1);
    const kids = Array.from({ length: 40 }, (_, i) => person(`kid-${i + 1}`, 2));
    const all = [root, other, ...kids];

    const pages = renderTreePages({
      roots: [root, other],
      childrenByParent: new Map([["root", kids.map((k) => k.id)]]),
      personById: new Map(all.map((p) => [p.id, p])),
      spousesByPerson: new Map(),
      genOffset: 0,
    }) as ReactElement<SheetProps>[];

    const members = pages.filter(isValidElement).map((p) => p.props.memberFilter!);
    expect(members).toHaveLength(3);
    for (const set of members) {
      expect([...set].filter((id) => id.startsWith("kid-")).length).toBeLessThanOrEqual(16);
    }
    expect(new Set(members.flatMap((set) => [...set]))).toEqual(new Set(all.map((p) => p.id)));
  });
});
