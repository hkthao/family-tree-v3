/**
 * @vitest-environment jsdom
 */
import { QueryClient } from "@tanstack/react-query";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ToastProvider } from "@/components/Toast";

const updateClan = vi.fn();
vi.mock("@/lib/queries/clan-update", () => ({ updateClan: (...a: unknown[]) => updateClan(...a) }));
vi.mock("@/lib/supabase", () => ({ supabase: {} }));

import { HistoricalKindCard } from "@/components/HistoricalKindCard";

const qc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
function mount(clan: { id: string; kind: "family" | "historical"; historical_category: "royal" | "noble" | "official" | "military" | null }) {
  const client = qc();
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <HistoricalKindCard clan={clan} userId="u1" queryClient={client} />
      </ToastProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => updateClan.mockReset().mockResolvedValue(undefined));
afterEach(cleanup);

describe("HistoricalKindCard (quản trị hệ thống)", () => {
  it("dòng họ thường: chưa đổi thì nút Lưu khoá; chọn lịch sử + phân loại rồi lưu gửi đúng kind/category", async () => {
    mount({ id: "c1", kind: "family", historical_category: null });
    const save = screen.getByRole("button", { name: "Lưu loại dòng họ" });
    expect(save).toBeDisabled();
    expect(screen.queryByLabelText("Phân loại lịch sử")).toBeNull();
    fireEvent.change(screen.getByLabelText("Loại"), { target: { value: "historical" } });
    fireEvent.click(await screen.findByRole("combobox", { name: /Phân loại lịch sử/ }));
    fireEvent.click(screen.getByRole("option", { name: /Hoàng tộc|Vua|Hoàng/ }));
    expect(save).not.toBeDisabled();
    fireEvent.click(save);
    await waitFor(() => expect(updateClan).toHaveBeenCalledWith("c1", { kind: "historical", historical_category: "royal" }));
  });

  it("đổi về dòng họ thường: xoá phân loại cùng lúc", async () => {
    mount({ id: "c2", kind: "historical", historical_category: "noble" });
    fireEvent.change(screen.getByLabelText("Loại"), { target: { value: "family" } });
    fireEvent.click(screen.getByRole("button", { name: "Lưu loại dòng họ" }));
    await waitFor(() => expect(updateClan).toHaveBeenCalledWith("c2", { kind: "family", historical_category: null }));
  });
});
