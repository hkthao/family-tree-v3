// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TrackedCard, __resetSeenCards } from "@/components/home/TrackedCard";
import { pickNews } from "@/components/home/WhatsNewCard";
import { track } from "@/lib/analytics";
import type { Announcement } from "@/lib/queries/announcements";

vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));
vi.mock("@/lib/supabase", () => ({ supabase: {} }));

let fire: (visibleHeight: number, height: number) => void = () => {};

beforeEach(() => {
  vi.useFakeTimers();
  __resetSeenCards();
  vi.mocked(track).mockClear();
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(cb: (e: unknown[]) => void) {
        fire = (v, h) => cb([{ isIntersecting: v > 0, intersectionRect: { height: v }, boundingClientRect: { height: h } }]);
      }
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("TrackedCard", () => {
  it("chỉ tính đã xem khi hiện đủ một nửa trong 1 giây, một lần mỗi phiên", () => {
    render(<TrackedCard card="today"><p>x</p></TrackedCard>);
    fire(100, 400);
    vi.advanceTimersByTime(2000);
    expect(track).not.toHaveBeenCalled();
    fire(300, 400);
    vi.advanceTimersByTime(500);
    fire(0, 400); // cuộn qua nhanh
    vi.advanceTimersByTime(2000);
    expect(track).not.toHaveBeenCalled();
    fire(300, 400);
    vi.advanceTimersByTime(1000);
    expect(track).toHaveBeenCalledWith("home_card_view", { card: "today", device: "desktop" });
    expect(track).toHaveBeenCalledTimes(1);
  });

  it("ghi lượt bấm nút trong thẻ, không ghi khi bấm chữ", () => {
    render(<TrackedCard card="quiz"><p>chữ</p><button>Chơi</button></TrackedCard>);
    fireEvent.click(screen.getByText("chữ"));
    expect(track).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Chơi"));
    expect(track).toHaveBeenCalledWith("home_card_click", { card: "quiz", device: "desktop" });
  });
});

describe("pickNews", () => {
  const a = (id: string, over: Partial<Announcement> = {}) =>
    ({ id, level: "update", published_at: "2026-12-01T00:00:00Z", expires_at: null, ...over }) as Announcement;
  const now = new Date("2026-12-20T00:00:00Z");

  it("bỏ nháp, hết hạn, hẹn giờ, và cảnh báo", () => {
    const list = [
      a("draft", { published_at: null }),
      a("old", { expires_at: "2026-12-10T00:00:00Z" }),
      a("future", { published_at: "2027-01-01T00:00:00Z" }),
      a("warn", { level: "critical" }),
      a("ok"),
    ];
    expect(pickNews(list, now)?.id).toBe("ok");
    expect(pickNews(list.slice(0, -1), now)).toBeUndefined();
  });
});
