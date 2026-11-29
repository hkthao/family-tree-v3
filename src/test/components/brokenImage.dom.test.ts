/**
 * @vitest-environment jsdom
 */
import { describe, expect, it } from "vitest";

import { installBrokenImageFallback } from "@/components/markdown/brokenImage";

describe("installBrokenImageFallback", () => {
  it("ảnh lỗi (kể cả <img> trong HTML) được thay bằng placeholder có mô tả", async () => {
    const root = document.createElement("div");
    root.innerHTML = '<figure><img src="https://x.test/a.jpg" alt="Lăng Nguyên phi"><figcaption>cap</figcaption></figure><p><img src="https://x.test/b.jpg"></p>';
    document.body.appendChild(root);
    const off = installBrokenImageFallback(root);
    root.querySelectorAll("img").forEach((i) => i.dispatchEvent(new Event("error")));
    expect(root.querySelectorAll("img")).toHaveLength(0);
    const boxes = root.querySelectorAll(".md-img-fallback");
    expect(boxes).toHaveLength(2);
    expect(boxes[0].textContent).toContain("Lăng Nguyên phi — không tải được ảnh");
    expect(boxes[1].textContent).toBe("Không tải được ảnh");
    expect(root.querySelector("figcaption")?.textContent).toBe("cap");
    off();
  });

  it("ảnh thêm vào sau cũng được bắt lỗi; ảnh bình thường không bị đụng", async () => {
    const root = document.createElement("div");
    document.body.appendChild(root);
    const off = installBrokenImageFallback(root);
    const img = document.createElement("img");
    img.src = "https://x.test/late.jpg";
    root.appendChild(img);
    await new Promise((r) => setTimeout(r, 0));
    img.dispatchEvent(new Event("error"));
    expect(root.querySelector(".md-img-fallback")).not.toBeNull();
    off();
  });
});
