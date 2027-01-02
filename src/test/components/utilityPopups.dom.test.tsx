// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { AvatarCropDialog } from "@/components/AvatarCropDialog";
import { ConfirmDialogProvider, useConfirm } from "@/components/ConfirmDialog";
import { QrCodeModal } from "@/components/QrCodeModal";
import { UpdateBanner } from "@/components/UpdateBanner";
import { applyPendingUpdate, subscribeUpdateAvailable } from "@/lib/pwa";

vi.mock("@/lib/pwa", () => ({
  applyPendingUpdate: vi.fn(),
  subscribeUpdateAvailable: vi.fn((listener) => {
    listener(true);
    return vi.fn();
  }),
}));

vi.mock("qrcode", () => ({ default: { toCanvas: vi.fn() } }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("hiện nút Cập nhật và cho phép để sau", () => {
  const { unmount } = render(<UpdateBanner />);
  fireEvent.click(screen.getByRole("button", { name: "Cập nhật" }));
  expect(applyPendingUpdate).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("button", { name: "Để sau" }));
  expect(screen.queryByRole("status")).toBeNull();
  unmount();
  expect(vi.mocked(subscribeUpdateAvailable).mock.results[0].value).toHaveBeenCalled();
});

it.each([
  { personal: true, size: 264, margin: 4 },
  { personal: false, size: 320, margin: 1 },
])("tạo QR $size px và tải PNG với bố cục tương ứng", async ({ personal, size, margin }) => {
  const { default: qr } = await import("qrcode");
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/png;base64,test");
  const onDownloadPdf = vi.fn(async () => {});
  const url = "https://example.test/khoe/abc123";

  render(
    <ConfirmDialogProvider>
      <QrCodeModal
        personal={personal}
        title="QR · Nguyễn Văn Thử"
        url={url}
        open
        onClose={vi.fn()}
        onDownloadPdf={onDownloadPdf}
      />
    </ConfirmDialogProvider>,
  );

  const dialog = screen.getByRole("dialog", { name: "QR · Nguyễn Văn Thử" });
  const canvas = screen.getByLabelText("Mã QR");
  const download = await screen.findByRole("link", { name: "Lưu ảnh QR" });
  expect(canvas).toHaveAttribute("width", String(size));
  expect(canvas).toHaveAttribute("height", String(size));
  expect(qr.toCanvas).toHaveBeenLastCalledWith(canvas, url, expect.objectContaining({ width: size, margin }));
  expect(dialog.className.includes("lg:w-[420px]")).toBe(personal);
  expect(download).toHaveAttribute("download", "qr-gia-pha.png");
  fireEvent.click(screen.getByRole("button", { name: "Tải PDF danh thiếp" }));
  expect(onDownloadPdf).toHaveBeenCalledTimes(1);
  await screen.findByRole("button", { name: "Tải PDF danh thiếp" });
});

it("hộp căn ảnh có nút đóng chung và giữ thao tác huỷ, dùng ảnh gốc", ({ onTestFinished }) => {
  // jsdom không có triển khai showModal/close.
  const prototype = HTMLDialogElement.prototype;
  const descriptors = Object.getOwnPropertyDescriptors(prototype);
  Object.defineProperties(prototype, {
    showModal: {
      configurable: true,
      value(this: HTMLDialogElement) { this.open = true; },
    },
    close: {
      configurable: true,
      value(this: HTMLDialogElement) { this.open = false; },
    },
  });
  onTestFinished(() => {
    cleanup();
    Reflect.deleteProperty(prototype, "showModal");
    Reflect.deleteProperty(prototype, "close");
    Object.defineProperties(prototype, descriptors);
  });
  vi.stubGlobal("URL", Object.assign(class extends URL {}, {
    createObjectURL: vi.fn(() => "blob:test"),
    revokeObjectURL: vi.fn(),
  }));
  const file = new File(["image"], "portrait.png", { type: "image/png" });
  const onCancel = vi.fn();
  const onUnreadable = vi.fn();
  render(<AvatarCropDialog file={file} onCancel={onCancel} onConfirm={vi.fn()} onUnreadable={onUnreadable} />);

  expect(screen.getByRole("dialog", { name: "Căn ảnh đại diện" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Dùng ảnh này" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Dùng ảnh gốc" }));
  expect(onUnreadable).toHaveBeenCalledWith(file);
  fireEvent.click(screen.getByRole("button", { name: "Huỷ" }));
  expect(onCancel).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("button", { name: "Đóng" }));
  expect(onCancel).toHaveBeenCalledTimes(2);
});

it("ẩn hộp xác nhận khỏi tương tác trong lúc chạy hiệu ứng đóng", async () => {
  const resolved = vi.fn();
  function Trigger() {
    const confirm = useConfirm();
    return <button type="button" onClick={() => void confirm({ title: "Xoá ảnh?" }).then(resolved)}>Xoá ảnh</button>;
  }
  render(<ConfirmDialogProvider><Trigger /></ConfirmDialogProvider>);
  fireEvent.click(screen.getByRole("button", { name: "Xoá ảnh" }));
  const dialog = screen.getByRole("dialog", { name: "Xoá ảnh?" });
  fireEvent.click(screen.getByRole("button", { name: "Huỷ" }));
  expect(dialog).toHaveAttribute("inert");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  await waitFor(() => expect(resolved).toHaveBeenCalledWith(false));
  await waitFor(() => expect(dialog).not.toBeInTheDocument());
});
