// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AppBackground } from "@/components/AppBackground";
import { BUILTIN_THEMES } from "@/lib/themes/builtin";
import { setClanThemeChoice } from "@/lib/themes/runtime";

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppBackground />
    </MemoryRouter>,
  );

describe("hình nền chủ đề: không áp dụng cho trang chia sẻ / công khai", () => {
  beforeEach(() => {
    window.matchMedia = ((q: string) => ({
      matches: false,
      media: q,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      onchange: null,
      dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
    vi.useFakeTimers({ now: new Date(2027, 1, 6) });
    // Dòng họ cố định Tết + chọn hẳn một nền → trong app phải hiện.
    setClanThemeChoice({
      mode: "fixed",
      themeId: BUILTIN_THEMES[0].id,
      background: "builtin:tet-hoa-dao",
    });
  });
  afterEach(() => {
    setClanThemeChoice(null);
    vi.useRealTimers();
  });

  it("trong app: có lớp nền và cờ data-bg", () => {
    const { container } = renderAt("/clans/abc");
    expect(container.querySelector('[aria-hidden="true"]')).not.toBeNull();
    expect(document.documentElement.dataset.bg).toBe("on");
  });

  it.each(["/share/tok", "/share/tok/tree", "/xem/clans/abc", "/xem/clans/abc/events", "/khoe/tok"])(
    "%s: không có lớp nền",
    (path) => {
      const { container } = renderAt(path);
      expect(container.querySelector('[aria-hidden="true"]')).toBeNull();
      expect(document.documentElement.dataset.bg).toBeUndefined();
    },
  );
});
