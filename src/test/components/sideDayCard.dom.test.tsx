/// <reference types="@testing-library/jest-dom" />
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, it } from "vitest";

import { SideDayCard } from "@/components/calendar/DayCard";

it("shows day events with the same two-event limit as DayCard", () => {
  const iso = "2026-12-27";
  render(
    <MemoryRouter>
      <SideDayCard
        iso={iso}
        todayIso={iso}
        onPrev={() => {}}
        onNext={() => {}}
        onToday={() => {}}
        dayEvents={["Giỗ cụ", "Họp họ", "Lễ tưởng niệm"].map((title) => ({
          key: title, kind: "custom", title, date: iso, daysUntil: 0,
        }))}
        detailHref={`/clans/c1/xem-ngay?date=${iso}`}
      />
    </MemoryRouter>,
  );

  expect(screen.getByText("Giỗ cụ")).toBeVisible();
  expect(screen.getByText("Họp họ")).toBeVisible();
  expect(screen.getByText("+1")).toBeVisible();
  expect(screen.queryByText("Lễ tưởng niệm")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Về hôm nay" })).not.toBeInTheDocument();
});
