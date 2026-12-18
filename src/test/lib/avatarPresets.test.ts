import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { AVATAR_PRESET_GROUPS, isPresetAvatar, presetUrl } from "@/lib/avatarPresets";
import { shrinkExternalImage } from "@/lib/imageUrl";

describe("ảnh đại diện mẫu", () => {
  it("mỗi ảnh trong danh sách đều có file, không trùng", () => {
    const names = AVATAR_PRESET_GROUPS.flatMap((g) => [...g.male, ...g.female]);
    expect(new Set(names).size).toBe(names.length);
    for (const n of names) expect(existsSync(`public/avatar-mau/${n}.webp`), n).toBe(true);
  });

  it("lưu link https đầy đủ, hiển thị từ chính trang đang mở", () => {
    const url = presetUrl("to-nam-1");
    expect(url.startsWith("https://")).toBe(true);
    expect(isPresetAvatar(url)).toBe(true);
    expect(isPresetAvatar("c1/p1.jpg")).toBe(false);
    expect(shrinkExternalImage(url)).toBe("/avatar-mau/to-nam-1.webp");
  });
});
