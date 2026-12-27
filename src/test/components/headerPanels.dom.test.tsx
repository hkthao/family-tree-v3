/** @vitest-environment jsdom */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { ConfirmDialogProvider } from "@/components/ConfirmDialog";
import { GlobalSearch } from "@/components/GlobalSearch";
import { NotificationBell } from "@/components/NotificationBell";

const queries = vi.hoisted(() => ({
  announcementsMarkAllRead: vi.fn(),
  announcementsUnreadCount: vi.fn(),
  listAnnouncements: vi.fn(),
  listMyAnnouncementReads: vi.fn(),
  markAnnouncementRead: vi.fn(),
  globalSearch: vi.fn(),
}));

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/lib/queries/announcements", () => queries);
vi.mock("@/lib/queries/notifications", () => ({
  inboxUnreadCount: async () => 0,
  listMyInbox: async () => [],
  markAllInboxRead: async () => 0,
  markInboxRead: vi.fn(),
}));
vi.mock("@/lib/queries/profile", () => ({ getMyProfile: async () => null }));
vi.mock("@/lib/queries/global-search", async (original) => ({
  ...(await original<typeof import("@/lib/queries/global-search")>()),
  globalSearch: queries.globalSearch,
}));

function Location() {
  const { pathname } = useLocation();
  return <output>{pathname}</output>;
}

function renderHeader(node: ReactNode) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <ConfirmDialogProvider>
        <MemoryRouter>
          {node}
          <Location />
        </MemoryRouter>
      </ConfirmDialogProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  queries.announcementsUnreadCount.mockResolvedValue(0);
  queries.listAnnouncements.mockResolvedValue([]);
  queries.listMyAnnouncementReads.mockResolvedValue(new Set());
});
afterEach(cleanup);

it("gom tin theo ngày, mở nội dung và chuyển sang trạng thái đã đọc hết", async () => {
  queries.announcementsUnreadCount.mockResolvedValue(1);
  queries.listMyAnnouncementReads.mockResolvedValue(new Set(["old"]));
  queries.listAnnouncements.mockResolvedValue([
    { id: "new", title: "Tin mới", body: "Dòng đầu\nDòng hai\nNội dung đầy đủ", published_at: new Date().toISOString(), level: "update" },
    { id: "old", title: "Tin cũ", published_at: "2020-01-01T12:00:00Z", level: "info" },
  ]);
  queries.markAnnouncementRead.mockImplementation(async () => {
    queries.listMyAnnouncementReads.mockResolvedValue(new Set(["old", "new"]));
    queries.announcementsUnreadCount.mockResolvedValue(0);
  });

  renderHeader(<NotificationBell />);
  fireEvent.click(await screen.findByRole("button", { name: "1 thông báo chưa đọc" }));
  const dialog = screen.getByRole("dialog", { name: "Thông báo" });
  expect(await within(dialog).findByRole("heading", { name: "Hôm nay" })).toBeInTheDocument();
  expect(within(dialog).getByRole("heading", { name: "Trước đó" })).toBeInTheDocument();

  const row = within(dialog).getByRole("button", { name: /Tin mới/ });
  expect(row).toHaveTextContent("Xem thêm");
  expect(row).not.toHaveTextContent("Nội dung đầy đủ");
  fireEvent.click(row);
  expect(row).toHaveAttribute("aria-expanded", "true");
  expect(row).toHaveTextContent("Nội dung đầy đủ");
  expect(row).toHaveTextContent("Thu gọn");
  await waitFor(() => expect(within(dialog).getByRole("button", { name: "Đọc tất cả" })).toBeDisabled());
  fireEvent.click(row);
  expect(row).toHaveAttribute("aria-expanded", "false");

  fireEvent.click(within(dialog).getByRole("button", { name: "Chưa đọc" }));
  expect(within(dialog).getByText("Không còn thông báo chưa đọc.")).toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole("button", { name: "Xem tất cả thông báo" }));
  expect(screen.getByText("/announcements")).toBeInTheDocument();
});

it("lọc tin chưa đọc và đánh dấu tất cả từ đầu ngăn", async () => {
  queries.announcementsUnreadCount.mockResolvedValue(1);
  queries.listMyAnnouncementReads.mockResolvedValue(new Set(["old"]));
  queries.listAnnouncements.mockResolvedValue([
    { id: "new", title: "Tin chưa đọc", published_at: new Date().toISOString(), level: "info" },
    { id: "old", title: "Tin đã đọc", published_at: "2020-01-01T12:00:00Z", level: "info" },
  ]);
  queries.announcementsMarkAllRead.mockImplementation(async () => {
    queries.announcementsUnreadCount.mockResolvedValue(0);
    queries.listMyAnnouncementReads.mockResolvedValue(new Set(["old", "new"]));
  });

  renderHeader(<NotificationBell />);
  fireEvent.click(await screen.findByRole("button", { name: "1 thông báo chưa đọc" }));
  fireEvent.click(screen.getByRole("button", { name: "Chưa đọc (1)" }));
  expect(await screen.findByText("Tin chưa đọc")).toBeInTheDocument();
  expect(screen.queryByText("Tin đã đọc")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Đọc tất cả" }));
  expect(await screen.findByText("Không còn thông báo chưa đọc.")).toBeInTheDocument();
  expect(queries.announcementsMarkAllRead).toHaveBeenCalledOnce();
});

it("phân biệt chưa có thông báo với bộ lọc chưa đọc", async () => {
  renderHeader(<NotificationBell />);
  fireEvent.click(screen.getByRole("button", { name: "Thông báo hệ thống" }));
  expect(await screen.findByText("Chưa có thông báo nào.")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Chưa đọc" }));
  expect(screen.getByText("Không còn thông báo chưa đọc.")).toBeInTheDocument();
});

it("giữ lời nhắc riêng và điều hướng bằng bàn phím qua hai nhóm kết quả", async () => {
  queries.globalSearch.mockResolvedValue([
    { id: "p1", kind: "person", clanId: "c1", clanName: "Họ Mẫu", title: "Nguyễn Văn Mẫu", subtitle: "Đời 3" },
    { id: "c1", kind: "clan", clanId: null, clanName: null, title: "Họ Mẫu", subtitle: null },
  ]);
  renderHeader(<GlobalSearch />);
  fireEvent.click(screen.getByRole("button", { name: "Tìm kiếm" }));
  const dialog = screen.getByRole("dialog", { name: "Tìm kiếm" });
  const input = within(dialog).getByRole("searchbox", { name: "Từ khoá tìm kiếm" });
  expect(within(dialog).getByText("Gõ ít nhất 2 ký tự để tìm.")).toBeInTheDocument();
  fireEvent.change(input, { target: { value: "zyxw" } });
  expect(await within(dialog).findByRole("heading", { name: "Người" })).toBeInTheDocument();
  expect(within(dialog).getByRole("heading", { name: "Dòng họ" })).toBeInTheDocument();
  expect(within(dialog).queryByText("Gõ ít nhất 2 ký tự để tìm.")).toBeNull();
  fireEvent.keyDown(input, { key: "ArrowDown" });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(screen.getByText("/clans/c1")).toBeInTheDocument();
  expect(screen.queryByRole("dialog")).toBeNull();
});
