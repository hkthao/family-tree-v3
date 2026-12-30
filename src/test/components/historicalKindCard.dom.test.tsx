/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase", () => ({ supabase: {} }));

import { HistoricalKindCard } from "@/components/HistoricalKindCard";

afterEach(cleanup);

describe("HistoricalKindCard (quản trị hệ thống)", () => {
  it("báo bản nháp lên trang Cài đặt: chọn lịch sử kèm phân loại", async () => {
    const onDraftChange = vi.fn();
    render(<HistoricalKindCard clan={{ id: "c1", kind: "family", historical_category: null }} onDraftChange={onDraftChange} />);
    expect(screen.queryByLabelText("Phân loại lịch sử")).toBeNull();
    fireEvent.change(screen.getByLabelText("Loại"), { target: { value: "historical" } });
    fireEvent.click(await screen.findByRole("combobox", { name: /Phân loại lịch sử/ }));
    fireEvent.click(screen.getByRole("option", { name: /Hoàng tộc|Vua|Hoàng/ }));
    expect(onDraftChange).toHaveBeenLastCalledWith({ kind: "historical", historical_category: "royal" });
  });

  it("đổi về dòng họ thường: xoá phân loại cùng lúc", () => {
    const onDraftChange = vi.fn();
    render(<HistoricalKindCard clan={{ id: "c2", kind: "historical", historical_category: "noble" }} onDraftChange={onDraftChange} />);
    fireEvent.change(screen.getByLabelText("Loại"), { target: { value: "family" } });
    expect(onDraftChange).toHaveBeenLastCalledWith({ kind: "family", historical_category: null });
  });
});
