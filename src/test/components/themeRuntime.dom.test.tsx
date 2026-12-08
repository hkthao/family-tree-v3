// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

import { BUILTIN_THEMES } from "@/lib/themes/builtin";
import {
  getActiveTheme,
  pickBackground,
  reapplyThemes,
  setClanThemeChoice,
  setThemeDeviceOff,
  themeBackgrounds,
} from "@/lib/themes/runtime";

const inTet = new Date(2027, 1, 6); // mùng 1 Tết
const outTet = new Date(2026, 11, 2);

describe("runtime chủ đề", () => {
  beforeEach(() => {
    localStorage.clear();
    setThemeDeviceOff(false);
    setClanThemeChoice(null);
    vi.useRealTimers();
  });

  it("ngoài dòng họ (trang công khai khác, đăng nhập…): Tự động theo lịch như hành vi cũ", () => {
    expect(getActiveTheme(inTet)?.slug).toBe("tet");
    expect(getActiveTheme(outTet)).toBeNull();
  });

  it("dòng họ cố định Tết mà danh sách chưa tải: vẫn ra Tết gốc", () => {
    setClanThemeChoice({ mode: "fixed", themeId: "id-may-chu-chua-tai" });
    expect(getActiveTheme(outTet)?.slug).toBe("tet");
  });

  it("Tự động: Tết bật trong mùa, hết mùa về mặc định; gán data-theme + data-season", () => {
    vi.useFakeTimers({ now: inTet });
    reapplyThemes();
    expect(getActiveTheme()?.slug).toBe("tet");
    expect(document.documentElement.dataset.theme).toBe("tet");
    expect(document.documentElement.dataset.season).toBe("tet");
    vi.setSystemTime(outTet);
    reapplyThemes();
    expect(getActiveTheme()).toBeNull();
    expect(document.documentElement.dataset.theme).toBeUndefined();
  });

  it("Cố định: dùng chủ đề đã chọn ngoài mùa; Tắt thì không", () => {
    vi.useFakeTimers({ now: outTet });
    setClanThemeChoice({ mode: "fixed", themeId: BUILTIN_THEMES[0].id });
    expect(getActiveTheme()?.slug).toBe("tet");
    setClanThemeChoice({ mode: "off" });
    expect(getActiveTheme()).toBeNull();
  });

  it("lối thoát trợ năng tắt chủ đề trên thiết bị này", () => {
    vi.useFakeTimers({ now: inTet });
    setClanThemeChoice({ mode: "auto" });
    setThemeDeviceOff(true);
    expect(getActiveTheme()).toBeNull();
    expect(document.documentElement.dataset.season).toBeUndefined();
    setThemeDeviceOff(false);
    expect(getActiveTheme()?.slug).toBe("tet");
  });

  it("nền: chỉ khi dòng họ đã chọn và còn trong chủ đề", () => {
    const tet = BUILTIN_THEMES[0];
    expect(themeBackgrounds(tet, {}).length).toBe(6);
    expect(pickBackground(tet, {}, null)).toBeNull(); // nền có sẵn của Tết chỉ hiện khi dòng họ chọn
    const withUpload = {
      ...tet,
      slots: { backgrounds: [{ builtin: "tet-hoa-dao" }, { asset_id: "a1" }] },
    };
    const assets = {
      a1: { path: "x/y.webp", kind: "background", themeId: tet.id },
    };
    expect(pickBackground(withUpload, assets, null)?.key).toBe("a1"); // hình admin đã tải lên hiện mặc định
    expect(pickBackground(withUpload, assets, "none")).toBeNull();
    expect(pickBackground(tet, {}, "none")).toBeNull();
    expect(pickBackground(tet, {}, "builtin:khong-co")).toBeNull();
    const b = pickBackground(tet, {}, "builtin:tet-hoa-mai");
    expect(b?.url(true, true)).toBe("/backgrounds/tet-hoa-mai-dark-lg.webp");
  });
});
