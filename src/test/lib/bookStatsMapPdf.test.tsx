/**
 * @vitest-environment node
 */
import { Document, renderToBuffer } from "@react-pdf/renderer";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { ClanMapPage, ClanStatsPage } from "@/lib/pdf/ClanBookPdf";
import { computeStats, genealogyStatRows } from "@/lib/genealogy/analysis";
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
        <ClanStatsPage
          persons={[
            { id: "a", gender: "M", is_living: false, generation: 1, birth_lunar_year: 1900, death_lunar_year: 1985, education: "Cử nhân", death_anniv_lunar_month: 3 },
            { id: "b", gender: "F", is_living: false, generation: 1, birth_lunar_year: 1905, death_lunar_year: 1960 },
            { id: "c", gender: "M", is_living: false, generation: 2, birth_lunar_year: 1940, death_lunar_year: 1947, death_circumstance: "hy_sinh", occupation: "Giáo viên" },
          ]}
          families={[{ id: "f", husband_id: "a", wife_id: "b" }]}
          genOffset={0}
        />
        <ClanMapPage counts={{ "01": 14, "38": 9, "79": 22, "48": 5, "46": 3, "40": 7 }} />
      </Document>,
    );
    expect(buf.toString("latin1").startsWith("%PDF")).toBe(true);
    if (process.env.TL_OUT) writeFileSync(process.env.TL_OUT, buf);
  });
});

describe("genealogyStatRows", () => {
  it("in đủ các chỉ số có dữ liệu, bỏ nhóm tuỳ chọn rỗng", () => {
    const empty = genealogyStatRows(
      computeStats([{ id: "a", full_name: "A", gender: "M", is_living: true }], []),
    ).map((r) => r[0]);
    expect(empty).toEqual([
      "Tổng số người (còn sống / đã mất)",
      "Nam / nữ",
      "Số cuộc hôn nhân đã ghi",
      "Người kết hôn từ 2 lần (trong đó nam có từ 2 vợ)",
    ]);
    const full = genealogyStatRows(
      computeStats(
        [
          { id: "a", full_name: "A", gender: "M", is_living: false, birth_year: 1900, death_year: 1985, education: "Cử nhân", has_anniversary: true },
          { id: "c", full_name: "C", gender: "M", is_living: false, birth_year: 1940, death_year: 1947, death_circumstance: "hy_sinh", occupation: "GV" },
        ],
        [],
      ),
    ).map((r) => r[0]);
    expect(full).toEqual(
      expect.arrayContaining([
        expect.stringContaining("Thọ từ 60"),
        "Mất lúc từ 10 tuổi trở xuống",
        "Hy sinh / chết trận / mất tích",
        "Người có học vị, đỗ đạt",
        "Người có ghi nghề nghiệp, chức vụ",
        "Người đã mất có ngày giỗ",
      ]),
    );
  });
});
