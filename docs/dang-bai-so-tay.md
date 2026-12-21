# Đăng bài Sổ tay và Blog

> **Trạng thái:** trang soạn bài `/so-tay/soan`, nút nổi "Soạn bài" trong app và CMS Sveltia (`/admin/` của content-site) đã bị **gỡ**
> vì chưa đạt yêu cầu bảo mật/vận hành. Hàm `supabase/functions/publish-so-tay` (và test của nó) vẫn nằm trong repo để dùng lại cho
> kế hoạch **MCP**, nhưng **chưa triển khai lên prod, chưa cấu hình token GitHub**. Không có đường nào trong app gọi tới hàm này.

## Luồng
1. Chạy **một lần `deploy-vps.yml`** để đồng bộ dữ liệu ban đầu và gắn thư mục Sổ tay vào container app.
2. Sửa tệp `content-site/content/so-tay/*.md`, đẩy lên nhánh triển khai rồi chạy `deploy-content.yml`. Nếu dùng MCP admin,
   `admin_publish_article` tự commit và chạy workflow khi trạng thái là `published`. Trạng thái `needs_review` chỉ lưu bài.
3. `deploy-content.yml` dựng `content-site`, đồng bộ trang giới thiệu và dữ liệu app qua bind mount. Sitemap trang giới thiệu được
   cập nhật cùng bài. **Sitemap của app chỉ cập nhật khi chạy `deploy-vps.yml`.**

## Cấu hình máy chủ (một lần, KHÔNG đưa giá trị thật vào repo)
Biến môi trường cho máy chủ MCP admin và Edge Function `publish-so-tay` nếu triển khai hàm sau này.

| Biến | Ý nghĩa |
|---|---|
| `GITHUB_TOKEN` | Fine-grained token chỉ cho repo này: **Contents: Read and write**, **Actions: Read and write** |
| `GITHUB_REPO` | `chủ/tên-repo` |
| `GITHUB_BRANCH` | Nhánh để commit, mặc định `main` (nếu nhánh có bảo vệ, dùng nhánh khác hoặc cho phép token) |
| `GITHUB_DEPLOY_WORKFLOW` | Tên tệp workflow, mặc định `deploy-content.yml` |

Máy chủ nào đã đặt `GITHUB_DEPLOY_WORKFLOW` thì đổi thành `deploy-content.yml` và nạp lại biến môi trường cho dịch vụ.

## Giới hạn / lưu ý
- MCP ghi vào nhánh đã cấu hình bằng danh tính của token. Ghi đè bài đã có cần `overwrite: true`.
- Sửa bài có infobox, ảnh, FAQ, nguồn hoặc bài liên quan trực tiếp trong tệp Markdown để giữ các trường này.
