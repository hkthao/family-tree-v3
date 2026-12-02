/**
 * @vitest-environment jsdom
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { TetCountdown } from "@/components/TetCountdown";
import { nextTetStart, splitCountdown } from "@/lib/season";

describe("TetCountdown", () => {
  it("tách ngày giờ phút giây", () => {
    expect(
      splitCountdown(((8 * 24 + 14) * 3600 + 37 * 60 + 52) * 1000),
    ).toEqual({
      days: 8,
      hours: 14,
      minutes: 37,
      seconds: 52,
    });
    expect(splitCountdown(-5)).toEqual({
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
    });
  });
  it("đích là 0 giờ mùng 1 (6/2/2027)", () => {
    const t = nextTetStart(new Date(2027, 0, 29, 9, 0, 0))!;
    expect([t.getFullYear(), t.getMonth(), t.getDate(), t.getHours()]).toEqual([
      2027, 1, 6, 0,
    ]);
  });
  it("hiện 4 ô, hết giờ thì không hiện", () => {
    const { container, rerender } = render(
      <TetCountdown now={new Date(2027, 0, 28, 9, 22, 8)} />,
    );
    expect(screen.getByRole("timer")).toBeTruthy();
    const label = screen.getByRole("timer").getAttribute("aria-label") ?? "";
    expect(label).toContain("8 ngày 14 giờ");
    expect(container.querySelectorAll("svg").length).toBe(8); // 4 ô × 2 chữ số
    rerender(<TetCountdown now={new Date(2027, 1, 6, 0, 0, 1)} />);
    expect(screen.queryByRole("timer")).toBeNull();
  });
});
