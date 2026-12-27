/// <reference types="@testing-library/jest-dom" />
/**
 * @vitest-environment jsdom
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { TermsConsentGate } from "@/components/TermsConsentGate";
import { acceptTerms, TERMS_VERSION } from "@/lib/terms";
import { signOutAndClearCache } from "@/lib/auth-actions";

const has = vi.fn();
vi.mock("@/lib/terms", async (orig) => ({
  ...(await orig<typeof import("@/lib/terms")>()),
  hasAcceptedTerms: () => has(),
  acceptTerms: vi.fn(),
}));
vi.mock("@/lib/auth-actions", () => ({ signOutAndClearCache: vi.fn() }));

function mount(qc: QueryClient) {
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <TermsConsentGate userId="u1">
          <p>Nội dung app</p>
        </TermsConsentGate>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("TermsConsentGate — không hỏi lại người đã đồng ý", () => {
  beforeEach(() => vi.clearAllMocks());

  it("cache cũ ghi 'chưa đồng ý' nhưng server nói đã đồng ý (đồng ý ở máy khác) → vào thẳng app", async () => {
    has.mockResolvedValue(true);
    const qc = new QueryClient();
    qc.setQueryData(["terms-consent", "u1", TERMS_VERSION], false);
    mount(qc);
    await waitFor(() =>
      expect(screen.getByText("Nội dung app")).toBeInTheDocument(),
    );
    expect(screen.queryByText("Trước khi tiếp tục")).not.toBeInTheDocument();
  });

  it("cache ghi 'đã đồng ý' thì không gọi server lại", async () => {
    has.mockClear();
    const qc = new QueryClient();
    qc.setQueryData(["terms-consent", "u1", TERMS_VERSION], true);
    mount(qc);
    expect(screen.getByText("Nội dung app")).toBeInTheDocument();
    expect(has).not.toHaveBeenCalled();
  });

  it("chưa tích thì khoá nút tiếp tục", async () => {
    has.mockResolvedValue(false);
    mount(new QueryClient());

    const button = await screen.findByRole("button", { name: "Đồng ý và tiếp tục" });
    expect(button).toBeDisabled();
    expect(screen.getByText("Đánh dấu đồng ý ở trên để tiếp tục.")).toBeInTheDocument();
  });

  it("tích rồi bấm thì gọi acceptTerms và vào app", async () => {
    has.mockResolvedValue(false);
    vi.mocked(acceptTerms).mockResolvedValue(undefined);
    mount(new QueryClient());

    fireEvent.click(await screen.findByRole("checkbox", { name: /Tôi đã đọc và đồng ý với/ }));
    const button = screen.getByRole("button", { name: "Đồng ý và tiếp tục" });
    expect(button).toBeEnabled();
    fireEvent.click(button);

    await waitFor(() => expect(acceptTerms).toHaveBeenCalledTimes(1));
    expect(await screen.findByText("Nội dung app")).toBeInTheDocument();
  });

  it("hiện thông báo cố định khi không lưu được", async () => {
    has.mockResolvedValue(false);
    vi.mocked(acceptTerms).mockRejectedValue(new Error("network error"));
    mount(new QueryClient());

    fireEvent.click(await screen.findByRole("checkbox", { name: /Tôi đã đọc và đồng ý với/ }));
    fireEvent.click(screen.getByRole("button", { name: "Đồng ý và tiếp tục" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Chưa được. Kiểm tra mạng rồi thử lại.");
    expect(screen.queryByText("network error")).not.toBeInTheDocument();
  });

  it("bấm Đăng xuất thì gọi signOutAndClearCache", async () => {
    has.mockResolvedValue(false);
    vi.mocked(signOutAndClearCache).mockResolvedValue(undefined);
    mount(new QueryClient());

    fireEvent.click(await screen.findByRole("button", { name: "Đăng xuất" }));
    expect(signOutAndClearCache).toHaveBeenCalledTimes(1);
  });
});
