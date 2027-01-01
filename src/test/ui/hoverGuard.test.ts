import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import postcss from "postcss";
import { describe, expect, it } from "vitest";
// @ts-expect-error -- cấu hình build viết bằng JS
import { guardHover } from "../../../postcss.config.js";

const run = (css: string) => postcss([guardHover]).process(css, { from: undefined }).css.replace(/\s+/g, " ");

describe("hover chỉ tắt trên điện thoại", () => {
  it("bọc quy tắc :hover, giữ lại phần không phải hover", () => {
    expect(run(".a:hover, .a:focus-visible { color: red }")).toMatch(
      /^\.a:focus-visible \{ color: red \} ?@media \(hover: hover\), \(any-hover: hover\), \(min-width: 1024px\) \{ ?\.a:hover \{ color: red \}/,
    );
  });
  it("bọc cả khi có thêm :not(:hover) ở phần khác", () => {
    expect(run(".a:hover:not(.b:hover) { color: red }")).toMatch(/^@media \(hover: hover\)/);
  });
  it("đổi chốt viết tay sang cùng điều kiện", () => {
    for (const q of ["(hover: hover)", "(hover: hover) and (pointer: fine)"]) {
      expect(run(`@media ${q} { .a:hover { color: red } }`)).toMatch(/^@media \(hover: hover\), \(any-hover: hover\), \(min-width: 1024px\) \{/);
    }
  });
  it("không đụng quy tắc đã bọc, :not(:hover), hay tên lớp có chữ hover", () => {
    for (const css of [
      ".a:not(:hover) { color: red }",
      '.list > [class*="hover:bg-"] { color: red }',
      ".lg\\:hover { color: red }",
    ]) expect(run(css)).toBe(css);
  });
});

describe("màu hover dùng chung", () => {
  it("không viết riêng màu hover trung tính, dùng hover:bg-hover", () => {
    const files = (readdirSync("src", { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f) && !f.startsWith("test"));
    const bad = files.filter((f) => /hover\]?:bg-(soft|secondary|muted)(?![\w-])/.test(readFileSync(join("src", f), "utf8")));
    expect(bad).toEqual([]);
  });
});
