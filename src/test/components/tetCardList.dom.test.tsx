/**
 * @vitest-environment jsdom
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ConfirmDialogProvider } from "@/components/ConfirmDialog";
import { ToastProvider } from "@/components/Toast";

const clanCtx = { clan: { id: "c1", name: "Nhà Trần", myRole: "member", isPlatformAdmin: false } };
vi.mock("@/hooks/useClanContext", async (orig) => ({
  ...(await orig<typeof import("@/hooks/useClanContext")>()),
  useClanContext: () => clanCtx,
  effectiveRole: () => clanCtx.clan.myRole,
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));

const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();
const rows = [
  { kind: "greeting", title: "Chúc Tết", subtitle: null, id: "k1", token: "tokA", image_path: "c1/tokA.png", to_name: "Bà Ngoại", from_name: "Minh", message: "Chúc bà năm mới sức khoẻ", view_count: 3, expires_at: day(30), created_at: "2026-12-01T00:00:00Z" },
  { kind: "greeting", title: "Chúc Tết", subtitle: null, id: "k2", token: "tokB", image_path: null, to_name: "Chú Hai", from_name: "Minh", message: "Chúc chú vạn sự như ý", view_count: 9, expires_at: day(-2), created_at: "2026-11-01T00:00:00Z" },
];
const khoeRows = [
  { kind: "khoe", title: "Gia phả họ Trần", subtitle: "Mời góp thông tin", id: "k3", token: "tokC", image_path: "c1/tokC.png", to_name: null, from_name: null, message: null, view_count: 40, expires_at: day(10), created_at: "2026-12-05T00:00:00Z" },
];
const endCardNow = vi.fn();
vi.mock("@/lib/queries/share-hub", () => ({ endCardNow: (...a: unknown[]) => endCardNow(...a) }));
const del = vi.fn();
vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: () => ({
      select: () => {
        let kind = "";
        const b: Record<string, unknown> = {
          eq: (col: string, v: string) => {
            if (col === "kind") kind = v;
            return b;
          },
          order: () => b,
          limit: async () => ({ data: kind === "khoe" ? khoeRows : rows, error: null }),
        };
        return b;
      },
      delete: () => ({ eq: (...a: unknown[]) => del(...a) }),
    }),
    storage: { from: () => ({ remove: async () => ({}) }) },
  },
}));

import TetCardList from "@/pages/clan/TetCardList";

function renderList(url = "/clans/c1/thiep") {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ToastProvider>
        <ConfirmDialogProvider>
          <MemoryRouter initialEntries={[url]}>
            <TetCardList />
          </MemoryRouter>
        </ConfirmDialogProvider>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  del.mockReset().mockResolvedValue({ error: null });
  endCardNow.mockReset().mockResolvedValue(undefined);
  clanCtx.clan.myRole = "member";
});
afterEach(cleanup);

describe("TetCardList — danh sách thiệp kiểu Danh bạ", () => {
  it("liệt kê thiệp dạng dòng, có nút nổi Tạo thiệp trỏ trang thiết kế riêng, không ảnh nhỏ bên trái", async () => {
    const { container } = renderList();
    expect(await screen.findByText("Gửi Bà Ngoại")).toBeTruthy();
    expect(screen.getByText("Gửi Chú Hai")).toBeTruthy();
    expect(container.querySelector("img")).toBeNull();
    // Nút nổi "Tạo thiệp": bấm sổ hai lựa chọn Thiệp chúc / Thiệp giới thiệu gia phả, mỗi cái mở trang thiết kế riêng.
    fireEvent.click(screen.getByRole("button", { name: "Tạo thiệp" }));
    expect(screen.getByRole("menuitem", { name: /Thiệp chúc/ }).getAttribute("href")).toBe("/clans/c1/thiep/new");
    expect(screen.getByRole("menuitem", { name: /Thiệp giới thiệu gia phả/ }).getAttribute("href")).toBe("/clans/c1/thiep/khoe/new");
    fireEvent.click(screen.getByRole("button", { name: "Thao tác với Bà Ngoại" }));
    expect(
      screen
        .getAllByRole("link", { name: "Sửa thiệp" })
        .some((link) => link.getAttribute("href") === "/clans/c1/thiep/k1/edit"),
    ).toBe(true);
  });

  it("tìm không dấu theo người nhận / lời chúc", async () => {
    renderList();
    await screen.findByText("Gửi Bà Ngoại");
    fireEvent.change(screen.getByRole("searchbox", { name: "Tìm thiệp" }), { target: { value: "chu hai" } });
    await waitFor(() => expect(screen.queryByText("Gửi Bà Ngoại")).toBeNull());
    expect(screen.getByText("Gửi Chú Hai")).toBeTruthy();
  });

  it("lọc còn hạn / hết hạn qua URL", async () => {
    renderList("/clans/c1/thiep?st=expired");
    expect(await screen.findByText("Gửi Chú Hai")).toBeTruthy();
    expect(screen.queryByText("Gửi Bà Ngoại")).toBeNull();
  });

  it("menu ... có Sao chép link, Sửa, Xoá; thiệp hết hạn không sao chép được", async () => {
    renderList();
    await screen.findByText("Gửi Bà Ngoại");
    for (const name of ["Bà Ngoại", "Chú Hai", "Gia phả họ Trần"]) {
      fireEvent.click(screen.getByRole("button", { name: `Thao tác với ${name}` }));
    }
    const copies = screen.getAllByRole("button", { name: "Sao chép link" });
    // 2 thiệp chúc + 1 thiệp khoe của mình; thiệp chúc hết hạn (k2) không sao chép được
    expect(copies).toHaveLength(3);
    expect(copies.filter((b) => (b as HTMLButtonElement).disabled)).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: "Xoá thiệp" })).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: "Gỡ thiệp" })).toHaveLength(1);
  });

  it("thành viên thường cũng thấy thiệp khoe của mình (chung danh sách), lọc loại qua URL", async () => {
    renderList();
    await screen.findByText("Gửi Bà Ngoại");
    expect(screen.getByText("Gia phả họ Trần")).toBeTruthy();
    cleanup();
    renderList("/clans/c1/thiep?kind=greeting");
    await screen.findByText("Gửi Bà Ngoại");
    expect(screen.queryByText("Gia phả họ Trần")).toBeNull();
  });

  it("quản trị viên: thiệp khoe nằm chung danh sách, lọc loại qua URL, gỡ bằng cho hết hạn ngay", async () => {
    clanCtx.clan.myRole = "admin";
    renderList("/clans/c1/thiep?kind=khoe");
    expect(await screen.findByText("Gia phả họ Trần")).toBeTruthy();
    expect(screen.queryByText("Gửi Bà Ngoại")).toBeNull();
    // thiệp khoe không có nút Sửa (chỉ thiệp chúc sửa được trong trình thiết kế)
    expect(screen.queryByRole("link", { name: "Sửa thiệp" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Thao tác với Gia phả họ Trần" }));
    fireEvent.click(screen.getByRole("button", { name: "Gỡ thiệp" }));
    const ok = await screen.findAllByRole("button", { name: "Gỡ thiệp" });
    fireEvent.click(ok[ok.length - 1]);
    await waitFor(() => expect(endCardNow).toHaveBeenCalledWith("k3"));
  });

  it("quản trị viên, không lọc: thấy cả hai loại", async () => {
    clanCtx.clan.myRole = "admin";
    renderList();
    expect(await screen.findByText("Gia phả họ Trần")).toBeTruthy();
    expect(screen.getByText("Gửi Bà Ngoại")).toBeTruthy();
  });

  it("xoá thiệp: hỏi xác nhận rồi xoá dòng", async () => {
    renderList();
    await screen.findByText("Gửi Bà Ngoại");
    fireEvent.click(screen.getByRole("button", { name: "Thao tác với Bà Ngoại" }));
    fireEvent.click(screen.getAllByRole("button", { name: "Xoá thiệp" })[0]);
    const dialogBtns = await screen.findAllByRole("button", { name: "Xoá thiệp" });
    fireEvent.click(dialogBtns[dialogBtns.length - 1]);
    await waitFor(() => expect(del).toHaveBeenCalledWith("id", "k1"));
  });
});
