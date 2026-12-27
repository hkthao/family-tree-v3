// @vitest-environment jsdom
import { fireEvent, render, cleanup, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider, onlineManager } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { expect, it, vi } from "vitest";
import { ClanContextProvider } from "@/hooks/useClanContext";
import { ConfirmDialogProvider } from "@/components/ConfirmDialog";
import { ToastProvider } from "@/components/Toast";
import { queryKeys } from "@/lib/queries/keys";
import Dashboard from "@/pages/clan/Dashboard";

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/lib/queries/community", async (original) => ({
  ...await original<typeof import("@/lib/queries/community")>(),
  recordMemberVisit: async () => undefined,
}));

const clan = {
  id: "c1", myRole: "editor", isPlatformAdmin: false, name: "Họ Nguyễn Thử",
  kind: "family", disabled_features: [], generation_offset: 0, data_version: 1,
  description: "Gia phả và tư liệu của Họ Nguyễn Thử. Các chi cùng góp ảnh, chuyện kể và ghi chép về các đời. Mời mọi người cùng bổ sung gia phả và giữ gìn kỷ niệm của cả nhà.",
} as const;

it("places the invite action in the populated card and above the empty state", () => {
  onlineManager.setOnline(false);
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
    const invite = screen.getByRole("button", { name: "Mời góp ảnh" });
    expect(!!invite.closest('section[aria-label="Ảnh và đóng góp"]')).toBe(populated);
    fireEvent.click(invite);
    expect(screen.getByRole("dialog", { name: "Mời người thân đóng góp" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Huỷ" }));
    if (name === "mobile") {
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
