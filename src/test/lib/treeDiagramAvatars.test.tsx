/**
 * @vitest-environment node
 */
import { Document, renderToBuffer } from "@react-pdf/renderer";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { renderTreePages } from "@/lib/pdf/ClanBookPdf";
import { setPdfAssets } from "@/lib/pdf/pdfAssets";
import { ensurePdfFontRegistered } from "@/lib/pdf/registerFont";

const pub = (p: string) => resolve(__dirname, "../../../public", p);

type P = Parameters<typeof renderTreePages>[0]["roots"][number];
const person = (id: string, name: string, gender: "M" | "F", gen: number): P =>
  ({ id, full_name: name, gender, generation: gen, is_living: false, birth_date: "1900-01-01", death_date: "1970-01-01" }) as unknown as P;

async function render(withPhotos: boolean): Promise<string> {
  setPdfAssets({
    font400: pub("fonts/be-vietnam-pro-400.ttf"),
    font600: pub("fonts/be-vietnam-pro-400.ttf"),
    nameFonts: {},
    avatarM: pub("avatars/male.png"),
    avatarF: pub("avatars/female.png"),
  });
  ensurePdfFontRegistered();
  const a = person("a", "Trần Kinh", "M", 1);
  const b = person("b", "Trần Hấp", "M", 2);
  const c = person("c", "Trần Lý", "F", 2);
  const personById = new Map([a, b, c].map((p) => [p.id, p]));
  const doc = (
    <Document>
      {renderTreePages({
        roots: [a],
        childrenByParent: new Map([["a", ["b", "c"]]]),
        personById,
        spousesByPerson: new Map(),
        genOffset: 0,
        singlePage: true,
        photoByPersonId: withPhotos ? new Map([["b", pub("avatars/male-royal.png")]]) : undefined,
      })}
    </Document>
  );
  const buf = await renderToBuffer(doc);
  return buf.toString("latin1");
}

describe("sơ đồ cây PDF có avatar trên từng ô", () => {
  it("vẽ ảnh cho MỌI ô (ảnh mặc định theo giới tính khi chưa có ảnh); không còn ô chỉ có chữ", async () => {
    const pdf = await render(false);
    expect(pdf.startsWith("%PDF")).toBe(true);
    // Mỗi ảnh trong PDF là một XObject Image; 3 ô = ít nhất 2 ảnh khác nhau (nam, nữ) được nhúng.
    const images = pdf.match(/\/Subtype \/Image/g) ?? [];
    expect(images.length).toBeGreaterThanOrEqual(2);
  });

  it("có ảnh thật cho một người thì nhúng thêm ảnh đó", async () => {
    const without = ((await render(false)).match(/\/Subtype \/Image/g) ?? []).length;
    const withPhoto = ((await render(true)).match(/\/Subtype \/Image/g) ?? []).length;
    expect(withPhoto).toBeGreaterThan(without);
  });
});
