/**
 * @vitest-environment jsdom
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ToastProvider } from "@/components/Toast";

const updateClan = vi.fn();
vi.mock("@/lib/queries/clan-update", () => ({ updateClan: (...a: unknown[]) => updateClan(...a) }));
vi.mock("@/lib/supabase", () => ({ supabase: {} }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/components/ClanThemeFields", () => ({ ClanThemeFields: () => null }));
vi.mock("@/features/community-tree/ClanCommunitySettingsCard", () => ({ ClanCommunitySettingsCard: () => null }));
const clan = {
  id: "c1", role: "admin", isPlatformAdmin: false, max_persons: 10, max_users: 5,
  visibility: "private", public_show_tree: false, share_show_living: false, hide_photos_in_share: false, share_sections: [],
  disabled_features: [], theme_mode: "auto", theme_id: "cu", theme_background: null, kind: "family", historical_category: null,
  avatar_frame: null, generation_offset: 0, display_death_details: true, display_living_full_dob: false, tree_default_depth: 4,
};
vi.mock("@/hooks/useClanContext", () => ({ useClanContext: () => ({ clan }), isClanAdmin: () => true }));

import Settings from "@/pages/clan/Settings";

const mount = () => render(
  <QueryClientProvider client={new QueryClient()}>
    <ToastProvider><MemoryRouter><Settings /></MemoryRouter></ToastProvider>
  </QueryClientProvider>,
);
const save = () => screen.getByRole("button", { name: "Lưu thay đổi" });

beforeEach(() => updateClan.mockReset().mockResolvedValue(undefined));
afterEach(cleanup);

describe("Cài đặt: một thanh lưu cho cả trang", () => {
  it("chưa đổi gì thì khoá; bỏ tick một tính năng rồi lưu chỉ gửi đúng trường đó", async () => {
    mount();
    expect(screen.getAllByRole("button", { name: "Lưu thay đổi" })).toHaveLength(1);
    expect(save()).toBeDisabled();
    fireEvent.click(screen.getByRole("checkbox", { name: /Quỹ họ/ }));
    fireEvent.click(save());
    await waitFor(() => expect(updateClan).toHaveBeenCalledTimes(1));
    expect(Object.keys(updateClan.mock.calls[0][1])).toEqual(["disabled_features"]);
  });

  it("mở công khai phải xác nhận mới lưu được; Hoàn tác trả lại như cũ", () => {
    mount();
    fireEvent.click(screen.getByRole("radio", { name: /Công khai/ }));
    expect(save()).toBeDisabled();
    fireEvent.click(screen.getByRole("checkbox", { name: /Tôi xác nhận/ }));
    expect(save()).not.toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Hoàn tác" }));
    expect(screen.getByRole("radio", { name: /Riêng tư/ })).toBeChecked();
    expect(save()).toBeDisabled();
  });
});
