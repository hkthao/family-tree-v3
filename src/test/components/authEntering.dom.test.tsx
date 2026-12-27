/**
 * @vitest-environment jsdom
 */
/// <reference types="@testing-library/jest-dom" />
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, act } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AuthEntering } from "@/components/auth/AuthEntering";
import { signOutEvenOffline } from "@/lib/auth-actions";

vi.mock("@/lib/auth-actions", () => ({ signOutEvenOffline: vi.fn() }));

const mount = () => render(
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter><AuthEntering /></MemoryRouter>
  </QueryClientProvider>,
);

describe("AuthEntering", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    vi.mocked(signOutEvenOffline).mockResolvedValue(undefined);
  });

  afterEach(() => vi.useRealTimers());

  it("shows recovery actions after 10 seconds and signs out when asked", () => {
    mount();

    expect(screen.queryByRole("button", { name: "Thử lại" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Đăng xuất" })).not.toBeInTheDocument();

    act(() => vi.advanceTimersByTime(10_000));

    expect(screen.getByText("Tải lâu hơn bình thường. Kiểm tra mạng rồi thử lại.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Thử lại" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Đăng xuất" }));
    fireEvent.click(screen.getByRole("button", { name: "Đăng xuất" }));
    expect(signOutEvenOffline).toHaveBeenCalledTimes(1);
  });

  it("clears the timer when unmounted", () => {
    const { unmount } = mount();
    unmount();
    act(() => vi.advanceTimersByTime(10_000));
    expect(screen.queryByText("Tải lâu hơn bình thường. Kiểm tra mạng rồi thử lại.")).not.toBeInTheDocument();
  });
});
