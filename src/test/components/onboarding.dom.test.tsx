import { activateLocale } from "@/lib/i18n";
import { I18nRoot } from "@/lib/i18n/I18nRoot";
/** @vitest-environment jsdom */
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ReplayLink } from "@/components/onboarding/ReplayLink";
import { PersonSearchStep } from "@/components/onboarding/steps/PersonSearchStep";
import { SelectStep } from "@/components/onboarding/steps/SelectStep";
import { track } from "@/lib/analytics";
import { localStorageStore, type State } from "@/lib/onboarding/store";
import { useOnboarding } from "@/lib/onboarding/useOnboarding";

import CommunityOnboardingPage from "@/features/community-tree/CommunityOnboardingPage";
import { CommunityOnboardingInvite } from "@/features/community-tree/CommunityOnboardingInvite";

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: null }) }));
vi.mock("@/components/Toast", () => ({
  useToast: () => ({ success: vi.fn() }),
}));
vi.mock("@/lib/supabase", () => ({ supabase: {} }));
vi.mock("@/features/community-tree/api", () => ({
  getStatus: async () => ({ signed_in: false }),
  importClan: vi.fn(),
  communityErrorText: (message: string) => message,
}));
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));

const id = "mau";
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
      localStorageStore.set(id, saved);
      expect(localStorageStore.get(id)).toEqual(saved);
      localStorageStore.reset(id);
      expect(localStorageStore.get(id)).toBeNull();
    } finally {
      spies.forEach((spy) => spy.mockRestore());
      localStorageStore.reset(id);
    }
  });
});

it("chỉ đánh dấu khi bỏ qua hoặc hoàn thành và hiện lại khi nâng phiên bản", () => {
  const { result, rerender } = renderHook(
    ({ version }) => useOnboarding({ id, version }),
    { initialProps: { version: 1 } },
  );
  expect(result.current.shouldAutoOpen).toBe(true);
  expect(result.current.shouldAutoOpen).toBe(true);
  act(() => result.current.skip("chon"));
  expect(result.current.shouldAutoOpen).toBe(false);
  expect(localStorageStore.get(id)).toMatchObject({
    version: 1,
    status: "skipped",
  });

  rerender({ version: 2 });
  expect(result.current.shouldAutoOpen).toBe(true);
  act(() => result.current.finish("thong-tin"));
  expect(result.current.shouldAutoOpen).toBe(false);
  expect(localStorageStore.get(id)).toMatchObject({
    version: 2,
    status: "done",
  });
  act(() => result.current.reset());
  expect(result.current.shouldAutoOpen).toBe(true);
});

const guidePath = "/dai-gia-pha/bat-dau";
const treePath = "/dai-gia-pha";
const guideId = "dai_gia_pha";

function NavigationProbe() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <output aria-label="URL">
        {pathname}
        {search}
      </output>
      <button onClick={() => navigate(-1)}>Back trình duyệt</button>
      <button onClick={() => navigate(1)}>Forward trình duyệt</button>
    </>
  );
}

function renderRoute(initialEntry = guidePath) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[treePath, initialEntry]}>
        <NavigationProbe />
        <Routes>
          <Route path={guidePath} element={<CommunityOnboardingPage />} />
          <Route path={treePath} element={<h1>Cây chung</h1>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function click(name: string | RegExp) {
  fireEvent.click(screen.getByRole("button", { name }));
}

function expectUrl(url: string) {
  expect(screen.getByLabelText("URL").textContent).toBe(url);
}

it("đẩy bước vào lịch sử và giữ đáp án qua Back, Forward và Quay lại", () => {
  renderRoute();
  expect(screen.getByRole("button", { name: "Chọn một mục" })).toBeDisabled();
  click(/Tìm theo họ và quê gốc/);
  click("Tiếp");
  expectUrl(`${guidePath}?b=ho-va-que`);
  fireEvent.change(screen.getByRole("textbox", { name: "Họ" }), {
    target: { value: "Huỳnh" },
  });
  click("Back trình duyệt");
  expectUrl(guidePath);
  expect(
    screen.getByRole("button", { name: /Tìm theo họ và quê gốc/ }),
  ).toHaveAttribute("aria-pressed", "true");
  click("Forward trình duyệt");
  expect(screen.getByRole("textbox", { name: "Họ" })).toHaveValue("Huỳnh");
  click("Quay lại");
  expectUrl(guidePath);
  expect(
    screen.getByRole("heading", { name: "Bạn muốn làm gì hôm nay?" }),
  ).toHaveFocus();
  expect(track).toHaveBeenCalledWith("onboarding_dai_gia_pha_open", {
    step: "muc-dich",
  });
  expect(track).toHaveBeenCalledWith("onboarding_dai_gia_pha_step", {
    step: "ho-va-que",
  });
});

it.each(["ho-va-que", "khong-co", ""])(
  "về bước đầu khi mở trực tiếp b=%s",
  (step) => {
    renderRoute(`${guidePath}?b=${step}`);
    expectUrl(guidePath);
    expect(
      screen.getByRole("heading", { name: "Bạn muốn làm gì hôm nay?" }),
    ).toBeVisible();
    click("Back trình duyệt");
    expectUrl(treePath);
  },
);

it("lưu done và mở Danh bạ với họ, quê đã nhập", async () => {
  renderRoute();
  click(/Tìm theo họ và quê gốc/);
  click("Tiếp");
  fireEvent.change(screen.getByRole("textbox", { name: "Họ" }), {
    target: { value: "Huỳnh" },
  });
  fireEvent.change(screen.getByRole("textbox", { name: "Quê gốc" }), {
    target: { value: "Quảng Nam" },
  });
  click("Tiếp");
  await screen.findByRole("heading", { name: "Cây chung" });
  expectUrl(`${treePath}?xem=danhba&q=Hu%E1%BB%B3nh+Qu%E1%BA%A3ng+Nam`);
  expect(localStorageStore.get(guideId)).toMatchObject({
    status: "done",
    version: 1,
  });
  expect(track).toHaveBeenCalledWith("onboarding_dai_gia_pha_finish", {
    step: "ho-va-que",
  });
});

it.each([
  ["Để sau", "skipped"],
  ["Thoát", null],
])("%s về cây và lưu trạng thái theo lựa chọn", (label, status) => {
  renderRoute();
  click(label);
  expectUrl(treePath);
  expect(localStorageStore.get(guideId)?.status ?? null).toBe(status);
});

it("chỉ mời ở cách xem Cây khi chưa chọn người và luồng còn mới", () => {
  const invite = (view: "cay" | "danhba", center: string | null) => (
    <MemoryRouter>
      <CommunityOnboardingInvite view={view} center={center} />
    </MemoryRouter>
  );
  const { rerender } = render(invite("danhba", null));
  expect(screen.queryByRole("link", { name: "Bắt đầu" })).toBeNull();
  rerender(invite("cay", "p1"));
  expect(screen.queryByRole("link", { name: "Bắt đầu" })).toBeNull();
  localStorageStore.set(guideId, { ...saved, version: 0 });
  rerender(invite("cay", null));
  expect(screen.getByRole("link", { name: "Bắt đầu" })).toHaveAttribute(
    "href",
    guidePath,
  );
  click("Để sau");
  expect(localStorageStore.get(guideId)?.status).toBe("skipped");
  expect(screen.queryByRole("link", { name: "Bắt đầu" })).toBeNull();
});

it("ẩn lời mời sau khi hoàn thành và vẫn có link xem lại", () => {
  localStorageStore.set(guideId, saved);
  render(
    <MemoryRouter>
      <CommunityOnboardingInvite view="cay" center={null} />
      <ReplayLink to={guidePath} />
    </MemoryRouter>,
  );
  expect(screen.queryByRole("link", { name: "Bắt đầu" })).toBeNull();
  expect(
    screen.getByRole("link", { name: /Xem hướng dẫn ở\sđây/ }),
  ).toHaveAttribute("href", guidePath);
});

it("lọc và chọn kết quả đầu bằng Enter", () => {
  const change = vi.fn();
  render(
    <SelectStep
      label="Dòng họ"
      options={[
        { value: "a", label: "Họ Nguyễn" },
        { value: "b", label: "Họ Nguyễn Văn" },
        { value: "c", label: "Họ Trần" },
        { value: "d", label: "Họ Lê" },
        { value: "e", label: "Họ Phạm" },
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

it("renders the National Family Tree onboarding invitation in English", async () => {
  await activateLocale("en", false);
  try {
    const { container } = render(
      <I18nRoot>
        <MemoryRouter>
          <CommunityOnboardingInvite view="cay" center={null} />
        </MemoryRouter>
      </I18nRoot>,
    );
    expect(screen.getByText("First time visiting the National Family Tree?")).toBeVisible();
    expect(screen.getByRole("link", { name: "Start" })).toBeVisible();
    expect(container.textContent).not.toMatch(/[À-ỹ]/);
  } finally {
    await act(() => activateLocale("vi", false));
  }
});
