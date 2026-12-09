/**
 * @vitest-environment jsdom
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ToastProvider } from "@/components/Toast";

vi.mock("@/hooks/useClanContext", async (orig) => ({
  ...(await orig<typeof import("@/hooks/useClanContext")>()),
  useClanContext: () => ({ clan: { id: "c1", name: "Nhà Trần", myRole: "member", isPlatformAdmin: false } }),
  effectiveRole: () => "member",
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/hooks/useMediaQuery", async (orig) => ({ ...(await orig<typeof import("@/hooks/useMediaQuery")>()), useMediaQuery: () => true }));
vi.mock("@/lib/queries/kinship", () => ({ getKinshipIndex: async () => ({ byId: new Map(), ordered: [] }) }));
vi.mock("@/lib/supabase", () => ({ supabase: {} }));

import TetCardEditor from "@/pages/clan/TetCardEditor";

function renderEditor(props: { cardId?: string } = {}) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ToastProvider>
        <MemoryRouter>
          <TetCardEditor {...props} />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
}
afterEach(cleanup);

describe("TetCardEditor — trình thiết kế theo bước", () => {
  it("mở ở bước Người nhận, chỉ hiện nhóm điều khiển của bước đó; Tiếp theo / Quay lại đổi bước", () => {
    renderEditor();
    expect(screen.getByText(/Chọn người gửi và người nhận/)).toBeTruthy();
    expect(screen.queryByLabelText("Lời chúc (sửa được)")).toBeNull();
    expect((screen.getByRole("button", { name: /Quay lại/ }) as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: /Tiếp theo/ }));
    expect(screen.getByLabelText("Ký tên")).toBeTruthy();
    expect(screen.queryByText(/Chọn người gửi và người nhận/)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Tiếp theo/ }));
    expect(screen.getByText("Mẫu thiệp", { selector: "label" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Tiếp theo/ }));
    // Bước cuối: thanh đáy có các nút Tải ảnh / Sao chép link, không còn Tiếp theo.
    expect(screen.getByRole("button", { name: "Tải ảnh thiệp" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Sao chép link" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Tiếp theo/ })).toBeNull();
  });

  it("bấm chấm bước nhảy thẳng tới bước đó; sửa thiệp cũ mở ở bước Lời chúc, nút ghi Cập nhật", () => {
    renderEditor({ cardId: "k1" });
    expect(screen.getByLabelText("Ký tên")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /4\s*Gửi/ }));
    expect(screen.getByRole("button", { name: "Sao chép link" }).textContent).toContain("Cập nhật");
  });
});
