/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { TimelinePoster } from "@/components/timeline/TimelinePoster";

const LONG = "Theo gia phả Hoa Sơn Lý thị và tư liệu Hàn Quốc, sau biến cố chuyển triều, Lý Long Tường cùng gia quyến sang Cao Ly, trở thành thủy tổ dòng họ Lý Hoa Sơn.";
const item = (key: string, body: string) => ({
  c: { key, bucket: "clan", year: 1226, era: null, title: "Theo gia phả", body, iconKey: "scroll", context: null, imageUrl: null },
});

afterEach(cleanup);

describe("poster dòng thời gian: chữ cắt 4 dòng + Xem thêm", () => {
  it("chữ không bị cắt (đo thấy vừa) thì KHÔNG có nút Xem thêm", () => {
    render(<TimelinePoster clanName="Họ Lý" items={[item("a", "Ngắn.")] as never} />);
    expect(screen.queryByText("Xem thêm")).toBeNull();
  });

  it("chữ bị cắt: có nút Xem thêm, bấm mở khung đọc đủ, Esc đóng; nút gắn data-poster-ui để không vào file xuất", () => {
    const orig = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "scrollHeight");
    Object.defineProperty(HTMLElement.prototype, "scrollHeight", { configurable: true, get: () => 200 });
    Object.defineProperty(HTMLElement.prototype, "clientHeight", { configurable: true, get: () => 60 });
    try {
      render(<TimelinePoster clanName="Họ Lý" items={[item("a", LONG)] as never} />);
      const more = screen.getByText("Xem thêm");
      expect(more.hasAttribute("data-poster-ui")).toBe(true);
      fireEvent.click(more);
      const dlg = screen.getByRole("dialog", { name: "Theo gia phả" });
      expect(dlg).toHaveTextContent("trở thành thủy tổ dòng họ Lý Hoa Sơn.");
      fireEvent.keyDown(window, { key: "Escape" });
      expect(screen.queryByRole("dialog")).toBeNull();
    } finally {
      if (orig) Object.defineProperty(HTMLElement.prototype, "scrollHeight", orig);
      else delete (HTMLElement.prototype as unknown as Record<string, unknown>).scrollHeight;
      delete (HTMLElement.prototype as unknown as Record<string, unknown>).clientHeight;
    }
  });
});
