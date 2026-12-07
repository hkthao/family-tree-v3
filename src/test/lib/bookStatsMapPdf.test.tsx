/**
 * @vitest-environment node
 */
import { Document, renderToBuffer } from "@react-pdf/renderer";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { ClanMapPage, ClanStatsPage } from "@/lib/pdf/ClanBookPdf";
import { setPdfAssets } from "@/lib/pdf/pdfAssets";
import { ensurePdfFontRegistered } from "@/lib/pdf/registerFont";

const pub = (p: string) => resolve(__dirname, "../../../public", p);

describe("trang Số liệu và Bản đồ dòng họ trong sổ PDF", () => {
  it("dựng được cả hai trang", async () => {
    setPdfAssets({
      font400: pub("fonts/be-vietnam-pro-400.ttf"),
      font600: pub("fonts/be-vietnam-pro-400.ttf"),
      nameFonts: {},
      avatarM: pub("avatars/male.png"),
      avatarF: pub("avatars/female.png"),
    });
    ensurePdfFontRegistered();
    const persons = Array.from({ length: 60 }, (_, i) => ({
      gender: (i % 5 === 0 ? "F" : "M") as "M" | "F",
      is_living: i > 35,
      generation: 1 + Math.floor(i / 10),
    }));
    const buf = await renderToBuffer(
      <Document>
        <ClanStatsPage persons={persons} genOffset={0} />
        <ClanMapPage counts={{ "01": 14, "38": 9, "79": 22, "48": 5, "46": 3, "40": 7 }} />
      </Document>,
    );
    expect(buf.toString("latin1").startsWith("%PDF")).toBe(true);
    if (process.env.TL_OUT) writeFileSync(process.env.TL_OUT, buf);
  });
});
