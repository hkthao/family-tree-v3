/** @vitest-environment jsdom */
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ConfirmDialogProvider } from "@/components/ConfirmDialog";
import { OnboardingFlow } from "@/components/onboarding/OnboardingFlow";
import { ReplayLink } from "@/components/onboarding/ReplayLink";
import { ChoiceStep } from "@/components/onboarding/steps/ChoiceStep";
import { InfoStep } from "@/components/onboarding/steps/InfoStep";
import { PersonSearchStep } from "@/components/onboarding/steps/PersonSearchStep";
import { SelectStep } from "@/components/onboarding/steps/SelectStep";
import { track } from "@/lib/analytics";
import { localStorageStore, type State } from "@/lib/onboarding/store";
import type { OnboardingFlow as Flow } from "@/lib/onboarding/types";
import { useOnboarding } from "@/lib/onboarding/useOnboarding";

vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));

const id = "mau";
const flowVersion = { id, version: 1 };
const saved: State = { version: 1, status: "done", at: 123 };

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});

describe("localStorageStore", () => {
  it("đọc, ghi và xoá riêng theo luồng", () => {
    expect(localStorageStore.get(id)).toBeNull();
    localStorageStore.set(id, saved);
    expect(localStorageStore.get(id)).toEqual(saved);
    expect(localStorageStore.get("khac")).toBeNull();
    localStorageStore.reset(id);
    expect(localStorageStore.get(id)).toBeNull();
  });

  it("bỏ qua dữ liệu lỗi và vẫn hoạt động khi trình duyệt chặn bộ nhớ", () => {
    localStorage.setItem(`onboarding:${id}`, "{");
    expect(localStorageStore.get(id)).toBeNull();
    const spies = (["getItem", "setItem", "removeItem"] as const).map(
      (method) =>
        vi.spyOn(Storage.prototype, method).mockImplementation(() => {
          throw new DOMException("Blocked", "SecurityError");
        }),
    );
    try {
      expect(localStorageStore.get(id)).toBeNull();
      expect(() => localStorageStore.set(id, saved)).not.toThrow();
      expect(() => localStorageStore.reset(id)).not.toThrow();
    } finally {
      spies.forEach((spy) => spy.mockRestore());
    }
  });
});

it("chỉ đánh dấu khi bỏ qua hoặc hoàn thành và hiện lại khi nâng phiên bản", () => {
  const { result, rerender } = renderHook(
    ({ version }) => useOnboarding({ id, version }),
    { initialProps: { version: 1 } },
  );
  expect(result.current.shouldAutoOpen).toBe(true);
  act(() => result.current.start());
  expect(result.current.open).toBe(true);
  act(() => result.current.close());
  expect(result.current.shouldAutoOpen).toBe(true);
  act(() => result.current.skip("chon"));
  expect(result.current.shouldAutoOpen).toBe(false);
  expect(localStorageStore.get(id)).toMatchObject({
    version: 1,
    status: "skipped",
  });

  rerender({ version: 2 });
  expect(result.current.shouldAutoOpen).toBe(true);
  act(() => result.current.start());
  act(() => result.current.finish("thong-tin"));
  expect(result.current.open).toBe(false);
  expect(result.current.shouldAutoOpen).toBe(false);
  expect(localStorageStore.get(id)).toMatchObject({
    version: 2,
    status: "done",
  });
  act(() => result.current.reset());
  expect(result.current.shouldAutoOpen).toBe(true);
});

it("giữ lựa chọn khi quay lại và chạy đúng hành động ở nhánh đã chọn", async () => {
  const finish = vi.fn();
  const flow: Flow = {
    ...flowVersion,
    steps: [
      {
        id: "chon",
        kind: "choice",
        title: "Chọn việc",
        render: ({ answer, onAnswer }) => (
          <ChoiceStep
            value={answer}
            onChange={onAnswer}
            choices={[
              {
                value: "doc",
                label: "Đọc",
                description: "Đọc hướng dẫn",
                icon: <span />,
              },
              {
                value: "mo",
                label: "Mở",
                description: "Mở ngay",
                icon: <span />,
              },
            ]}
          />
        ),
        next: (answer) => (answer === "doc" ? "thong-tin" : { done: finish }),
      },
      {
        id: "thong-tin",
        kind: "info",
        title: "Thông tin",
        render: () => (
          <InfoStep image={{ src: "/cay.png", alt: "Cây mẫu" }}>
            Cách dùng
          </InfoStep>
        ),
        next: () => ({ done: { to: "/doc" } }),
      },
    ],
  };
  function Sample() {
    const controller = useOnboarding(flow);
    return (
      <>
        <ReplayLink start={controller.start} />
        <OnboardingFlow
          flow={flow}
          context={undefined}
          controller={controller}
        />
      </>
    );
  }
  render(
    <MemoryRouter>
      <ConfirmDialogProvider>
        <Sample />
      </ConfirmDialogProvider>
    </MemoryRouter>,
  );
  const replay = screen.getByRole("button", { name: "Xem lại hướng dẫn" });
  fireEvent.click(replay);
  const dialog = within(screen.getByRole("dialog", { name: "Hướng dẫn" }));
  expect(dialog.getByRole("button", { name: "Tiếp" })).toBeDisabled();
  fireEvent.click(dialog.getByRole("button", { name: /Đọc hướng dẫn/ }));
  fireEvent.click(dialog.getByRole("button", { name: "Tiếp" }));
  expect(dialog.getByRole("img", { name: "Cây mẫu" })).toBeVisible();
  fireEvent.click(dialog.getByRole("button", { name: "Quay lại" }));
  expect(dialog.getByRole("button", { name: /Đọc hướng dẫn/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  fireEvent.click(dialog.getByRole("button", { name: /Mở ngay/ }));
  const next = dialog.getByRole("button", { name: "Tiếp" });
  next.focus();
  fireEvent.keyDown(next, { key: "Tab" });
  expect(dialog.getByRole("button", { name: "Đóng" })).toHaveFocus();
  await act(async () => {
    fireEvent.click(next);
  });
  expect(finish).toHaveBeenCalledOnce();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(track).toHaveBeenCalledWith("onboarding_mau_open", { step: "chon" });
  expect(track).toHaveBeenCalledWith("onboarding_mau_step", {
    step: "thong-tin",
  });
  expect(track).toHaveBeenCalledWith("onboarding_mau_finish", { step: "chon" });
});

it("lọc và chọn kết quả đầu bằng Enter", () => {
  const change = vi.fn();
  render(
    <SelectStep
      label="Dòng họ"
      options={[
        { value: "a", label: "Họ Nguyễn" },
        { value: "b", label: "Họ Nguyễn Văn" },
      ]}
      onChange={change}
    />,
  );
  const select = screen.getByRole("combobox", { name: "Dòng họ" });
  fireEvent.click(select);
  const filter = screen.getByRole("textbox", { name: "Lọc danh sách" });
  expect(filter).toHaveFocus();
  fireEvent.change(filter, { target: { value: "nguyen" } });
  fireEvent.keyDown(filter, { key: "Enter" });
  expect(change).toHaveBeenCalledWith("a");
  expect(select).toHaveFocus();
});

it("tìm người bằng hàm truyền vào và chọn bằng nút chuẩn", async () => {
  const search = vi.fn(async () => [{ id: "p1", label: "Nguyễn Văn An" }]);
  const change = vi.fn();
  render(<PersonSearchStep search={search} onChange={change} />);
  fireEvent.change(screen.getByRole("textbox", { name: "Họ và tên" }), {
    target: { value: "An" },
  });
  const result = await screen.findByRole("button", { name: "Nguyễn Văn An" });
  result.focus();
  expect(result).toHaveFocus();
  fireEvent.click(result);
  expect(search).toHaveBeenCalledWith("An");
  expect(change).toHaveBeenLastCalledWith("p1");
});
