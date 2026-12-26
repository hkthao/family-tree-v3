import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/index.css", "utf8");

/** Mã hex ghi trong chú thích cạnh mỗi biến của một khối CSS (chỉ kiểm bảng màu đã chọn, không kiểm CSS tính toán). */
function vars(start: string): Record<string, string> {
  const from = css.indexOf(start);
  if (from < 0) throw new Error(`Không thấy khối CSS: ${start}`);
  const block = css.slice(from, css.indexOf("\n  }", from));
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+):[^;\n]*;\s*(?:\/\* )?(#[0-9A-F]{6})/g)].map((m) => [m[1], m[2]]),
  );
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const base = vars("  .dark {\n    /* Giao diện tối");
const raised = { ...base, ...vars('  html.dark:not([data-theme]) :is([role="dialog"]') };

describe.each([
  ["cơ sở", base],
  ["lớp nổi", raised],
])("tương phản giao diện tối — %s", (_name, v) => {
  it("chữ chính và chữ phụ đạt 7:1 trên thẻ", () => {
    expect(contrast(v.foreground, v.card)).toBeGreaterThanOrEqual(7);
    expect(contrast(v["muted-foreground"], v.card)).toBeGreaterThanOrEqual(7);
  });

  it("viền ô nhập đạt 3:1 với nền ô và với thẻ", () => {
    expect(contrast(v.input, v.muted)).toBeGreaterThanOrEqual(3);
    expect(contrast(v.input, v.card)).toBeGreaterThanOrEqual(3);
  });

  it("chữ trên nút chính đạt 4,5:1", () => {
    expect(contrast(v["primary-foreground"], v.primary)).toBeGreaterThanOrEqual(4.5);
  });
});
