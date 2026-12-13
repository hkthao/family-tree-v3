/// <reference types="@testing-library/jest-dom" />
/**
 * @vitest-environment jsdom
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { DaiGiaPhaGate } from "@/components/DaiGiaPhaGate";

let admin = false;
vi.mock("@/lib/daiGiaPhaAccess", () => ({ DAI_GIA_PHA_OPEN: false }));
vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" }, loading: false }),
}));
vi.mock("@/lib/queries/profile", () => ({
  getMyProfile: async () => ({ is_platform_admin: admin }),
}));

const mount = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <DaiGiaPhaGate>
        <p>Nội dung Đại gia phả</p>
      </DaiGiaPhaGate>
    </QueryClientProvider>,
  );

describe("DaiGiaPhaGate (chưa mở cho mọi người)", () => {
  it("người thường thấy 'sắp mở', không thấy nội dung", async () => {
    admin = false;
    mount();
    await waitFor(() =>
      expect(screen.getByText("Đại gia phả sắp mở")).toBeInTheDocument(),
    );
    expect(screen.queryByText("Nội dung Đại gia phả")).not.toBeInTheDocument();
  });

  it("admin hệ thống vào được", async () => {
    admin = true;
    mount();
    await waitFor(() =>
      expect(screen.getByText("Nội dung Đại gia phả")).toBeInTheDocument(),
    );
  });
});
