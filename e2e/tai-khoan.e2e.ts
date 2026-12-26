import { expect, test } from "playwright/test";

import { dangKy, dangNhap, khongTranNgang, taiKhoanMoi } from "./helpers";

test("đăng ký, đăng xuất rồi đăng nhập lại", async ({ page }) => {
  const tk = taiKhoanMoi();
  await dangKy(page, tk);
  await khongTranNgang(page);

  await page.goto("/account");
  await page.getByTestId("account-logout-button").click();
  await expect(page).toHaveURL(/\/login/);
  await khongTranNgang(page);

  await dangNhap(page, tk);
  // Đăng nhập xong phải quay về đúng trang đang xem trước đó.
  await expect(page).toHaveURL(/\/account$/);
});

test("sai mật khẩu thì báo lỗi, không vào được", async ({ page }) => {
  await page.goto("/login");
  await dangNhap(page, taiKhoanMoi());
  await expect(page.getByTestId("auth-notice-error")).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});

test("chưa đăng nhập thì không vào được trang trong", async ({ page }) => {
  await page.goto("/clans");
  await expect(page).toHaveURL(/\/login\?next=/);
});
