// @vitest-environment jsdom
import { act, fireEvent, render, cleanup, screen, within, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider, onlineManager } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { expect, it, vi } from "vitest";
import { ClanContextProvider } from "@/hooks/useClanContext";
import { ConfirmDialogProvider } from "@/components/ConfirmDialog";
import { ToastProvider } from "@/components/Toast";
import { queryKeys } from "@/lib/queries/keys";
import { getTreeData } from "@/lib/queries/tree";
import Dashboard from "@/pages/clan/Dashboard";

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/lib/queries/community", async (original) => ({
  ...await original<typeof import("@/lib/queries/community")>(),
  recordMemberVisit: async () => undefined,
}));

vi.mock("@/lib/queries/tree", async (original) => ({
  ...await original<typeof import("@/lib/queries/tree")>(),
  getTreeData: vi.fn(),
}));

const clan = {
  id: "c1", myRole: "editor", isPlatformAdmin: false, name: "Họ Nguyễn Thử",
  kind: "family", disabled_features: [], generation_offset: 0, data_version: 1,
  description: "Gia phả và tư liệu của Họ Nguyễn Thử. Các chi cùng góp ảnh, chuyện kể và ghi chép về các đời. Mời mọi người cùng bổ sung gia phả và giữ gìn kỷ niệm của cả nhà.",
} as const;

it("keeps the invite action and uses the grouped side column on desktop", () => {
  onlineManager.setOnline(false);
  localStorage.removeItem("home:side-closed");
  for (const [name, width, populated] of [["mobile",360,true], ["desktop",1280,true], ["empty",360,false]] as const) {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query.startsWith("(min-width:") && width >= Number(query.match(/\d+/)?.[0]),
      addEventListener() {}, removeEventListener() {},
    }));
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
    const id = "c1", user = "u1";
    client.setQueryData(queryKeys.clan(id, user), clan);
    client.setQueryData(queryKeys.treeData(id, user), {
      persons: populated ? [{ id: "p1", full_name: "Nguyễn Văn Thử", generation: 1, gender: "M", is_living: false }] : [],
      unions: [],
    });
    client.setQueryData(queryKeys.clanStats(id, user), {
      total_persons: populated ? 126 : 0, max_generation: 7, males: 65, females: 61, living: 110, deceased: 16,
    });
    client.setQueryData(queryKeys.events(id, user), []);
    client.setQueryData([...queryKeys.anniversaries(id, user), "persons"], []);
    client.setQueryData(queryKeys.subscriptions(id, user), []);
    client.setQueryData(queryKeys.clanCompletion(id, user), { percent: 72, total: 126, complete: 91 });
    client.setQueryData(queryKeys.clanTodoSummary(id, user), [{ category: "missing_parents", count: 12 }]);
    client.setQueryData(["community-summary", id], { recent: [], pending_memories: 0, pending_contributions: 0 });
    if (name === "desktop") {
      client.setQueryData(["home-news", user], [{
        id: "news1", level: "update", published_at: "2000-01-01T00:00:00Z",
        title: "Tin mới của dòng họ", body: "Nội dung thông báo",
      }]);
    }
    const dom = render(
      <MemoryRouter initialEntries={["/clans/c1"]}>
        <QueryClientProvider client={client}>
          <ConfirmDialogProvider><ToastProvider>
            <ClanContextProvider value={{ clan: clan as any }}>
              <Routes><Route path="/clans/:clanId" element={
                <div className="min-h-screen bg-background lg:pl-72 lg:pr-[var(--home-side-w,0px)]">
                  <header className="h-16 px-4 py-4">Họ Nguyễn Thử</header>
                  <main className="container app-frame max-w-4xl"><Dashboard /></main>
                </div>
              } /></Routes>
            </ClanContextProvider>
          </ToastProvider></ConfirmDialogProvider>
        </QueryClientProvider>
      </MemoryRouter>,
    );
    const invite = screen.getByRole("button", { name: populated ? "Góp ảnh: tạo link mời cả nhà" : "Mời góp ảnh" });
    // Nút đứng đầu trang, không nằm trong thẻ Ảnh và đóng góp.
    expect(!!invite.closest(".overview-shortcuts")).toBe(populated);
    fireEvent.click(invite);
    expect(screen.getByRole("dialog", { name: "Mời người thân đóng góp" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Huỷ" }));
    if (name === "desktop") {
      const side = screen.getByRole("complementary", { name: "Dành cho bạn" });
      const column = within(side);
      expect(side.getAttribute("data-home-side")).toBe("open");
      expect(side.getAttribute("data-overview-side")).toBe("open");
      expect(column.queryByRole("heading", { name: "Khác" })).toBeNull();
      expect(column.getByRole("heading", { name: "Lịch ngày" })).toBeTruthy();
      expect(column.getByRole("heading", { name: "Khám phá" })).toBeTruthy();
      expect(column.getByRole("heading", { name: "Trang chủ" })).toBeTruthy();

      const dateLink = () => column.getByRole("link", { name: "Xem chi tiết ngày" }).getAttribute("href");
      const todayHref = dateLink();
      fireEvent.click(column.getByRole("button", { name: "Ngày trước" }));
      expect(dateLink()).not.toBe(todayHref);
      fireEvent.click(column.getByRole("button", { name: "Ngày sau" }));
      expect(dateLink()).toBe(todayHref);
      fireEvent.click(column.getByRole("button", { name: "Ngày sau" }));
      fireEvent.click(column.getByRole("button", { name: "Về hôm nay" }));
      expect(dateLink()).toBe(todayHref);

      const news = column.getByRole("button", { name: "Có gì mới" });
      expect(news.getAttribute("aria-expanded")).toBe("false");
      fireEvent.click(news);
      expect(news.getAttribute("aria-expanded")).toBe("true");
      expect(column.getByRole("link", { name: "Xem thêm" }).getAttribute("href")).toBe("/announcements");
      fireEvent.click(news);
      expect(column.queryByRole("link", { name: "Xem thêm" })).toBeNull();

      fireEvent.click(column.getByRole("button", { name: "Tuỳ chỉnh trang chủ" }));
      const settings = screen.getByRole("dialog", { name: "Tuỳ chỉnh trang chủ" });
      expect(settings).toBeTruthy();
      expect(screen.queryByRole("complementary", { name: "Dành cho bạn" })).toBeNull();
      fireEvent.keyDown(settings, { key: "Escape" });

      const close = screen.getByRole("button", { name: "Thu gọn cột phụ" });
      close.focus();
      fireEvent.click(close);
      const rail = screen.getByRole("button", { name: /^Mở cột phụ/ });
      expect(rail).toHaveFocus();
      expect(rail.getAttribute("data-home-side")).toBe("closed");
      expect(rail.getAttribute("data-overview-side")).toBe("closed");
      expect(localStorage.getItem("home:side-closed")).toBe("1");
      fireEvent.click(rail);
      expect(screen.getByRole("complementary", { name: "Dành cho bạn" })).toBeTruthy();
      expect(screen.getByRole("button", { name: "Thu gọn cột phụ" })).toHaveFocus();
      expect(localStorage.getItem("home:side-closed")).toBe("0");
    } else {
      expect(screen.queryByRole("complementary", { name: "Dành cho bạn" })).toBeNull();
    }
    if (name === "mobile" || name === "empty") {
      fireEvent.click(screen.getByRole("button", { name: "Tuỳ chỉnh trang chủ" }));
      expect(screen.getByRole("dialog", { name: "Tuỳ chỉnh trang chủ" })).toBeTruthy();
    }
    dom.unmount();
    client.clear();
    cleanup();
  }
  onlineManager.setOnline(true);
  vi.unstubAllGlobals();
});


it("keeps loading after stats arrive and retries a failed tree query", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
  const getTree = vi.mocked(getTreeData);
  let rejectTree!: (error: Error) => void;
  getTree
    .mockImplementationOnce(() => new Promise((_, reject) => { rejectTree = reject; }))
    .mockResolvedValueOnce({ persons: [], families: [] });
  client.setQueryData(queryKeys.clanStats("c1", "u1"), { total_persons: 0 });
  vi.stubGlobal("matchMedia", () => ({
    matches: false, addEventListener() {}, removeEventListener() {},
  }));
  try {
    render(
      <MemoryRouter>
        <QueryClientProvider client={client}>
          <ConfirmDialogProvider><ToastProvider>
            <ClanContextProvider value={{ clan: clan as any }}>
              <Dashboard />
            </ClanContextProvider>
          </ToastProvider></ConfirmDialogProvider>
        </QueryClientProvider>
      </MemoryRouter>,
    );
    await waitFor(() => expect(getTree).toHaveBeenCalledTimes(1));
    expect(screen.getByText("Đang tải…")).toBeInTheDocument();
    expect(screen.queryByText("Thao tác nhanh")).not.toBeInTheDocument();
    expect(screen.queryByText("Chưa có ai trong dòng họ")).toBeNull();

    act(() => rejectTree(new Error("tree request failed")));
    expect(await screen.findByRole("alert")).toHaveTextContent("Không tải được gia phả");
    expect(screen.queryByText("Đang tải…")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByText("Chưa có ai trong dòng họ")).toBeInTheDocument();
    expect(getTree).toHaveBeenCalledTimes(2);
  } finally {
    cleanup();
    client.clear();
    vi.unstubAllGlobals();
  }
});
