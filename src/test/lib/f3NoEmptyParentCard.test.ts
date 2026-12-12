import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Mọi nơi dựng cây bằng family-chart PHẢI tắt ô "?" của gia đình chỉ có một người cha / mẹ (setSingleParentEmptyCard(false)).
 * Gia phả Việt thường không ghi vợ; thiếu dòng này thì cây hiện ô vợ dấu hỏi — lỗi đã gặp ở trang Chia sẻ (bản PDF thì không bị).
 */
function walk(dir: string, out: string[] = []): string[] {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.tsx?$/.test(n)) out.push(p);
  }
  return out;
}

describe("family-chart: không hiện ô '?' cho gia đình chỉ có một người cha / mẹ", () => {
  const files = walk(join(process.cwd(), "src")).filter(
    (f) =>
      !f.includes(`${join("src", "test")}`) &&
      /\.createChart\(|createChart: \(/.test(readFileSync(f, "utf8")),
  );

  it("tìm thấy các nơi dựng cây", () => {
    expect(files.length).toBeGreaterThanOrEqual(5);
  });

  for (const f of files) {
    it(`${f.split("src/")[1]} gọi setSingleParentEmptyCard(false)`, () => {
      expect(readFileSync(f, "utf8")).toMatch(
        /setSingleParentEmptyCard\(false\)/,
      );
    });
  }
});
