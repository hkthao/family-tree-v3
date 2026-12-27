// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import Login from "@/pages/Login";
import ResetPassword from "@/pages/ResetPassword";
import Signup from "@/pages/Signup";

const { getDemoClanIds, signInWithOtp, signInWithPassword, signUp, updateUser } = vi.hoisted(() => ({
  signInWithPassword: vi.fn(),
  updateUser: vi.fn(),
  getDemoClanIds: vi.fn<() => Promise<string[]>>(),
  signInWithOtp: vi.fn(),
  signUp: vi.fn(),
}));

vi.mock("@/lib/queries/platformSettings", () => ({ getDemoClanIds }));
vi.mock("@/lib/supabase", () => ({ supabase: { auth: {
  signInWithOtp, signInWithPassword, signUp, updateUser,
  getSession: () => Promise.resolve({ data: { session: {} } }),
  onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
} } }));
vi.mock("@/lib/i18n/useLocale", () => ({ useChangeLocale: () => vi.fn() }));
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));

function renderPage(page: ReactNode, path: string) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}>{page}</MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.stubGlobal("__APP_VERSION__", "0.1.0");
  vi.stubGlobal("__APP_COMMIT__", "test");
  vi.stubGlobal("__APP_BUILD_DATE__", "2026-12-26");
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

it("mở form email, giữ next và gửi liên kết với địa chỉ đã nhập", async () => {
  getDemoClanIds.mockResolvedValue(["demo"]);
  signInWithOtp.mockResolvedValue({ error: null });

  renderPage(<Login />, "/login?next=%2Fclans%2Fc1");
  expect(await screen.findByRole("link", { name: "Xem thử gia phả mẫu" }))
    .toHaveAttribute("href", "/xem/clans/demo");
  fireEvent.click(screen.getByRole("button", { name: "Đăng nhập bằng email" }));
  expect(screen.getByRole("link", { name: "Đăng ký tài khoản mới" }))
    .toHaveAttribute("href", "/signup?next=%2Fclans%2Fc1");
  expect(screen.getByLabelText("Mật khẩu (bắt buộc)")).toHaveAttribute("minlength", "8");

  const email = screen.getByRole("textbox", { name: "Email (bắt buộc)" });
  fireEvent.change(email, { target: { value: "ban@example.com" } });
  fireEvent.click(screen.getByRole("button", { name: "Xoá Email" }));
  expect(email).toHaveValue("");
  expect(email).toHaveFocus();
  expect(screen.queryByRole("button", { name: "Xoá Email" })).toBeNull();
  fireEvent.change(email, { target: { value: "ban@example.com" } });
  fireEvent.click(screen.getByRole("button", { name: "Đăng nhập bằng liên kết qua email" }));
  expect(screen.queryByLabelText("Mật khẩu (bắt buộc)")).toBeNull();
  expect(screen.getByRole("textbox", { name: "Email (bắt buộc)" })).toHaveValue("ban@example.com");
  fireEvent.click(screen.getByRole("button", { name: "Gửi liên kết qua email" }));

  expect(await screen.findByRole("status")).toHaveTextContent("Đã gửi liên kết đăng nhập.");
  expect(signInWithOtp).toHaveBeenCalledWith({
    email: "ban@example.com",
    options: { emailRedirectTo: `${window.location.origin}/clans/c1` },
  });
});

it("mở nút đăng ký và Google sau khi đồng ý điều khoản", () => {
  renderPage(<Signup />, "/signup");
  const submit = screen.getByRole("button", { name: "Tạo tài khoản" });
  const google = screen.getByRole("button", { name: "Tiếp tục với Google" });
  expect(submit).toBeDisabled();
  expect(google).toBeDisabled();

  fireEvent.click(screen.getByRole("checkbox", { name: /Tôi đã đọc và đồng ý với/ }));
  expect(submit).toBeEnabled();
  expect(google).toBeEnabled();
  expect(signUp).not.toHaveBeenCalled();
});

it("đăng nhập bằng mật khẩu, hiện lỗi máy chủ trả về", async () => {
  getDemoClanIds.mockResolvedValue([]);
  signInWithPassword.mockResolvedValue({ error: { message: "Invalid login credentials" } });
  renderPage(<Login />, "/login");
  fireEvent.click(screen.getByRole("button", { name: "Đăng nhập bằng email" }));
  expect(screen.getByRole("link", { name: "Điều khoản sử dụng" })).toBeInTheDocument();
  fireEvent.change(screen.getByRole("textbox", { name: "Email (bắt buộc)" }), { target: { value: "ban@example.com" } });
  fireEvent.change(screen.getByLabelText("Mật khẩu (bắt buộc)"), { target: { value: "x".repeat(8) } });
  fireEvent.click(screen.getByRole("button", { name: "Đăng nhập" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Email hoặc mật khẩu không đúng.");
});

it("không đổi mật khẩu khi hai ô không khớp", async () => {
  renderPage(<ResetPassword />, "/reset-password");
  fireEvent.change(screen.getByLabelText("Mật khẩu mới (bắt buộc)"), { target: { value: "a".repeat(8) } });
  const confirm = screen.getByLabelText("Nhập lại mật khẩu (bắt buộc)");
  expect(confirm).toHaveAttribute("minlength", "0");
  fireEvent.change(confirm, { target: { value: "b".repeat(7) } });
  const nut = screen.getByRole("button", { name: "Đổi mật khẩu" });
  await waitFor(() => expect(nut).toBeEnabled());
  fireEvent.click(nut);
  expect(await screen.findByRole("alert")).toHaveTextContent("Mật khẩu nhập lại không khớp.");
  expect(updateUser).not.toHaveBeenCalled();
});

it("đăng ký chờ xác nhận email thì hướng dẫn xem hộp thư, không chuyển trang", async () => {
  signUp.mockResolvedValue({ data: { session: null }, error: null });
  renderPage(<Signup />, "/signup");
  fireEvent.click(screen.getByRole("checkbox", { name: /Tôi đã đọc và đồng ý với/ }));
  fireEvent.change(screen.getByRole("textbox", { name: "Email (bắt buộc)" }), { target: { value: "ban@example.com" } });
  fireEvent.change(screen.getByLabelText("Mật khẩu (bắt buộc)"), { target: { value: "x".repeat(8) } });
  fireEvent.click(screen.getByRole("button", { name: "Tạo tài khoản" }));
  expect(await screen.findByRole("status")).toHaveTextContent("Đã gửi email xác nhận.");
});

it("đang đăng nhập bằng mật khẩu thì khoá Google", async () => {
  getDemoClanIds.mockResolvedValue([]);
  signInWithPassword.mockReturnValue(new Promise(() => {}));
  renderPage(<Login />, "/login");
  fireEvent.click(screen.getByRole("button", { name: "Đăng nhập bằng email" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Email (bắt buộc)" }), { target: { value: "ban@example.com" } });
  fireEvent.change(screen.getByLabelText("Mật khẩu (bắt buộc)"), { target: { value: "x".repeat(8) } });
  fireEvent.click(screen.getByRole("button", { name: "Đăng nhập" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "Tiếp tục với Google" })).toBeDisabled());
});
