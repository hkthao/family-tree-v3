import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// @ts-expect-error — script .mjs thuần, không có kiểu.
import { build } from "../../../scripts/build-landing-legal.mjs";

const root = join(__dirname, "../../..");

describe("trang pháp lý tĩnh của landing", () => {
  const built = build() as Record<string, string>;

  it("khớp nguồn TSX (lệch thì chạy: node scripts/build-landing-legal.mjs)", () => {
    for (const [file, html] of Object.entries(built)) {
      expect(readFileSync(join(root, file), "utf8"), file).toBe(html);
    }
  });

  it("không trỏ sang app (giapha.thaohk.com) ngoài chữ nhắc tên và cấu hình thống kê", () => {
    for (const [file, html] of Object.entries(built)) {
      const links = [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
      expect(links.filter((l) => l.includes("giapha.thaohk.com")), file).toEqual([]);
    }
  });
});
