// @vitest-environment jsdom
import type {} from "@testing-library/jest-dom/vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ClanCommunitySettingsCard } from "@/features/community-tree/ClanCommunitySettingsCard";
import { ImportClanPanel } from "@/features/community-tree/ImportClanPanel";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/lib/supabase", () => ({ supabase: { rpc } }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "owner" } }) }));
vi.mock("@/components/SidePanel", () => ({
  SidePanel: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@/components/Toast", () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn() }),
}));
vi.mock("@/features/community-tree/queryOptions", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/features/community-tree/queryOptions")>(),
  importableClansQuery: () => ({
    queryKey: ["community", "importable-clans", "owner"],
    queryFn: async () => [{ id: "clan", name: "Họ Huỳnh", person_count: 4 }],
  }),
}));

const clan = { id: "clan", owner_id: "owner", visibility: "public", public_show_tree: true } as const;
const masks = { abbreviate_name: true, hide_birth_year: true, hide_birth_place: true };

function mockCommunity({
  includeLiving = false, hasImported = false, rulesAccepted = true,
} = {}) {
  rpc.mockImplementation(async (fn: string) => {
    switch (fn) {
      case "community_status":
        return { data: { signed_in: true, allowed: true, rules_accepted: rulesAccepted }, error: null };
      case "community_clan_import_preferences":
        return { data: { include_living: includeLiving, ...masks, has_imported_people: hasImported }, error: null };
      case "community_sync_origin":
        return { data: { updated: 1, retired: 0, hidden: 0 }, error: null };
      case "community_descent_claims_list":
        return { data: [], error: null };
      case "community_descent_claim_exists":
        return { data: false, error: null };
      default:
        return { data: { imported: 1 }, error: null };
    }
  });
}

function renderCommunity(children: ReactNode) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Cài đặt Đại gia phả của dòng họ", () => {
  beforeEach(() => mockCommunity());
  afterEach(() => {
    cleanup();
    rpc.mockReset();
  });

  it("chỉ hiện cho chủ dòng họ", () => {
    renderCommunity(<ClanCommunitySettingsCard clan={clan} userId="admin" />);
    expect(screen.queryByRole("heading", { name: "Đại gia phả" })).toBeNull();
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each([
    [{ ...clan, visibility: "private" as const }, /chuyển dòng họ sang Công khai/],
    [{ ...clan, public_show_tree: false }, /Dòng họ đã công khai/],
  ])("dẫn đến cài đặt chia sẻ nếu dòng họ chưa đủ điều kiện", async (blockedClan, message) => {
    renderCommunity(<ClanCommunitySettingsCard clan={blockedClan} userId="owner" />);
    expect(screen.getByText(message)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Mở cài đặt chia sẻ" })).toHaveAttribute("href", "#trang-chia-se");
    expect(await screen.findByText("Dòng họ chưa có hồ sơ trên Đại gia phả.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Lưu và đưa lên" })).toBeDisabled();
  });

  it("dẫn đến bộ luật khi chủ dòng họ chưa đồng ý", async () => {
    mockCommunity({ rulesAccepted: false });
    renderCommunity(<ClanCommunitySettingsCard clan={clan} userId="owner" />);
    expect(await screen.findByRole("link", { name: "Đọc và đồng ý luật" }))
      .toHaveAttribute("href", "/dai-gia-pha#dgp-write-notice");
    expect(screen.getByRole("button", { name: "Lưu và đưa lên" })).toBeDisabled();
  });

  it("mặc định tắt và cần xác nhận trước khi bật, với cả ba lựa chọn che bật sẵn", async () => {
    renderCommunity(<ClanCommunitySettingsCard clan={clan} userId="owner" />);
    const living = await screen.findByRole("checkbox", { name: /Đưa cả người còn sống/ });
    expect(living).not.toBeChecked();
    expect(living).toBeDisabled();
    expect(screen.getByText(/kể cả khách/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("checkbox", { name: /đã được người thân đồng ý/ }));
    fireEvent.click(living);
    expect(screen.getByRole("checkbox", { name: /Viết tắt tên/ })).toBeChecked();
    const year = screen.getByRole("checkbox", { name: "Ẩn năm sinh" });
    expect(year).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Ẩn nơi sinh" })).toBeChecked();

    fireEvent.click(year);
    fireEvent.click(screen.getByRole("button", { name: "Lưu và đưa lên" }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("community_import_clan", {
      p_clan: "clan",
      p_include_living: true,
      p_living_consent: true,
      p_abbreviate_name: true,
      p_hide_birth_year: false,
      p_hide_birth_place: true,
    }));
  });

  it("nạp lựa chọn đã lưu và cho tắt mà không cần xác nhận lại", async () => {
    mockCommunity({ includeLiving: true, hasImported: true });
    renderCommunity(<ClanCommunitySettingsCard clan={clan} userId="owner" />);
    const living = await screen.findByRole("checkbox", { name: /Đưa cả người còn sống/ });
    expect(living).toBeChecked();
    // Đã lưu "đưa người còn sống" thì ô đồng ý vẫn được tick, lưu lại không phải xác nhận lần nữa.
    expect(screen.getByRole("checkbox", { name: /Tôi đã được người thân đồng ý/ })).toBeChecked();
    expect(screen.getByRole("button", { name: "Lưu và đưa lên" })).toBeEnabled();

    fireEvent.click(living);
    fireEvent.click(screen.getByRole("button", { name: "Lưu và đưa lên" }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("community_import_clan", {
      p_clan: "clan",
      p_include_living: false,
      p_living_consent: false,
      p_abbreviate_name: true,
      p_hide_birth_year: true,
      p_hide_birth_place: true,
    }));
  });

  it("hiện trạng thái tham gia và đồng bộ hồ sơ đã đưa lên", async () => {
    mockCommunity({ hasImported: true });
    renderCommunity(<ClanCommunitySettingsCard clan={clan} userId="owner" />);
    expect(await screen.findByText("Đã đưa hồ sơ của dòng họ lên Đại gia phả.")).toBeInTheDocument();
    const sync = screen.getByRole("button", { name: "Đồng bộ thông tin" });
    await waitFor(() => expect(sync).toBeEnabled());
    fireEvent.click(sync);
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("community_sync_origin", { p_clan: "clan" }));
  });

  it("khung thêm hiển thị tóm tắt, dẫn đến đúng dòng họ và chỉ gửi p_clan", async () => {
    mockCommunity({ includeLiving: true, hasImported: true });
    const onDone = vi.fn();
    renderCommunity(<ImportClanPanel open onClose={vi.fn()} onDone={onDone} />);
    expect(await screen.findByText(/Có thêm người còn sống · Viết tắt tên · Ẩn năm sinh · Ẩn nơi sinh/))
      .toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Cài đặt dòng họ › Đại gia phả" }))
      .toHaveAttribute("href", "/clans/clan/settings?muc=chung#dai-gia-pha");
    expect(screen.queryByRole("checkbox")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Thêm vào" }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("community_import_clan", { p_clan: "clan" }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", { name: "Đồng bộ thông tin" }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("community_sync_origin", { p_clan: "clan" }));
  });
});
