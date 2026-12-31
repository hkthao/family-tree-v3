// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { ConfirmDialogProvider } from "@/components/ConfirmDialog";
import { SubscriptionSettings } from "@/components/SubscriptionSettings";
import { ToastProvider } from "@/components/Toast";
import { listMySubscriptions, type SubscriptionRow } from "@/lib/queries/subscriptions";

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/lib/queries/subscriptions", async (original) => ({
  ...await original<typeof import("@/lib/queries/subscriptions")>(),
  listMySubscriptions: vi.fn(),
}));

const existing: SubscriptionRow = {
  id: "s1",
  clan_id: "c1",
  user_id: "u1",
  scope: "clan",
  target_id: null,
  event_types: ["birthday"],
  channels: ["email"],
  lead_days: [1],
  is_enabled: false,
  created_at: "2026-12-21T00:00:00Z",
};

const title = "Theo dõi sự kiện";

beforeEach(() => localStorage.clear());
afterEach(cleanup);

it.each([
  { subscriptions: [], save: "Bật theo dõi" },
  { subscriptions: [existing], save: "Lưu thay đổi" },
])("mở sẵn ô chọn, nút ở chân thẻ ($save)", async ({ subscriptions, save }) => {
  vi.mocked(listMySubscriptions).mockResolvedValue(subscriptions);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ConfirmDialogProvider>
        <ToastProvider>
          <SubscriptionSettings clanId="c1" variant="home" />
        </ToastProvider>
      </ConfirmDialogProvider>
    </QueryClientProvider>,
  );

  expect(screen.queryByRole("region", { name: title })).not.toBeInTheDocument();
  const region = await screen.findByRole("region", { name: title });
  const card = within(region);
  expect(card.getByRole("button", { name: title })).toHaveAttribute("aria-expanded", "true");
  expect(card.getByRole("checkbox", { name: "Sinh nhật" })).toBeVisible();

  const footer = region.querySelector("footer");
  expect(footer).toContainElement(card.getByRole("button", { name: save }));
  if (subscriptions.length > 0) expect(footer).toContainElement(card.getByRole("button", { name: "Bật lại" }));
  expect(card.queryByText("Theo dõi riêng theo chi")).not.toBeInTheDocument();
});
