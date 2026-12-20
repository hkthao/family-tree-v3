// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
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
  { subscriptions: [], expanded: true },
  { subscriptions: [existing], expanded: false },
])("chọn trạng thái mở ($expanded) sau khi tải danh sách theo dõi", async ({ subscriptions, expanded }) => {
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
  const toggle = card.getByRole("button", { name: title });
  expect(toggle).toHaveAttribute("aria-expanded", String(expanded));

  if (!expanded) {
    expect(card.queryByRole("button", { name: "Lưu thay đổi" })).not.toBeInTheDocument();
    fireEvent.click(toggle);
    expect(region.querySelector("footer")).toContainElement(card.getByRole("button", { name: "Bật lại" }));
  }

  expect(region.querySelector("footer")).toContainElement(
    card.getByRole("button", { name: expanded ? "Bật theo dõi" : "Lưu thay đổi" }),
  );
  expect(card.queryByText("Theo dõi riêng theo chi")).not.toBeInTheDocument();
});
