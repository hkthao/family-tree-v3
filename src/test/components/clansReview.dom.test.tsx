/** @vitest-environment jsdom */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ConfirmDialogProvider } from "@/components/ConfirmDialog";
import { ToastProvider } from "@/components/Toast";
import { createClan, listCommunityClans, listMyClans } from "@/lib/queries/clans";
import { listHistoricalClans } from "@/lib/queries/historical";
import Clans from "@/pages/Clans";
import NewClan from "@/pages/NewClan";

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "tester" } }) }));
vi.mock("@/components/AppHeader", () => ({ AppHeader: () => null }));
vi.mock("@/components/PageGuide", () => ({
  PageGuide: ({ row }: { row: { content: React.ReactNode } }) => <button>{row.content}</button>,
}));
vi.mock("@/components/markdown/MarkdownEditor", () => ({ default: () => null }));
vi.mock("@/lib/queries/profile", () => ({
  getMyProfile: async () => ({ is_platform_admin: true }),
}));
vi.mock("@/lib/queries/clans", async (original) => ({
  ...await original<typeof import("@/lib/queries/clans")>(),
  createClan: vi.fn(),
  listMyClans: vi.fn(),
  listCommunityClans: vi.fn(),
}));
vi.mock("@/lib/queries/historical", async (original) => ({
  ...await original<typeof import("@/lib/queries/historical")>(),
  listHistoricalClans: vi.fn(),
}));

function LocationControls() {
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <output data-testid="location">{location.pathname}{location.search}</output>
      <button onClick={() => navigate(-1)}>Browser back</button>
    </>
  );
}

function mount(path = "/clans", desktop = true) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query === "(prefers-reduced-motion: reduce)" || (desktop && query.includes("min-width: 640px")),
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <ConfirmDialogProvider>
          <MemoryRouter initialEntries={[path]}>
            <LocationControls />
            <Routes>
              <Route path="/clans" element={<Clans />} />
              <Route path="/clans/new" element={<NewClan />} />
              <Route path="/clans/:id" element={<p>Created clan</p>} />
            </Routes>
          </MemoryRouter>
        </ConfirmDialogProvider>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

const location = () => screen.getByTestId("location");
const typeSearch = (value: string) =>
  fireEvent.change(screen.getByRole("searchbox", { name: "Tìm dòng họ" }), { target: { value } });
const waitForDebounce = () => act(async () => {
  await new Promise((resolve) => setTimeout(resolve, 350));
});

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(listHistoricalClans).mockResolvedValue([]);
  for (const list of [listMyClans, listCommunityClans]) {
    vi.mocked(list).mockImplementation(async (_userId, { page, pageSize }) => ({
      rows: [], total: 0, page, pageSize,
    }));
  }
});

afterEach(() => vi.unstubAllGlobals());

describe("Danh sách dòng họ", () => {
  it("giữ tab và bộ lọc vừa chọn khi tìm kiếm đang chờ", async () => {
    mount();
    typeSearch("Nguyễn");
    fireEvent.keyDown(screen.getByRole("tab", { name: "Của tôi" }), { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "Cộng đồng", selected: true })).toHaveFocus();
    fireEvent.click(screen.getByRole("button", { name: /Bộ lọc/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Hiển thị" }));
    const option = await screen.findByRole("option", { name: "Riêng tư" });
    expect(screen.getByRole("dialog")).toContainElement(option);
    fireEvent.click(option);

    await waitForDebounce();
    const params = new URLSearchParams(location().textContent?.split("?")[1]);
    expect(params.get("tab")).toBe("community");
    expect(params.get("vis")).toBe("private");
    expect(params.get("q")).toBe("Nguyễn");
  });

  it.each([true, false])("giữ form vừa mở khi tìm kiếm đang chờ (desktop=%s)", async (desktop) => {
    mount("/clans", desktop);
    typeSearch("Nguyễn");
    fireEvent.click(screen.getByTestId("create-clan-link"));

    await waitForDebounce();
    expect(location()).toHaveTextContent(desktop ? "/clans?panel=clan-new" : "/clans/new");
    expect(await screen.findByTestId("clan-submit-button")).toBeInTheDocument();
  });

  it("giữ tab Lịch sử khi truy vấn lỗi và cho thử lại mà không hiện phân trang cũ", async () => {
    vi.mocked(listHistoricalClans).mockRejectedValueOnce(new Error("Failed to fetch"));
    mount("/clans?tab=historical&page=2");

    expect(await screen.findByRole("alert")).toHaveTextContent("Không kết nối được máy chủ");
    const tab = screen.getByRole("tab", { name: "Lịch sử", selected: true });
    expect(screen.getByRole("tabpanel", { name: "Lịch sử" })).toHaveAttribute("id", tab.getAttribute("aria-controls"));
    expect(screen.queryByRole("navigation", { name: "Phân trang" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByText("Chưa có mục lịch sử")).toBeInTheDocument();
  });
});

describe("Form tạo dòng họ", () => {
  async function openAndFill() {
    mount();
    fireEvent.click(screen.getByTestId("create-clan-link"));
    const name = await screen.findByRole("textbox", { name: /Tên dòng họ/ });
    fireEvent.change(name, { target: { value: "Họ Nguyễn" } });
    return name;
  }

  it("hỏi trước khi Huỷ dữ liệu đã nhập trong ngăn kéo", async () => {
    const name = await openAndFill();
    const summary = name.closest("details")?.querySelector("summary");
    expect(summary).toBeTruthy();
    summary?.focus();
    expect(fireEvent.keyDown(summary!, { key: "Tab" })).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Huỷ" }));
    expect(await screen.findByText("Bạn có chắc muốn bỏ thay đổi chưa lưu?")).toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Tiếp tục nhập" })));
    expect(name).toHaveValue("Họ Nguyễn");
    fireEvent.click(screen.getByRole("button", { name: "Huỷ" }));
    fireEvent.click(await screen.findByRole("button", { name: "Bỏ thay đổi" }));
    await waitFor(() => expect(location()).toHaveTextContent(/^\/clans$/));
    expect(createClan).not.toHaveBeenCalled();
  });

  it("khóa Huỷ và Escape khi đang tạo, tránh chuyển trang sau khi đã rời form", async () => {
    let finish!: (clan: Awaited<ReturnType<typeof createClan>>) => void;
    vi.mocked(createClan).mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    await openAndFill();
    fireEvent.click(screen.getByTestId("clan-submit-button"));
    await waitFor(() => expect(screen.getByRole("button", { name: "Huỷ" })).toBeDisabled());
    fireEvent.keyDown(window, { key: "Escape" });
    expect(location()).toHaveTextContent("panel=clan-new");

    fireEvent.click(screen.getByRole("button", { name: "Browser back" }));
    await act(async () => finish({ id: "created" } as Awaited<ReturnType<typeof createClan>>));
    await screen.findByText("Đã tạo dòng họ");
    expect(location()).toHaveTextContent(/^\/clans$/);
  });
});
