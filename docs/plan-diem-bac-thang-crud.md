# Plan: "Điểm đặt người trên bậc thang" thành màn danh sách hình nền (thêm / sửa / xoá)

Trạng thái: chờ chốt, chưa viết mã. Theo `docs/design-language.md`, mục "Màn hình danh sách: Danh bạ là chuẩn" và "Ngăn kéo xem / sửa".

## Hiện trạng

| Phần | Đang ở đâu |
|---|---|
| Danh sách 11 hình nền | Viết cứng trong `src/pages/clan/BacThang.tsx` (`THEMES`, gồm "Mặc định") |
| Ảnh | File tĩnh `public/bac-thang/nen/<id>-doc.webp`, `<id>-ngang.webp` (10 bộ) |
| Toạ độ bậc, cỡ người | `platform_settings`, khoá `bac_thang.diem.<id>-<doc\|ngang>` |
| Trang quản trị | `BacThangDiemPage.tsx`: chọn hình trong ô chọn, chấm điểm ngay trên trang |

Muốn thêm một hình mới hiện phải sửa mã và deploy.

## Màn mới

**Danh sách** (khuôn Danh bạ):

- Ô tìm theo tên, phễu trong ô. Bộ lọc: đang hiện / đang ẩn, đã chấm đủ / chưa chấm.
- Một khung chia vạch. Mỗi dòng: ảnh nhỏ (bản dọc), tên, ngày cập nhật, chip "Dọc 18/18", "Ngang 12/18", "Đang ẩn", "Có sẵn".
- `Pagination`; nút nổi "+" để thêm. Bấm dòng mở ngăn kéo (`?panel=ladder-bg-view|ladder-bg-edit&pid=`).

**Ngăn kéo lớn**: xem (chỉ đọc) → "Sửa" → `[Xoá] [Hủy] [Lưu]` (`ViewEditActions`).

1. Tên hình (tiếng Việt, tiếng Anh tuỳ chọn), thứ tự, công tắc "Hiện cho mọi người".
2. Ảnh dọc 1500×2000 và ảnh ngang 2000×1125 (`FileDropzone`, nén WebP, kiểm tỉ lệ).
3. Chấm điểm: chọn "Bản dọc / Bản ngang" (`Select`, không dùng tab), rồi chấm, kéo, phóng to như hiện nay. Cỡ người, dán / sao chép toạ độ, xoá hết chấm.

Ngăn kéo cần rộng hơn cỡ `lg` chuẩn (45% màn) để chấm cho dễ. Đề xuất thêm cỡ `xl` cho `SidePanel` (khoảng 70% màn; điện thoại toàn màn).

## Dữ liệu

Bảng mới `ladder_backgrounds`: `id` (slug), `name_vi`, `name_en`, `image_doc`, `image_ngang`, `points_doc`, `points_ngang` (jsonb, gồm `size`, `points`, `adultH`), `sort`, `visible`, `builtin`, `updated_at`, `updated_by`.

- Đọc công khai các hình đang hiện; ghi chỉ quản trị nền tảng (RLS như `platform_settings`).
- Kho ảnh: bucket công khai `ladder-backgrounds`, chỉ quản trị ghi (mẫu `theme-assets`).
- Migration nạp sẵn 10 hình đang có (`builtin = true`, ảnh trỏ file tĩnh) và chép toạ độ từ `platform_settings`. Giữ nguyên khoá cũ để lùi được.
- Migration phải áp tay lên máy chủ; sao lưu `platform_settings` trước.

## Trang Bậc thang của người dùng

- Danh sách hình lấy từ bảng; mạng lỗi thì dùng danh sách có sẵn trong mã.
- Hình người dùng đã chọn mà bị xoá hoặc ẩn thì về "Mặc định" (mã hiện tại đã làm vậy với id lạ).
- "Mặc định" giữ cách tính riêng, không đưa vào bảng.
- Kiểm tra xuất ảnh PNG với ảnh lấy từ bucket (CORS).

## Chia đợt

| Đợt | Việc | Tệp chính |
|---|---|---|
| 1 | Bảng, bucket, nạp dữ liệu cũ, truy vấn | migration mới, `lib/queries/ladderBackgrounds.ts`, `database.types.ts` |
| 2 | Tách phần chấm điểm thành component | `components/ladder/StepPointEditor.tsx` |
| 3 | Danh sách + ngăn kéo | `BacThangDiemPage.tsx`, `PanelHost.tsx`, `usePanel.ts`, `SidePanel.tsx` |
| 4 | Trang người dùng đọc từ bảng | `BacThang.tsx`, `lib/ladder/themeLayout.ts` |
| 5 | Test, hướng dẫn trang, i18n | test RLS và component, `lib/pageGuide` |

## Cần chốt

1. **Có cho thêm hình mới (tải ảnh lên) không?** Đề xuất có: đó là phần đáng nhất của việc làm CRUD.
2. **Hình có sẵn (10 hình) xoá được không?** Đề xuất không xoá, chỉ ẩn (file nằm trong mã nguồn).
3. **Ngăn kéo rộng 70% màn** được không? Đề xuất được.
4. **Hai ảnh có bắt buộc cả dọc và ngang?** Đề xuất bắt buộc khi bật "Hiện cho mọi người"; lưu nháp thì không.
