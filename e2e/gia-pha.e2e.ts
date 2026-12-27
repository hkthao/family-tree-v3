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
  await expect(page.getByTestId("tree-count")).toHaveText("Đang hiện đủ 1 người.");
  await khongTranNgang(page);

  await page.goto(`/clans/${clanId}/people`);
  await dong.click();
  await page.getByTestId("delete-person-button").click();
  await page.getByTestId("confirm-dialog-confirm").click();
  await expect(page.getByTestId("empty-state")).toBeVisible();
  // Tải lại để chắc là đã xoá thật trên máy chủ, không chỉ biến mất trên màn hình.
  await page.reload();
  await expect(page.getByTestId("empty-state")).toBeVisible();
  await expect(dong).toHaveCount(0);
});

test("thêm con cho thuỷ tổ, hai người nối với nhau", async ({ page }) => {
  await dangKy(page, taiKhoanMoi());
  const clanId = await taoDongHo(page, "Họ Thử Quan Hệ");
  await themThuyTo(page, clanId, "Cụ Thử Gốc");

  await page.goto(`/clans/${clanId}/people`);
  const dong = page.getByTestId("person-row");
  await dong.click();
  await page.getByRole("dialog").getByRole("tab", { name: "Quan hệ" }).click();
  await page.getByTestId("add-child-button").click();
  await page.getByTestId("child-name-input").fill("Con Thử Một");
  await page.getByTestId("child-submit-button").click();
  await expect(page.getByTestId("child-name-input")).toBeHidden();

  await page.goto(`/clans/${clanId}/people`);
  await expect(dong).toHaveCount(2);
  // Người con ở đời 2: chứng tỏ quan hệ cha con đã lưu, không chỉ tạo thêm một người rời.
  await expect(dong.filter({ hasText: "Con Thử Một" })).toContainText("Đời 2");
  await page.goto(`/clans/${clanId}/tree`);
  await expect(page.getByTestId("tree-count")).toHaveText("Đang hiện đủ 2 người.");
});
