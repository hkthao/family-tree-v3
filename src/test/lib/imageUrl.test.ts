import { describe, expect, it } from "vitest";

import { shrinkExternalImage } from "@/lib/imageUrl";

describe("shrinkExternalImage", () => {
  it("ảnh gốc Wikimedia → thumbnail theo bề rộng", () => {
    expect(shrinkExternalImage("https://upload.wikimedia.org/wikipedia/commons/9/9d/Water_Papillon.jpg")).toBe(
      "https://upload.wikimedia.org/wikipedia/commons/thumb/9/9d/Water_Papillon.jpg/960px-Water_Papillon.jpg",
    );
    expect(shrinkExternalImage("https://upload.wikimedia.org/wikipedia/commons/a/a4/Ho%20phap.JPG", 640)).toBe(
      "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a4/Ho%20phap.JPG/640px-Ho%20phap.JPG",
    );
  });
  it("thumbnail sẵn, SVG, host khác, rỗng giữ nguyên", () => {
    const thumb = "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a4/X.jpg/960px-X.jpg";
    expect(shrinkExternalImage(thumb)).toBe(thumb);
    const svg = "https://upload.wikimedia.org/wikipedia/commons/a/a4/Map.svg";
    expect(shrinkExternalImage(svg)).toBe(svg);
    const px = "https://images.pexels.com/photos/1/pexels-photo-1.jpeg?auto=compress";
    expect(shrinkExternalImage(px)).toBe(px);
    expect(shrinkExternalImage(null)).toBeNull();
    expect(shrinkExternalImage("")).toBeNull();
  });
});
