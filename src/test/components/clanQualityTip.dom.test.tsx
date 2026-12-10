/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it } from "vitest";

import { fireEvent, render, screen } from "@testing-library/react";

import { ClanQualityTip } from "@/components/ClanQualityTip";

describe("ClanQualityTip", () => {
  beforeEach(() => localStorage.clear());

  it("một dòng; bấm vào hiện tooltip, Escape thì đóng", () => {
    render(<ClanQualityTip />);
    expect(screen.queryByRole("tooltip")).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: /Tăng chất lượng gia phả/ }),
    );
    expect(screen.getByRole("tooltip")).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("nút X tắt hẳn và nhớ lựa chọn", () => {
    const { unmount } = render(<ClanQualityTip />);
    fireEvent.click(screen.getByRole("button", { name: /Tắt gợi ý/ }));
    expect(screen.queryByText(/Tăng chất lượng gia phả/)).toBeNull();
    unmount();
    render(<ClanQualityTip />);
    expect(screen.queryByText(/Tăng chất lượng gia phả/)).toBeNull();
  });
});
