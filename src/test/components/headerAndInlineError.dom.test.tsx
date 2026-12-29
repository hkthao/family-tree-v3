// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { ClanSwitcher } from "@/components/ClanSwitcher";
import { ErrorState } from "@/components/ErrorState";
import { HeaderActions } from "@/components/HeaderActions";
import type { ClanDetail } from "@/lib/queries/clan-detail";

vi.mock("@/components/FeaturesButton", () => ({ FeaturesButton: () => null }));
vi.mock("@/components/GlobalSearch", () => ({ GlobalSearch: () => null }));
vi.mock("@/components/NotificationBell", () => ({ NotificationBell: () => null }));
vi.mock("@/components/InstallAppButton", () => ({
  useInstallApp: () => ({ canInstall: false }),
}));
vi.mock("@/components/QrCodeModal", () => ({ QrCodeModal: () => null }));
vi.mock("@/components/LanguageSwitcher", () => ({ LanguageButton: () => null }));
vi.mock("@/components/ThemeQuickToggle", () => ({
  useThemeToggle: () => ({ dark: false, toggle: vi.fn() }),
  ThemeQuickToggle: () => null,
}));
vi.mock("@/lib/i18n/useLocale", () => ({ useChangeLocale: () => vi.fn() }));
vi.mock("@/lib/queries/clans", () => ({
  listMyClans: async () => ({ rows: [], total: 0 }),
  listCommunityClans: async () => ({ rows: [], total: 0 }),
}));

describe("Thanh trên và lỗi trong trang", () => {
  it("giữ tên chi ở cuối và đặt liên kết tất cả dòng họ ngoài danh sách chọn", () => {
    const clan = { id: "1", name: "Họ Nguyễn Thử · Nhánh 2" } as ClanDetail;
    const queryClient = new QueryClient();
    const scrollIntoView = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "scrollIntoView");
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: vi.fn(),
    });
    try {
      render(
        <QueryClientProvider client={queryClient}>
          <MemoryRouter>
            <ClanSwitcher clan={clan} userId="" />
          </MemoryRouter>
        </QueryClientProvider>,
      );
      const trigger = screen.getByRole("button", { name: `Đổi dòng họ (đang xem ${clan.name})` });
      expect(within(trigger).getByText("· Nhánh 2")).toHaveClass("shrink-0");

      fireEvent.click(trigger);
      const list = screen.getByRole("listbox");
      const allClans = screen.getByRole("link", { name: "Tất cả dòng họ" });
      expect(list).not.toContainElement(allClans);
      expect(allClans.parentElement).toHaveClass("bg-card");
      expect(allClans).toHaveAttribute("href", "/clans?tab=community&vis=public&sort=name");

      fireEvent.keyDown(allClans, { key: "Escape" });
      expect(trigger).toHaveFocus();
    } finally {
      if (scrollIntoView) {
        Object.defineProperty(HTMLElement.prototype, "scrollIntoView", scrollIntoView);
      } else {
        Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
      }
      queryClient.clear();
    }
  });

  it("tách tuỳ chọn điện thoại khỏi nhóm tiện ích", () => {
    render(<HeaderActions />);
    fireEvent.click(screen.getByRole("button", { name: "Tuỳ chọn" }));
    const menu = screen.getByRole("menu", { name: "Tuỳ chọn" });
    const [preferences, utilities] = within(menu).getAllByRole("group");

    expect(menu).toHaveClass("gap-px");
    expect(within(preferences).getByRole("menuitem", { name: "Giao diện tối" })).toBeVisible();
    expect(within(utilities).getByRole("menuitem", { name: "Mã QR mở app" })).toBeVisible();
    fireEvent.keyDown(menu, { key: "Escape" });
    expect(menu).not.toBeInTheDocument();
  });

  it("dùng nút phụ để thử lại mà không gửi form", () => {
    const retry = vi.fn();
    const submit = vi.fn((event) => event.preventDefault());
    render(<form onSubmit={submit}><ErrorState error="Failed to fetch" onRetry={retry} /></form>);

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Không kết nối được máy chủ.");
    const action = within(alert).getByRole("button", { name: "Thử lại" });
    expect(action).toHaveClass("border-input", "bg-card");
    fireEvent.click(action);
    expect(retry).toHaveBeenCalledOnce();
    expect(submit).not.toHaveBeenCalled();
  });
});
