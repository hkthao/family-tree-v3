/// <reference types="@testing-library/jest-dom" />
/**
 * @vitest-environment jsdom
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DaiGiaPhaBanner } from "@/components/DaiGiaPhaBanner";

// Banner chỉ hiện khi Đại gia phả đã mở cho mọi người (lib/daiGiaPhaAccess.ts): giả lập đã mở.
vi.mock("@/lib/daiGiaPhaAccess", () => ({ DAI_GIA_PHA_OPEN: true }));

const mount = () =>
  render(
    <MemoryRouter>
      <DaiGiaPhaBanner />
    </MemoryRouter>,
  );

describe("DaiGiaPhaBanner", () => {
  beforeEach(() => localStorage.clear());

  it("mời tham gia và trỏ tới /dai-gia-pha", () => {
    mount();
    expect(screen.getByText(/cùng xây cây gia phả chung/)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Tham gia xây dựng/ }),
    ).toHaveAttribute("href", "/dai-gia-pha");
  });

  it("tắt rồi thì không hiện lại ở lần mở sau", () => {
    const { unmount } = mount();
    fireEvent.click(screen.getByRole("button", { name: "Ẩn thông báo" }));
    expect(
      screen.queryByText(/cùng xây cây gia phả chung/),
    ).not.toBeInTheDocument();
    unmount();
    mount();
    expect(
      screen.queryByText(/cùng xây cây gia phả chung/),
    ).not.toBeInTheDocument();
  });
});
