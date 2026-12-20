// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ReminderCard } from "@/components/ReminderCard";
import type { PushState } from "@/hooks/usePushSubscription";
import { track } from "@/lib/analytics";
import { queryKeys } from "@/lib/queries/keys";
import { updateMyNotifyViaPush } from "@/lib/queries/push";

const { push, toast } = vi.hoisted(() => ({
  push: { state: "default" as PushState, enable: vi.fn() },
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/hooks/usePushSubscription", () => ({ usePushSubscription: () => push }));
vi.mock("@/components/Toast", () => ({ useToast: () => toast }));
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));
vi.mock("@/lib/queries/profile", () => ({ getMyProfile: () => new Promise(() => {}) }));
vi.mock("@/lib/queries/members", () => ({ listClanMembers: () => new Promise(() => {}) }));
vi.mock("@/lib/queries/push", () => ({ updateMyNotifyViaPush: vi.fn() }));

function showCard({
  clanId = "clan-a",
  userId = "user-a",
  enabled = false,
  self = false,
  waiting,
}: {
  clanId?: string;
  userId?: string;
  enabled?: boolean;
  self?: boolean;
  waiting?: "profile" | "members";
} = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  if (waiting !== "profile") {
    client.setQueryData(queryKeys.myProfile(userId), { notify_via_push: enabled });
  }
  if (waiting !== "members") {
    client.setQueryData(queryKeys.clanMembers(clanId, userId), [
      { user_id: userId, self_person_id: self ? "person-a" : null },
    ]);
  }
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ReminderCard clanId={clanId} userId={userId} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const title = "Nhắc ngày giỗ";
const enableLabel = "Bật nhắc trên máy này";
const identifyLabel = "Chọn tên của tôi";

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  push.state = "default";
  push.enable.mockResolvedValue({ ok: true });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("ReminderCard", () => {
  it.each(["profile", "members"] as const)("ẩn khi đang tải %s", (waiting) => {
    showCard({ waiting });
    expect(screen.queryByRole("region", { name: title })).not.toBeInTheDocument();
    expect(track).not.toHaveBeenCalled();
  });

  it("ẩn trong lúc kiểm tra máy và khi đã thiết lập đủ", () => {
    push.state = "loading";
    const loading = showCard();
    expect(screen.queryByRole("region", { name: title })).not.toBeInTheDocument();
    loading.unmount();
    expect(track).not.toHaveBeenCalled();

    push.state = "subscribed";
    showCard({ enabled: true, self: true });
    expect(screen.queryByRole("region", { name: title })).not.toBeInTheDocument();
    expect(track).not.toHaveBeenCalled();
  });

  it.each([
    ["ios-not-standalone", /Thêm vào Màn hình chính/],
    ["denied", /Máy này đang chặn thông báo/],
    ["unsupported", /Trình duyệt này không gửi được lời nhắc/],
  ] as const)("hiện hướng dẫn cho %s", (state, copy) => {
    push.state = state;
    showCard();
    expect(screen.getByText(copy)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: enableLabel })).not.toBeInTheDocument();
    expect(track).toHaveBeenCalledWith("reminder_card_view", { state });
    if (state === "unsupported") {
      expect(screen.getByRole("link", { name: "Mở lịch sự kiện" }))
        .toHaveAttribute("href", "/clans/clan-a/events");
    }
  });

  it.each(["default", "subscribed"] as const)("mời bật khi tùy chọn đang tắt (%s)", (state) => {
    push.state = state;
    showCard();
    expect(screen.getByRole("button", { name: enableLabel })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: identifyLabel })).not.toBeInTheDocument();
  });

  it("mời chọn vị trí trong cây khi push đã bật", () => {
    push.state = "subscribed";
    showCard({ enabled: true });
    expect(screen.getByRole("link", { name: identifyLabel }))
      .toHaveAttribute("href", "/clans/clan-a/tree?view=lineage");
    expect(screen.getByText(/ông bà, tổ tiên của bạn là ai/)).toBeInTheDocument();
  });

  it("ẩn bước hiện tại theo tài khoản và hiện lại sau 14 ngày", () => {
    const now = Date.now();
    const clock = vi.spyOn(Date, "now").mockReturnValue(now);
    const card = showCard();
    fireEvent.click(screen.getByRole("button", { name: "Để sau" }));
    expect(screen.queryByRole("region", { name: title })).not.toBeInTheDocument();
    expect(track).toHaveBeenCalledWith("reminder_card_later", { state: "enable" });
    card.unmount();

    const otherClan = showCard({ clanId: "clan-b" });
    expect(screen.queryByRole("region", { name: title })).not.toBeInTheDocument();
    otherClan.unmount();
    showCard({ userId: "user-b" });
    expect(screen.getByRole("region", { name: title })).toBeInTheDocument();
    cleanup();

    push.state = "denied";
    showCard();
    expect(screen.getByText(/Máy này đang chặn thông báo/)).toBeInTheDocument();
    cleanup();

    clock.mockReturnValue(now + 14 * 24 * 60 * 60 * 1000);
    push.state = "default";
    showCard();
    expect(screen.getByRole("button", { name: enableLabel })).toBeInTheDocument();
  });

  it("chỉ ẩn bước chọn vị trí trong dòng họ hiện tại", () => {
    push.state = "subscribed";
    showCard({ enabled: true });
    fireEvent.click(screen.getByRole("button", { name: "Để sau" }));
    cleanup();

    const sameClan = showCard({ enabled: true });
    expect(screen.queryByRole("link", { name: identifyLabel })).not.toBeInTheDocument();
    sameClan.unmount();
    showCard({ clanId: "clan-b", enabled: true });
    expect(screen.getByRole("link", { name: identifyLabel })).toBeInTheDocument();
  });

  it("chỉ báo đã bật sau khi lưu tùy chọn", async () => {
    let finishSave = () => {};
    vi.mocked(updateMyNotifyViaPush).mockReturnValue(
      new Promise<void>((resolve) => { finishSave = resolve; }),
    );
    push.state = "subscribed";
    showCard();
    fireEvent.click(screen.getByRole("button", { name: enableLabel }));
    await waitFor(() => expect(updateMyNotifyViaPush).toHaveBeenCalledWith("user-a", true));
    expect(toast.success).not.toHaveBeenCalled();

    finishSave();
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    expect(track).toHaveBeenCalledWith("reminder_card_click", { state: "enable", action: "enable" });
    expect(track).toHaveBeenCalledWith("reminder_card_enabled", { state: "enable" });
    expect(await screen.findByRole("link", { name: identifyLabel })).toBeInTheDocument();
  });

  it("báo lỗi đăng ký mà không lưu tùy chọn", async () => {
    push.enable.mockResolvedValue({ ok: false, error: "Chưa cấp quyền" });
    showCard();
    fireEvent.click(screen.getByRole("button", { name: enableLabel }));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(updateMyNotifyViaPush).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("báo lỗi lưu tùy chọn mà không báo đã bật", async () => {
    vi.mocked(updateMyNotifyViaPush).mockRejectedValue(new Error("Không lưu được"));
    showCard();
    fireEvent.click(screen.getByRole("button", { name: enableLabel }));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(toast.success).not.toHaveBeenCalled();
  });
});
