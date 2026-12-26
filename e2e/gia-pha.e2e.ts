import { expect, test } from "playwright/test";

import { dangKy, khongTranNgang, taiKhoanMoi, taoDongHo, themThuyTo } from "./helpers";

test("tạo dòng họ, thêm người, xem, sửa, xem cây rồi xoá", async ({ page }) => {
  await dangKy(page, taiKhoanMoi());
  const clanId = await taoDongHo(page, "Họ Thử E2E");
  await khongTranNgang(page);

  await themThuyTo(page, clanId, "Người Thử Một");
  await page.goto(`/clans/${clanId}/people`);
  const dong = page.getByTestId("person-row");
  await expect(dong).toContainText("Người Thử Một");
  await khongTranNgang(page);

  await dong.click();
  await page.getByTestId("edit-person-link").click();
  await page.getByTestId("edit-person-name-input").fill("Người Thử Đã Sửa");
  await page.getByTestId("edit-person-submit-button").click();
  // Form sửa là ngăn kéo: chờ nó đóng (lưu xong) rồi mới rời trang, kẻo lệnh lưu bị cắt ngang.
  await expect(page.getByTestId("edit-person-name-input")).toBeHidden();
  await page.goto(`/clans/${clanId}/people`);
  await expect(dong).toContainText("Người Thử Đã Sửa");

  await page.goto(`/clans/${clanId}/tree`);
  await expect(page.getByTestId("tree-count")).toContainText("1");
  await khongTranNgang(page);

  await page.goto(`/clans/${clanId}/people`);
  await dong.click();
  await page.getByTestId("delete-person-button").click();
  await page.getByTestId("confirm-dialog-confirm").click();
  await expect(page.getByTestId("empty-state")).toBeVisible();
});
