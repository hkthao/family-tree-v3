/**
 * @vitest-environment jsdom
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";

import { ConvertDay } from "@/components/calendar/ConvertDay";
import { DayCard } from "@/components/calendar/DayCard";
import { MonthCalendar } from "@/pages/clan/GoodDays";

// jsdom không có matchMedia (thẻ ngày dùng để chọn ảnh theo cỡ màn hình và sáng/tối).
beforeAll(() => {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

describe("Tờ lịch ngày", () => {
  it("hiện ngày dương, ngày âm, can chi, hoàng đạo/hắc đạo và câu trong ngày", () => {
    // 6/2/2027 = mùng 1 Tết Đinh Mùi.
    const onNext = vi.fn();
    const { container } = render(
      <DayCard
        iso="2027-02-06"
        todayIso="2026-12-13"
        onPrev={() => {}}
        onNext={onNext}
        onToday={() => {}}
        dayEvents={[]}
      />,
    );
    expect(container.textContent).toContain("6");
    expect(container.textContent).toMatch(/Hoàng đạo|Hắc đạo/);
    expect(container.textContent).toMatch(/Mùng 1|Tết/i);
    expect(container.querySelector("blockquote")).not.toBeNull();
    // Không phải hôm nay → có nút "Về hôm nay".
    expect(screen.getByText("Về hôm nay")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Ngày sau"));
    expect(onNext).toHaveBeenCalledOnce();
  });

  it("hôm nay: không có nút Về hôm nay, hiện giờ hiện tại", () => {
    render(
      <DayCard
        iso="2026-12-13"
        todayIso="2026-12-13"
        onPrev={() => {}}
        onNext={() => {}}
        onToday={() => {}}
        dayEvents={[]}
      />,
    );
    expect(screen.queryByText("Về hôm nay")).toBeNull();
    expect(screen.getByText(/^\d{2}:\d{2}$/)).toBeTruthy();
  });
});

describe("Đổi ngày", () => {
  it("âm → dương: mùng 1 tháng 1 năm 2027 là 06/02/2027; ngày không có thật thì báo lỗi", () => {
    const { container } = render(
      <ConvertDay todayIso="2026-12-13" onOpen={() => {}} />,
    );
    fireEvent.change(screen.getByLabelText("Năm âm lịch"), {
      target: { value: "2027" },
    });
    expect(container.textContent).toContain("06/02/2027");
    // Tháng nhuận không có ở 2027.
    fireEvent.click(screen.getByLabelText("Tháng nhuận"));
    expect(container.textContent).toContain("không có thật");
    expect(screen.getByLabelText("Năm âm lịch").closest(".col-span-2")).not.toBeNull();
  });
});

describe("Lịch tháng hợp nhất", () => {
  it("hiện ngày âm và can chi, dùng nút ngày đủ lớn và đánh dấu ngày đã chọn", () => {
    const onSelect = vi.fn();
    render(
      <MonthCalendar
        cursor={{ y: 2026, m: 11 }}
        setCursor={() => {}}
        selectedIso="2026-12-25"
        todayIso="2026-12-13"
        onSelect={onSelect}
        eventsByDay={new Map()}
      />,
    );
    const day = screen.getByRole("button", { name: /25\/12\/2026/ });
    expect(day.getAttribute("aria-pressed")).toBe("true");
    expect(day.className).toContain("min-h-[68px]");
    expect(day.textContent).toMatch(/25/);
    expect(day.textContent).toMatch(/Quý Dậu/);
    fireEvent.click(day);
    expect(onSelect).toHaveBeenCalledWith("2026-12-25");
  });
});
