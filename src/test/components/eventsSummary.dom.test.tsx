/** @vitest-environment jsdom */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Outlet, Route, Routes } from "react-router-dom";
import { expect, it, vi } from "vitest";

import { ConfirmDialogProvider } from "@/components/ConfirmDialog";
import { ToastProvider } from "@/components/Toast";
import Events from "@/pages/clan/Events";
import type { ClanDetail } from "@/lib/queries/clan-detail";

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/lib/queries/tree", () => ({
  getTreeData: async () => ({ persons: [], families: [] }),
}));
vi.mock("@/lib/queries/events", async (original) => ({
  ...await original<typeof import("@/lib/queries/events")>(),
  listEvents: async () => [],
  listAnniversaryCandidates: async () => [],
}));
vi.mock("@/lib/upcomingEvents", async (original) => ({
  ...await original<typeof import("@/lib/upcomingEvents")>(),
  computeClanUpcoming: () => [
    { key: "a1", kind: "anniversary", title: "Giỗ cụ Nguyễn", personId: "p1", date: "2026-12-14", daysUntil: 1 },
    { key: "b1", kind: "birthday", title: "Sinh nhật An", personId: "p2", date: "2026-12-14", daysUntil: 1 },
    { key: "a2", kind: "anniversary", title: "Giỗ cụ Trần", personId: "p3", date: "2027-02-01", daysUntil: 50 },
  ],
}));
vi.mock("@/components/SubscriptionSettings", () => ({ SubscriptionSettings: () => null }));

function renderEvents(myRole: ClanDetail["myRole"]) {
  const clan = {
    id: "c1", name: "Họ Nguyễn", myRole, isPlatformAdmin: false, generation_offset: 0,
  } as ClanDetail;
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ConfirmDialogProvider>
        <ToastProvider>
          <MemoryRouter initialEntries={["/events"]}>
            <Routes>
              <Route element={<Outlet context={{ clan }} />}>
                <Route path="/events" element={<Events />} />
              </Route>
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </ConfirmDialogProvider>
    </QueryClientProvider>,
  );
}

it("đặt giỗ trong 30 ngày ở đầu trang, cạnh hồ sơ và form thêm sự kiện", async () => {
  renderEvents("editor");
  const title = screen.getByText("Giỗ sắp tới");
  const card = title.closest("section, [data-slot=card]") ?? title.parentElement?.parentElement;
  expect(card).not.toBeNull();
  const summary = within(card as HTMLElement);
  expect(await summary.findByRole("link", { name: /Giỗ cụ Nguyễn/ })).toHaveAttribute(
    "href", "/clans/c1/people/p1",
  );
  expect(summary.queryByText("Sinh nhật An")).toBeNull();
  expect(summary.queryByText("Giỗ cụ Trần")).toBeNull();
  fireEvent.click(summary.getByRole("button", { name: "Thêm sự kiện" }));
  expect(screen.getByRole("dialog", { name: "Thêm sự kiện" })).toBeInTheDocument();
});

it("người xem thấy nhóm đăng ký và tải lịch nhưng không có nút thêm", async () => {
  renderEvents("viewer");
  expect(screen.queryByRole("button", { name: "Thêm sự kiện" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Bộ lọc & tuỳ chọn" }));
  expect(await screen.findByText("Đăng ký và tải lịch")).toBeInTheDocument();
});
