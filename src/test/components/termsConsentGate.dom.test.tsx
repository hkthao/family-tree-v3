/// <reference types="@testing-library/jest-dom" />
/**
 * @vitest-environment jsdom
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { TermsConsentGate } from "@/components/TermsConsentGate";
import { TERMS_VERSION } from "@/lib/terms";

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
});
