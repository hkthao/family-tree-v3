/**
 * @vitest-environment jsdom
 */
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";

import { ToastProvider } from "@/components/Toast";

const nodeToPngBlob = vi.fn();
const nodeToJpegBlob = vi.fn();
const sharePngBlob = vi.fn();
const publishKhoeCard = vi.fn();
vi.mock("@/lib/cards/exportCard", () => ({
  imageUrlToDataUrl: async () => null,
  makeQrDataUrl: async () => "data:image/png;base64,QR",
  nodeToPngBlob: (...a: unknown[]) => nodeToPngBlob(...a),
  nodeToJpegBlob: (...a: unknown[]) => nodeToJpegBlob(...a),
  sharePngBlob: (...a: unknown[]) => sharePngBlob(...a),
  downloadBlob: vi.fn(),
}));
vi.mock("@/lib/cards/publishCard", () => ({
  makeShareToken: () => "tokenAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  publishKhoeCard: (...a: unknown[]) => publishKhoeCard(...a),
}));
vi.mock("@/lib/cards/fonts", () => ({
  CARD_FONTS: [{ id: "serif", label: "Serif", family: "serif" }],
  DEFAULT_CARD_FONT: "serif",
  ensureCardFontsLoaded: async () => {},
}));
vi.mock("@/lib/photoUpload", () => ({ getSignedPhotoUrl: async () => null }));
const getOrCreateGeneralInviteUrl = vi.fn();
vi.mock("@/components/community/inviteLink", () => ({
  getOrCreateGeneralInviteUrl: (...a: unknown[]) =>
    getOrCreateGeneralInviteUrl(...a),
}));
vi.mock("@/components/community/InviteCardDialog", () => ({
  InviteCardEditor: ({
    url,
    clanId,
    variants,
    typeSlot,
  }: {
    url: string;
    clanId: string;
    variants: string[];
    typeSlot?: React.ReactNode;
  }) => (
    <div data-testid="invite-body">
      {typeSlot}
      INVITE:{clanId}:{url}:{variants.join("+")}
    </div>
  ),
}));
vi.mock("@/lib/cards/registry", () => {
  const tplA = {
    id: "a",
    name: "Mẫu A",
    genre: "story",
    kicker: "KA",
    render: () => <div>RENDER-A</div>,
  };
  const tplB = {
    id: "b",
    name: "Mẫu B",
    genre: "story",
    kicker: "KB",
    render: () => <div>RENDER-B</div>,
  };
  return { CARD_TEMPLATES: [tplA, tplB], templatesByGenre: () => [tplA, tplB] };
});
const clanCtx = {
  clan: { id: "c1", name: "Họ Trần", myRole: "member", isPlatformAdmin: false },
};
vi.mock("@/hooks/useClanContext", async (orig) => ({
  ...(await orig<typeof import("@/hooks/useClanContext")>()),
  useClanContext: () => clanCtx,
  effectiveRole: () => clanCtx.clan.myRole,
}));
vi.mock("@/hooks/useMediaQuery", async (orig) => ({
  ...(await orig<typeof import("@/hooks/useMediaQuery")>()),
  useMediaQuery: () => true,
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/lib/queries/tree", () => ({
  getTreeData: async () => ({
    persons: [{ id: "p1", full_name: "Trần Văn A", photo_path: null }],
  }),
}));

import KhoeCardPage from "@/pages/clan/KhoeCardPage";

const seed = {
  initialTitle: "Chào đón",
  initialExcerpt: "Lời nhắn",
  shareUrl: "https://app.example/share/t",
};
const renderPage = (over: Record<string, unknown> = {}) =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <ToastProvider>
        <MemoryRouter
          initialEntries={[
            {
              pathname: "/clans/c1/thiep/khoe/new",
              state: { seed: { ...seed, ...over } },
            },
          ]}
        >
          <KhoeCardPage />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );

beforeEach(() => {
  for (const m of [
    nodeToPngBlob,
    nodeToJpegBlob,
    sharePngBlob,
    publishKhoeCard,
    getOrCreateGeneralInviteUrl,
  ])
    m.mockReset();
  getOrCreateGeneralInviteUrl.mockResolvedValue(
    "https://app.example/share/inv/cung-gop?tab=gop",
  );
  nodeToPngBlob.mockResolvedValue(new Blob(["x"], { type: "image/png" }));
  nodeToJpegBlob.mockResolvedValue(new Blob(["og"], { type: "image/jpeg" }));
  sharePngBlob.mockResolvedValue("shared");
  publishKhoeCard.mockResolvedValue({ id: "k1" });
  clanCtx.clan.myRole = "member";
  Object.assign(navigator, {
    clipboard: { writeText: vi.fn().mockResolvedValue(undefined) },
  });
  Object.assign(globalThis, {
    requestAnimationFrame: (cb: () => void) => setTimeout(cb, 0),
  });
});
afterEach(cleanup);

const goStep = (n: number, label: string) =>
  fireEvent.click(
    screen.getByRole("button", { name: new RegExp(`${n}\\s*${label}`) }),
  );

describe("Trang tạo thiệp khoe — 3 bước", () => {
  it("mở ở bước Kiểu thiệp: chọn thể loại + khổ + mẫu; CHƯA có ô chữ / nút chia sẻ", () => {
    renderPage();
    expect(screen.getByLabelText("Bạn muốn khoe điều gì?")).toBeInTheDocument();
    expect(screen.getByLabelText("Khổ thiệp")).toHaveValue("square");
    expect(screen.queryByLabelText("Tiêu đề")).toBeNull();
    expect(screen.queryByRole("button", { name: "Chia sẻ" })).toBeNull();
    expect(
      (screen.getByRole("button", { name: /Quay lại/ }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });

  it("bấm mẫu là ảnh xem trước đổi ngay; lựa chọn giữ khi đi sang bước khác rồi quay lại", () => {
    renderPage();
    const list = screen.getByRole("listbox", { name: "Chọn mẫu" });
    const options = within(list).getAllByRole("option");
    expect(options.map((o) => o.getAttribute("aria-selected"))).toEqual([
      "true",
      "false",
    ]);
    expect(
      within(screen.getByTestId("card-preview")).getByText("RENDER-A"),
    ).toBeInTheDocument();
    fireEvent.click(within(list).getByRole("option", { name: /Mẫu B/ }));
    expect(
      within(screen.getByTestId("card-preview")).getByText("RENDER-B"),
    ).toBeInTheDocument();
    goStep(3, "Gửi");
    goStep(1, "Kiểu thiệp");
    expect(screen.getByRole("option", { name: /Mẫu B/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("đổi khổ thiệp bằng ô chọn", () => {
    renderPage();
    fireEvent.change(screen.getByLabelText("Khổ thiệp"), {
      target: { value: "vertical" },
    });
    expect(screen.getByLabelText("Khổ thiệp")).toHaveValue("vertical");
  });

  it("bước Nội dung: sửa chữ, kiểu chữ; giá trị giữ khi quay lại rồi tới lại", () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: /Tiếp theo/ }));
    fireEvent.change(screen.getByDisplayValue("Chào đón"), {
      target: { value: "Tin vui mới" },
    });
    expect(screen.getByText("Kiểu chữ tiêu đề")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Quay lại/ }));
    expect(screen.getByText("Bạn muốn khoe điều gì?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Tiếp theo/ }));
    expect(screen.getByDisplayValue("Tin vui mới")).toBeInTheDocument();
  });

  it("bấm chấm bước nhảy thẳng; bước cuối không còn Tiếp theo, có Tải ảnh", () => {
    renderPage();
    goStep(3, "Gửi");
    expect(screen.getByRole("button", { name: /Tải ảnh/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Tiếp theo/ })).toBeNull();
    expect(
      screen.getByRole("button", { name: /Quay lại/ }),
    ).toBeInTheDocument();
  });

  it("bước Gửi: chia sẻ xuất ảnh và gọi sharePngBlob; không khoe thì không lưu link công khai, không dựng ảnh OG", async () => {
    renderPage();
    goStep(3, "Gửi");
    fireEvent.click(screen.getByRole("button", { name: "Chia sẻ" }));
    await waitFor(() => expect(sharePngBlob).toHaveBeenCalled());
    expect(publishKhoeCard).not.toHaveBeenCalled();
    expect(nodeToJpegBlob).not.toHaveBeenCalled();
  });

  it("chế độ khoe: chọn hạn, cảnh báo công khai, chia sẻ lưu thiệp đúng hạn; sao chép link khoe", async () => {
    renderPage({ publish: { personId: "p1", subtitle: "Đời 32" } });
    goStep(3, "Gửi");
    expect(
      screen.getByText(/sẽ công khai tới khi hết hạn/),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "1 tuần" }));
    fireEvent.click(screen.getByRole("button", { name: "Chia sẻ" }));
    await waitFor(() =>
      expect(publishKhoeCard).toHaveBeenCalledWith(
        expect.objectContaining({
          clanId: "c1",
          personId: "p1",
          subtitle: "Đời 32",
          ttlDays: 7,
        }),
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: /Sao chép link/ }));
    await waitFor(() =>
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
        expect.stringMatching(/\/khoe\/tokenA+$/),
      ),
    );
  });

  it("người ngoài dòng họ: không có chế độ khoe (không lưu link công khai) và không có tab Mời người thân góp", async () => {
    clanCtx.clan.myRole = null as unknown as string;
    renderPage({ publish: { personId: "p1" } });
    expect(
      screen.queryByRole("tab", { name: "Mời người thân góp" }),
    ).toBeNull();
    goStep(3, "Gửi");
    expect(screen.queryByText(/sẽ công khai tới khi hết hạn/)).toBeNull();
  });

  it("khoe: dựng thêm ảnh OG 1200×630 gửi kèm khi lưu thiệp; dựng lỗi thì vẫn lưu (không ogBlob)", async () => {
    renderPage({ publish: {} });
    goStep(3, "Gửi");
    fireEvent.click(screen.getByRole("button", { name: "Chia sẻ" }));
    await waitFor(() => expect(publishKhoeCard).toHaveBeenCalled());
    expect(nodeToJpegBlob).toHaveBeenCalledWith(expect.anything(), 1200, 630);
    expect(
      (publishKhoeCard.mock.calls[0][0] as { ogBlob: Blob }).ogBlob.type,
    ).toBe("image/jpeg");
    publishKhoeCard.mockClear();
    nodeToJpegBlob.mockRejectedValue(new Error("render"));
    fireEvent.click(screen.getByRole("button", { name: "Chia sẻ" }));
    await waitFor(() => expect(publishKhoeCard).toHaveBeenCalled());
    expect(
      (publishKhoeCard.mock.calls[0][0] as { ogBlob: Blob | null }).ogBlob,
    ).toBeNull();
    expect(sharePngBlob).toHaveBeenCalledTimes(2);
  });

  it("thành viên có ô chọn loại thiệp (không còn hai tab); chọn Mời người thân góp mới lấy link, đổi lại Khoe vẫn còn", async () => {
    renderPage();
    expect(screen.queryByRole("tab")).toBeNull();
    expect(getOrCreateGeneralInviteUrl).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Bạn muốn làm gì?"), {
      target: { value: "invite" },
    });
    expect(await screen.findByTestId("invite-body")).toHaveTextContent(
      "INVITE:c1:https://app.example/share/inv/cung-gop?tab=gop:chung+camon",
    );
    expect(getOrCreateGeneralInviteUrl).toHaveBeenCalledWith("c1");
    fireEvent.change(screen.getByLabelText("Bạn muốn làm gì?"), {
      target: { value: "share" },
    });
    expect(screen.getByText("Bạn muốn khoe điều gì?")).toBeInTheDocument();
  });

  it("không tạo được link mời góp: báo lỗi, không sập", async () => {
    getOrCreateGeneralInviteUrl.mockRejectedValue(new Error("boom"));
    renderPage();
    fireEvent.change(screen.getByLabelText("Bạn muốn làm gì?"), {
      target: { value: "invite" },
    });
    expect(
      await screen.findByText(/Không tạo được link mời góp/),
    ).toBeInTheDocument();
  });

  it("mở thẳng không có ngữ cảnh: thiệp trống, vẫn thiết kế được", () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ToastProvider>
          <MemoryRouter initialEntries={["/clans/c1/thiep/khoe/new"]}>
            <KhoeCardPage />
          </MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>,
    );
    expect(screen.getByLabelText("Bạn muốn khoe điều gì?")).toBeInTheDocument();
  });
});
