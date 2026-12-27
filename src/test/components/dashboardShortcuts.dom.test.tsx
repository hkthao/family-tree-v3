/** @vitest-environment jsdom */
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { DashboardShortcuts } from "@/pages/clan/Dashboard";
import type { ClanDetail } from "@/lib/queries/clan-detail";

vi.mock("@/components/ShareTreeButton", () => ({
  ShareTreeButton: ({ trigger }: {
    trigger: (open: () => void) => React.ReactNode;
  }) => trigger(openShare),
}));
const openShare = vi.fn();
const openInvite = vi.fn();
const clan = {
  id: "c1",
  name: "Họ Nguyễn",
  myRole: "admin",
  isPlatformAdmin: false,
  kind: "family",
} as ClanDetail;

function renderShortcuts(overrides: Partial<ClanDetail> = {}) {
  return render(
    <MemoryRouter>
      <Routes>
        <Route path="/" element={
          <DashboardShortcuts clan={{ ...clan, ...overrides }} onInvite={openInvite} />
        } />
      </Routes>
    </MemoryRouter>,
  );
}

describe("Lối tắt Tổng quan", () => {
  it("mở luồng link xem, báo mở ngăn mời góp và dẫn tới ngăn mời thành viên", () => {
    renderShortcuts();
    fireEvent.click(screen.getByRole("button", { name: "Chia sẻ" }));
    expect(openShare).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: "Góp ảnh: tạo link mời cả nhà" }));
    // Ngăn mời góp do trang Tổng quan giữ; lối tắt chỉ báo mở.
    expect(openInvite).toHaveBeenCalledOnce();
    expect(screen.getByRole("link", { name: "Mời thành viên" }))
      .toHaveAttribute("href", "/clans/c1/members?moi=1");
  });

  it.each(["viewer", "editor"] as const)("vai trò %s chỉ mời góp", (myRole) => {
    renderShortcuts({ myRole });
    expect(screen.getByRole("button", { name: "Góp ảnh: tạo link mời cả nhà" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Chia sẻ" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Mời thành viên" })).toBeNull();
  });

  it("khách ngoài họ không có lối tắt", () => {
    const { container } = renderShortcuts({ myRole: null });
    expect(container).toBeEmptyDOMElement();
  });

  it("quản trị hệ thống có quyền quản trị họ", () => {
    renderShortcuts({ myRole: null, isPlatformAdmin: true, kind: "historical" });
    expect(screen.getByRole("link", { name: "Mời thành viên" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Chia sẻ" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Góp ảnh: tạo link mời cả nhà" })).toBeNull();
  });
});
