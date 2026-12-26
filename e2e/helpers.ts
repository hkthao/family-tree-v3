import { randomUUID } from "node:crypto";

import { expect, type Page } from "playwright/test";

// Chọn phần tử bằng `data-testid` để test không vỡ khi đổi chữ hay đổi giao diện.

export interface TaiKhoan {
  email: string;
  matKhau: string;
}

/** Tài khoản thử tạo mới mỗi lần chạy, chỉ tồn tại trên Supabase local. */
export function taiKhoanMoi(): TaiKhoan {
  return { email: `e2e-${randomUUID()}@example.test`, matKhau: randomUUID() };
}

export async function dangKy(page: Page, tk: TaiKhoan) {
  await page.goto("/signup");
  await page.getByTestId("auth-email").fill(tk.email);
  await page.getByTestId("auth-password").fill(tk.matKhau);
  await page.getByTestId("signup-consent").check();
  await page.getByTestId("signup-submit").click();
  await expect(page).toHaveURL(/\/clans/);
}

export async function dangNhap(page: Page, tk: TaiKhoan) {
  await page.getByTestId("login-email-open").click();
  await page.getByTestId("auth-email").fill(tk.email);
  await page.getByTestId("auth-password").fill(tk.matKhau);
  await page.getByTestId("login-submit").click();
}

export async function taoDongHo(page: Page, ten: string): Promise<string> {
  await page.goto("/clans/new");
  await page.getByTestId("clan-name-input").fill(ten);
  await page.getByTestId("clan-submit-button").click();
  await expect(page).toHaveURL(/\/clans\/[0-9a-f-]{36}/);
  return /\/clans\/([0-9a-f-]{36})/.exec(page.url())![1];
}

export async function themThuyTo(page: Page, clanId: string, hoTen: string) {
  await page.goto(`/clans/${clanId}/people/new`);
  await page.getByTestId("person-name-input").fill(hoTen);
  await page.getByTestId("person-is-root-checkbox").check();
  await page.getByTestId("person-submit-button").click();
  // Phải về đúng danh bạ: rời trang vì bị đá về đăng nhập hay gặp lỗi thì không tính là đã lưu.
  await expect(page).toHaveURL(new RegExp(`/clans/${clanId}/people(\\?|$)`));
}

/** Trang không được cuộn ngang: lỗi bố cục hay gặp nhất khi đổi giao diện. */
export async function khongTranNgang(page: Page) {
  // Đo sau khi tải xong dữ liệu và phông chữ, kẻo đo lúc trang còn trống.
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), {
      message: `Trang ${new URL(page.url()).pathname} bị tràn ngang`,
    })
    .toBeLessThanOrEqual(1);
}
