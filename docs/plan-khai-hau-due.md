# Khai hậu duệ của dòng họ lịch sử (Đại gia phả)

Trạng thái: đã chốt (không cần duyệt, mỗi dòng họ một vị tổ), đang làm. Ngày: 14/12/2026.

## Vấn đề

Dòng họ thời nay thường chỉ biết mình là hậu duệ của một vị tổ, thất truyền nhiều đời ở giữa. Hiện chỉ nối được quan hệ
cha – con trực tiếp ("Nối với người đã có"), nên không ghi được điều này.

## Cách làm

Một **lời khai hậu duệ** nối *dòng họ* với *một người* trong họ lịch sử. Không phải quan hệ cha con, không sửa cây lịch sử.

- Khai ở: bước "Thêm vào" dòng họ, nhập GEDCOM / Excel, và Cài đặt dòng họ (thẻ Đại gia phả). Không bắt buộc.
- Nội dung: vị tổ (tìm trong Đại gia phả), căn cứ (gia phả giấy, bia, sắc phong, truyền khẩu), số đời thất truyền nếu biết.
- Người khai: chủ dòng họ (hoặc quản trị hệ thống). **Hiện ngay, không cần duyệt.** Chủ dòng họ và quản trị hệ thống gỡ được bất cứ lúc nào.
- Mỗi dòng họ một vị tổ.

## Hiển thị

- Thẻ dòng họ **giữ nguyên ở khu "Thời nay"**.
- Vẽ **đường nét đứt, màu riêng** từ vị tổ xuống thẻ dòng họ, ghi nhãn "Tự khai · thất truyền N đời".
- Vị tổ chưa mở trên cây (nhánh đang thu gọn) thì đường xuất phát từ thẻ dòng họ lịch sử của vị ấy; thẻ dòng họ thời nay
  ghi "Hậu duệ cụ X".
- Hồ sơ cụ X liệt kê các dòng họ tự khai, bấm qua lại được.
- Chú giải cây ghi rõ: nét đứt này là lời khai của dòng họ, không phải quan hệ đã kiểm chứng.

## Kỹ thuật

- Bảng `community_descent_claims` (clan_id duy nhất, ancestor_id, gap, evidence, người khai), RLS theo mẫu `community_*`;
  RPC khai / gỡ.
- `community_eras` trả thêm lời khai. Lấy định nghĩa hàm thật từ DB trước khi `create or replace`.
- family-chart chỉ vẽ cạnh cha – con, nên đường này là một lớp SVG vẽ đè, tính lại theo vị trí thẻ mỗi lần cây đổi.
- Người bị ẩn / che thì không dùng làm vị tổ và không vẽ.

## Thứ tự

1. Migration + RPC + test cách ly.
2. Khai và gỡ trong Cài đặt dòng họ.
3. Vẽ đường trên cây, hồ sơ vị tổ.
4. Thêm ô khai vào bước "Thêm vào" và nhập file.
