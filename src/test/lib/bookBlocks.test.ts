import { describe, expect, it } from "vitest";

import { parseBookBlocks } from "@/lib/pdf/bookSections";

describe("parseBookBlocks: Markdown trong sổ gia phả", () => {
  it("tách tiêu đề, gạch đầu dòng, trích dẫn, đoạn văn", () => {
    const b = parseBookBlocks("# Lớn\n## Nhỏ\n- một\n* hai\n> lời\n\nĐoạn **đậm** và [link](https://a.vn)\n---");
    expect(b).toEqual([
      { kind: "h", level: 1, text: "Lớn" },
      { kind: "h", level: 2, text: "Nhỏ" },
      { kind: "li", text: "một" },
      { kind: "li", text: "hai" },
      { kind: "quote", text: "lời" },
      { kind: "p", text: "Đoạn **đậm** và link" },
    ]);
  });
  it("văn bản thường (không Markdown) giữ nguyên từng dòng", () => {
    expect(parseBookBlocks("Dòng 1\nDòng 2")).toEqual([
      { kind: "p", text: "Dòng 1" },
      { kind: "p", text: "Dòng 2" },
    ]);
  });
});
