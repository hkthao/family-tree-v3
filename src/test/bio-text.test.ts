import { describe, expect, it } from "vitest";

import { parseBio } from "@/components/BioText";

describe("parseBio", () => {
  it("ẩn mục không có nội dung", () => {
    const blocks = parseBio("## Tóm lược\nA\n\n## Xuất thân\n\n## Lên ngôi\nB\n\n## Gia quyến\n");
    expect(blocks.filter((b) => b.kind === "h").map((b) => (b as { text: string }).text)).toEqual([
      "Tóm lược",
      "Lên ngôi",
    ]);
  });
});

describe("bioToPlainText", () => {
  it("bỏ ## và mục trống cho PDF", async () => {
    const { bioToPlainText } = await import("@/lib/bio");
    const out = bioToPlainText("## Tóm lược\nA\n\n## Xuất thân\n\n## Lên ngôi\nB\n\n## Sự nghiệp theo năm\n- Năm X: C\n\nTheo: Nguồn");
    expect(out).not.toMatch(/##/);
    expect(out).toContain("A");
    expect(out).toContain("Lên ngôi: B");
    expect(out).toContain("• Năm X: C");
    expect(out).not.toContain("Xuất thân");
    expect(bioToPlainText("Tiểu sử thường")).toBe("Tiểu sử thường");
  });
});

describe("tiểu sử Markdown mở rộng", () => {
  it("nhận danh sách số, trích dẫn, bỏ **đậm** khi ra chữ thường", async () => {
    const { parseBio, bioToPlainText, hasBioMarkdown } = await import("@/lib/bio");
    const src = "Ông là **Trần Văn A**.\n\n1. Sinh năm 1900\n2. Mất năm 1980\n\n> Sống có nghĩa";
    expect(hasBioMarkdown(src)).toBe(true);
    expect(hasBioMarkdown("Tiểu sử thường, không ký hiệu")).toBe(false);
    expect(parseBio(src).map((b) => b.kind)).toEqual(["p", "ol", "q"]);
    const out = bioToPlainText(src);
    expect(out).not.toContain("**");
    expect(out).toContain("1. Sinh năm 1900");
  });
});

describe("tiểu sử cho PDF: liên kết và URL dài", () => {
  it("[Nguồn](url) thành 'Nguồn (tên miền)' dù cả tiểu sử không có ký hiệu Markdown khác", async () => {
    const { bioToPlainText, hasBioMarkdown } = await import("@/lib/bio");
    const src = "Được nêu là hoàng tử.\n[- Nguồn](https://scov.gov.vn/dong-bao-vnon/doi-song/di-tim-dong-ho-ly-o-han-quoc-ky-1-hoang-tu-ly-long-tuong)";
    expect(hasBioMarkdown(src)).toBe(true);
    const out = bioToPlainText(src);
    expect(out).not.toContain("](");
    expect(out).not.toContain("https://");
    expect(out).toContain("- Nguồn (scov.gov.vn)");
  });
  it("softWrapLongTokens: chèn điểm ngắt trong chuỗi dài, chuỗi ngắn giữ nguyên", async () => {
    const { softWrapLongTokens } = await import("@/lib/bio");
    expect(softWrapLongTokens("ngắn gọn thôi")).toBe("ngắn gọn thôi");
    const w = softWrapLongTokens("https://vi.wikisource.org/wiki/Biên_dịch:Việt_sử_lược/Quyển_hạ");
    expect(w).toContain("/​");
    expect(w.replace(/​/g, "")).toBe("https://vi.wikisource.org/wiki/Biên_dịch:Việt_sử_lược/Quyển_hạ");
  });
});
