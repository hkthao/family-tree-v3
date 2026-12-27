/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from "vitest";

import { signOutEvenOffline } from "@/lib/auth-actions";

const signOut = vi.fn();
vi.mock("@/lib/supabase", () => ({ supabase: { auth: { signOut: () => signOut() } } }));
vi.mock("@/lib/queryClient", () => ({ clearAllCache: vi.fn().mockResolvedValue(undefined) }));

describe("signOutEvenOffline", () => {
  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  it.each([
    ["máy chủ trả lỗi mạng", () => Promise.resolve({ error: new Error("offline") })],
    ["máy chủ treo", () => new Promise(() => {})],
  ])("%s → vẫn xoá phiên trên máy, giữ cài đặt khác", async (_ten, ketQua) => {
    vi.useFakeTimers();
    signOut.mockImplementation(ketQua);
    localStorage.setItem("sb-thu-auth-token", "x");
    localStorage.setItem("giao-dien", "toi");
    const xong = signOutEvenOffline(100);
    await vi.advanceTimersByTimeAsync(100);
    await xong;
    expect(localStorage.getItem("sb-thu-auth-token")).toBeNull();
    expect(localStorage.getItem("giao-dien")).toBe("toi");
  });
});
