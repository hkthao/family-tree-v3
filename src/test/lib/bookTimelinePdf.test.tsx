/**
 * @vitest-environment node
 */
import { Document, renderToBuffer } from "@react-pdf/renderer";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { TimelinePages } from "@/lib/pdf/ClanBookPdf";
import { setPdfAssets } from "@/lib/pdf/pdfAssets";
import { ensurePdfFontRegistered } from "@/lib/pdf/registerFont";

const pub = (p: string) => resolve(__dirname, "../../../public", p);

describe("trang Dòng thời gian trong sổ PDF", () => {
  it("dựng được trang trục dọc với nhiều mốc (kèm bối cảnh tự soạn)", async () => {
    setPdfAssets({
      font400: pub("fonts/be-vietnam-pro-400.ttf"),
      font600: pub("fonts/be-vietnam-pro-400.ttf"),
      nameFonts: {},
      avatarM: pub("avatars/male.png"),
      avatarF: pub("avatars/female.png"),
    });
    ensurePdfFontRegistered();
    const items = Array.from({ length: 9 }, (_, i) => ({
      id: `m${i}`,
      year: 1890 + i * 17,
      era: i % 2 ? "Giáp Thìn" : null,
      title: i === 3 ? "Ra mắt gia phả số của dòng họ" : `Mốc số ${i + 1} của dòng họ`,
      body: "Cụ tổ khai khẩn vùng đất mới, dựng nhà thờ họ và lập gia phả đầu tiên. ".repeat(i % 3 === 0 ? 4 : 1),
      contextTitle: i % 2 ? "Bối cảnh" : null,
      contextBullets: i % 2 ? ["Việt Nam bước vào thế kỷ mới", "Làng xã đổi thay"] : [],
    }));
    const buf = await renderToBuffer(
      <Document>
        <TimelinePages items={items} />
      </Document>,
    );
    expect(buf.toString("latin1").startsWith("%PDF")).toBe(true);
    if (process.env.TL_OUT) writeFileSync(process.env.TL_OUT, buf);
  });
});
