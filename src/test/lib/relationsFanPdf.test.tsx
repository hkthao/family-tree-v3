/**
 * @vitest-environment node
 */
import { renderToBuffer } from "@react-pdf/renderer";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { RelationsPdf } from "@/lib/pdf/RelationsPdf";
import {
  buildRelationsIndex,
  buildRelationsReport,
  type RelFamily,
  type RelPerson,
} from "@/lib/relations";
import type { ClanDetail } from "@/lib/queries/clan-detail";
import { fitNameEm, glyphWidth, textWidthEm } from "@/lib/pdf/FanChartPdf";
import { setPdfAssets } from "@/lib/pdf/pdfAssets";
import { ensurePdfFontRegistered } from "@/lib/pdf/registerFont";

const pub = (p: string) => resolve(__dirname, "../../../public", p);

// Cây giả: người gốc có tổ tiên 6 đời (mỗi người đều có cha mẹ), tên có dấu tiếng Việt.
function ancestry(gens: number) {
  const names = [
    "Nguyễn Văn An",
    "Trần Thị Bình",
    "Lê Hữu Cường",
    "Phạm Thị Dung",
    "Hoàng Minh Đức",
  ];
  const persons: {
    id: string;
    full_name: string;
    gender: "M" | "F";
    is_living: boolean;
    generation: number | null;
    birth_date: string;
    death_date: string | null;
    birth_family_id: string | null;
  }[] = [];
  const families: { id: string; husband_id: string; wife_id: string }[] = [];
  let n = 0;
  const mk = (gen: number, g: "M" | "F"): string => {
    const id = `p${n++}`;
    const fam = gen < gens - 1 ? `f${id}` : null;
    persons.push({
      id,
      full_name: gen === 0 ? "Nguyễn Hoàng Minh Quân" : `${names[n % 5]} ${n}`,
      gender: g,
      is_living: gen === 0,
      generation: gens - gen,
      birth_date: `${1990 - gen * 25}-01-01`,
      death_date: gen ? `${2050 - gen * 25}-01-01` : null,
      birth_family_id: fam,
    });
    if (fam) {
      const h = mk(gen + 1, "M");
      const w = mk(gen + 1, "F");
      families.push({ id: fam, husband_id: h, wife_id: w });
    }
    return id;
  };
  const root = mk(0, "M");
  return { persons, families, root };
}

/** Dựng PDF Tra cứu quan hệ của `rootId` kèm trang Biểu đồ quạt. */
function relationsWithFan(
  persons: ReturnType<typeof ancestry>["persons"],
  families: { id: string; husband_id: string | null; wife_id: string | null }[],
  rootId: string,
  direction: "ancestors" | "descendants",
  gens: number,
) {
  const rel: RelPerson[] = persons.map((p) => ({
    ...p,
    is_root: false,
    birth_order: null,
    birth_place: null,
    burial_place: null,
    lifespan_years: null,
  }));
  const relFam: RelFamily[] = families.map((f) => ({
    ...f,
    spouse_order: null,
    created_at: null,
  }));
  const idx = buildRelationsIndex(rel, relFam);
  const report = buildRelationsReport(idx, idx.byId.get(rootId)!, 0);
  return (
    <RelationsPdf
      clan={{ id: "c", name: "Họ Nguyễn" } as unknown as ClanDetail}
      report={report}
      genOffset={0}
      generatedAt={new Date("2026-12-11")}
      fan={{ pages: [{ direction, gens }], persons: rel, families: relFam }}
    />
  );
}

describe("trang Biểu đồ quạt trong PDF Tra cứu quan hệ", () => {
  it("ước lượng độ rộng chữ và rút tên cho vừa", () => {
    expect(glyphWidth("i")).toBeLessThan(glyphWidth("a"));
    expect(glyphWidth("m")).toBeGreaterThan(glyphWidth("a"));
    expect(fitNameEm("Nguyễn Văn An", 100)).toBe("Nguyễn Văn An");
    const cut = fitNameEm(
      "Nguyễn Hoàng Minh Quân",
      textWidthEm("Minh Quân") + 0.01,
    );
    expect(cut).toBe("Minh Quân");
    expect(fitNameEm("Nguyễn Hoàng Minh Quân", 1.2).endsWith("…")).toBe(true);
  });

  it("dựng được cả hai hướng, 4 và 6 đời", async () => {
    setPdfAssets({
      font400: pub("fonts/be-vietnam-pro-400.ttf"),
      font600: pub("fonts/be-vietnam-pro-400.ttf"),
      nameFonts: {},
      avatarM: pub("avatars/male.png"),
      avatarF: pub("avatars/female.png"),
    });
    ensurePdfFontRegistered();
    const a = ancestry(6);
    const buf = await renderToBuffer(
      relationsWithFan(a.persons, a.families, a.root, "ancestors", 6),
    );
    const buf4 = await renderToBuffer(
      relationsWithFan(a.persons, a.families, a.root, "ancestors", 4),
    );
    const bufD = await renderToBuffer(
      relationsWithFan(a.persons, a.families, "p62", "descendants", 5),
    );
    expect(buf4.toString("latin1").startsWith("%PDF")).toBe(true);
    expect(bufD.toString("latin1").startsWith("%PDF")).toBe(true);
    expect(buf.toString("latin1").startsWith("%PDF")).toBe(true);
    if (process.env.TL_OUT) writeFileSync(process.env.TL_OUT, buf);
  });

  it("dòng họ đông: khổ trang tự nới, nhỏ thì vẫn A4", async () => {
    setPdfAssets({
      font400: pub("fonts/be-vietnam-pro-400.ttf"),
      font600: pub("fonts/be-vietnam-pro-400.ttf"),
      nameFonts: {},
      avatarM: pub("avatars/male.png"),
      avatarF: pub("avatars/female.png"),
    });
    ensurePdfFontRegistered();
    // Một người 60 con, mỗi con 6 con, mỗi cháu 3 con → hơn 1.300 ô.
    const persons: ReturnType<typeof ancestry>["persons"] = [];
    const families: {
      id: string;
      husband_id: string;
      wife_id: string | null;
    }[] = [];
    let n = 0;
    const mk = (gen: number, fam: string | null): string => {
      const id = `x${n++}`;
      persons.push({
        id,
        full_name: `Nguyễn Văn ${id}`,
        gender: n % 2 ? "M" : "F",
        is_living: false,
        generation: gen,
        birth_date: "1900-01-01",
        death_date: "1970-01-01",
        birth_family_id: fam,
      });
      const kids = gen === 0 ? 60 : gen === 1 ? 6 : gen === 2 ? 3 : 0;
      if (kids) {
        const f = `fam${id}`;
        families.push({ id: f, husband_id: id, wife_id: null });
        for (let i = 0; i < kids; i++) mk(gen + 1, f);
      }
      return id;
    };
    const root = mk(0, null);
    const t0 = Date.now();
    const buf = await renderToBuffer(
      relationsWithFan(persons, families, root, "descendants", 5),
    );
    const sizes = [
      ...buf
        .toString("latin1")
        .matchAll(/\/MediaBox \[\s*0 0 ([\d.]+) ([\d.]+)\s*\]/g),
    ];
    // Sau trang quạt còn các trang tra số → tên, nên lấy trang rộng nhất.
    const media = [...sizes].sort((a, b) => Number(b[1]) - Number(a[1]))[0];
    expect(media).not.toBeNull();
    expect(Number(media![1])).toBeGreaterThan(842); // hơn khổ A4
    expect(Number(media![1])).toBeLessThanOrEqual(14400);
    if (process.env.TL_OUT)
      writeFileSync(process.env.TL_OUT.replace(/\.pdf$/, "-big.pdf"), buf);
    expect(Date.now() - t0).toBeLessThan(60_000);
  }, 90_000);

  it("kèm cả tổ tiên lẫn con cháu: hai trang quạt, tổ tiên trước", async () => {
    setPdfAssets({
      font400: pub("fonts/be-vietnam-pro-400.ttf"),
      font600: pub("fonts/be-vietnam-pro-400.ttf"),
      nameFonts: {},
      avatarM: pub("avatars/male.png"),
      avatarF: pub("avatars/female.png"),
    });
    ensurePdfFontRegistered();
    const a = ancestry(5);
    const rel = a.persons.map((p) => ({
      ...p,
      is_root: false,
      birth_order: null,
      birth_place: null,
      burial_place: null,
      lifespan_years: null,
    }));
    const relFam = a.families.map((f) => ({
      ...f,
      spouse_order: null,
      created_at: null,
    }));
    const idx = buildRelationsIndex(rel, relFam);
    const report = buildRelationsReport(idx, idx.byId.get("p2")!, 0);
    const render = (
      pages: { direction: "ancestors" | "descendants"; gens: number }[],
    ) =>
      renderToBuffer(
        <RelationsPdf
          clan={{ id: "c", name: "Họ Nguyễn" } as unknown as ClanDetail}
          report={report}
          genOffset={0}
          generatedAt={new Date("2026-12-11")}
          fan={{ pages, persons: rel, families: relFam }}
        />,
      );
    const count = (b: Buffer) =>
      (b.toString("latin1").match(/\/Type \/Page[^s]/g) ?? []).length;
    const none = await render([]);
    const one = await render([{ direction: "ancestors", gens: 4 }]);
    const both = await render([
      { direction: "ancestors", gens: 4 },
      { direction: "descendants", gens: 3 },
    ]);
    expect(count(one)).toBe(count(none) + 1);
    expect(count(both)).toBe(count(none) + 2);
  });
});
