# Kế hoạch code giao diện mới

Lập ngày 26/12/2026. Trạng thái: **bản nháp, chờ duyệt**. Chưa sửa mã. Kết quả Codex review thiết kế sẽ bổ sung vào mục 7.

Bản vẽ: kho thiết kế riêng, 18 nhóm màn (mỗi nhóm một thư mục và một canvas).

## 1. Nguyên tắc

- Chỉ đổi kiểu dáng và cách sắp xếp. Truy vấn, quyền, địa chỉ (`?q=`, `?trang=`, `panel`), tên trường giữ nguyên. Chỗ nào bản vẽ đổi hành vi thì nằm trong mục 5 và phải được duyệt trước.
- Sửa ở thành phần gốc trước, rồi mới tới từng màn. Màn không tự khai lại kiểu.
- Điện thoại 360px và người lớn tuổi làm trước, máy tính là bản mở rộng.
- Sáng, tối và chủ đề theo mùa đều phải chạy.
- Chữ mới phải qua Lingui, có bản tiếng Anh.

## 2. Hiện trạng liên quan

| Việc | Số đo trong mã |
|---|---|
| `<Button>` | khoảng 556 chỗ dùng |
| `<Input>` | khoảng 224 chỗ |
| `SidePanel` | 72 file |
| `<button>` tự viết | khoảng 406 |
| `<select>` thô | 94 |
| Cỡ chữ cứng `text-[..px]` | 67 |
| Test có tìm theo vai trò / chữ | khoảng 49 file |

- Bảng màu trong bản vẽ trùng `src/index.css`. Phần đổi chính là **bo góc, cỡ chữ, dáng nút, dáng danh sách, thanh trên và thanh dưới**.
- Đã có sẵn phần lớn thành phần gốc (`Button`, `Input`, `SidePanel`, `ConfirmDialog`, `SectionCard`, `UnderlineTabs`, `RouteTabs`, `Pagination`, `EmptyState`, `ErrorState`, `LoadingState`, `DatePicker`, `FileDropzone`).
- `docs/plan-bo-thanh-phan-chung.md` đề xuất `DividedList`, `ListRow`, `SearchFilterBar`, `ListState`, `PageFrame`: phần lớn chưa có trong mã.
- `docs/design-language.md` đang ghi một số điều trái bản vẽ (bo góc 6px là rõ nhất). Phải sửa tài liệu này ngay ở đợt 0, nếu không mã mới và mã cũ sẽ theo hai luật.

## 3. Bản vẽ tương ứng với mã

| Thành phần bản vẽ | Mã hiện có | Việc |
|---|---|---|
| `OGiaoDien` | `index.css`, `tailwind.config.ts`, `lib/themes/tokens.ts` | bo góc, cỡ chữ, biến mới |
| `ONut`, `OChanNganKeo` | `ui/button`, `ui/form-actions`, `ui/view-edit-actions` | nút viên thuốc, chân ngăn kéo |
| `ONganKeo` | `SidePanel`, `panel/PanelHost` | góc bo, tay kéo, cao vừa nội dung, bỏ nút X trên điện thoại |
| `OHopXacNhan` | `ConfirmDialog` | tiêu đề "Bạn có chắc muốn …" |
| `ODongChon`, `ODongTich` | `ui/select`, `ui/rich-select`, ô tích | dòng chọn kiểu iOS |
| `OTabTrang`, `OChonDoan` | `ui/underline-tabs`, `RouteTabs`, `ui/segmented-control` | thanh trượt, 4 tab trở lên chỉ tab đang chọn hiện chữ |
| `OTimKiem` | `SearchInput`, `CollapsibleFilters`, `FilterDrawer` | gộp thành `SearchFilterBar` |
| danh sách có đường kẻ từ cột nội dung | chưa có | tạo `DividedList`, `ListRow` |
| `OTheDau` | `SectionCard`, `CollapsibleCard` | thẻ thu gọn |
| `OKhungCho`, `OTrongDuLieu` | `LoadingState`, `EmptyState`, `ErrorState` | gộp qua `ListState` |
| `OThanhApp`, `OTenApp` | `AppHeader`, `HeaderActions`, `ClanSwitcher`, `AppLogo` | thanh trên chung |
| `OThanhDuoi` | `BottomTabBar` | thanh dưới bo tròn |
| `OMenuTrai`, `OMenuThem` | `AppDrawer`, `HeaderActions` | menu trái, menu thêm |
| `ONutNoi` | `Fab`, `FabGroup` | nút nổi |
| `OPhanTrang` | `Pagination` | phân trang |
| `ONhapNgay`, `ONgay` | `CalendarDateInput`, `ui/date-picker` | ô ngày âm / dương |
| `OAnhDaiDien`, `OChonAnh`, `OThaFile` | `PersonAvatar`, `AvatarControl`, `PhotoUploadField`, `FileDropzone` | chỉ đổi kiểu |

## 4. Các đợt

Mỗi đợt kết thúc bằng: kiểm kiểu, test liên quan, xem ở 360px và 1280px (sáng, tối), Codex review mã, bạn tự thử ở local.

| Đợt | Nội dung | Nhóm bản vẽ | Ghi chú |
|---|---|---|---|
| 0 | Biến giao diện, luật trong `design-language.md`, ảnh chụp màn hiện tại để so | chung | đổi ít, ảnh hưởng toàn app |
| 1 | Thành phần gốc: nút, ô nhập, ô chọn, ngăn kéo, hộp xác nhận, thẻ, tab | chung | 556 nút và 72 ngăn kéo đổi theo |
| 2 | Khung: thanh trên, thanh dưới, menu trái, chọn dòng họ, nút nổi | 2 | |
| 3 | Danh sách dùng chung: `DividedList`, `ListRow`, `SearchFilterBar`, `ListState`, phân trang | chung | chuyển dần từng màn ở các đợt sau |
| 4 | Đăng nhập, đăng ký, trang lỗi, danh sách dòng họ, Tổng quan | 1, 2, 3, 4 | cửa vào của người mới |
| 5 | Cây gia phả, Danh bạ | 5, 6 | rủi ro cao nhất: vẽ cây, hình nền, 3D |
| 6 | Lịch và sự kiện | 7 | |
| 7 | Trang công khai | 15 | người ngoài thấy, cần kiểm cả khi chưa đăng nhập |
| 8 | Bảng tin, thông gia, ảnh và ký ức, di sản, quỹ, bản đồ | 9, 10, 11, 12, 17 | |
| 9 | Thiệp, đố vui, đại gia phả | 8, 16 | giữ nguyên hình vẽ thiệp và game |
| 10 | Quản lý dòng họ, tài khoản, trang chung | 13, 14 | |
| 11 | Quản trị nền tảng | 18 | chỉ quản trị viên dùng, làm sau cùng |

Trong một đợt, mỗi màn là một commit riêng để lùi được từng màn.

### Nhánh và cách lùi

Đã chốt: làm trên nhánh riêng `feat/giao-dien-moi` (tách từ `main` ngày 26/12/2026) để lùi được dễ khi có lỗi.

- Cập nhật từ `main` bằng `git merge main`, không rebase.
- Mỗi màn hoặc mỗi thành phần gốc một commit.
- Nhánh này **không có migration và không sửa edge function**. Nhờ vậy lùi giao diện không đụng tới dữ liệu. Việc nào cần sửa phía máy chủ thì làm ở nhánh khác.
- Trước khi gộp vào `main`: gắn thẻ `truoc-giao-dien-moi` ở `main`, rồi gộp bằng `git merge --no-ff` để cả đợt là một commit gộp.
- Lùi cả đợt: `git revert -m 1 <commit gộp>` rồi đưa lên lại. Lùi một màn: `git revert <commit của màn đó>`.
- Sau khi lùi, máy người dùng nhận bản cũ qua thanh báo cập nhật như mọi lần đưa lên.

## 5. Chỗ bản vẽ đổi hành vi (không chỉ đổi kiểu)

Danh sách dựng từ các yêu cầu khi duyệt, **cần đối chiếu lại với bản vẽ và kết quả review** trước khi code:

- Dòng có từ 2 thao tác: gom vào menu "⋯".
- Cài đặt dòng họ: chỉ một nút "Lưu" cho mọi thay đổi.
- Trực hệ thành tab riêng cạnh Cây 2D.
- Màn chọn nhiều: hiện sẵn ô chọn, bỏ nút "Chọn".
- Đố vui: thêm hiệu ứng đúng, sai, chuyển câu.
- Ô ngày: thêm kiểu chỉ ngày dương.
- Trang công khai: hiệu ứng khi cuộn.

## 6. Cần bạn quyết trước đợt 0

| # | Câu hỏi | Đề xuất |
|---|---|---|
| 1 | Đưa lên dần hay một lần? | Làm trên nhánh `feat/giao-dien-moi`, gộp `main` thường xuyên, chỉ đưa lên khi xong đợt 0–4. Người dùng không thấy app nửa cũ nửa mới ở các màn hay vào. Không làm cờ bật/tắt hai giao diện vì phải bảo trì gấp đôi. |
| 2 | Cỡ chữ 17px trên điện thoại đặt bằng cách nào? | Nâng thang cỡ chữ trong `tailwind.config.ts`, đổi 67 cỡ cứng sang `rem`. Không đổi cỡ gốc `html` vì sẽ kéo theo cả khoảng cách. |
| 3 | Có thêm tuỳ chọn "Cỡ chữ" trong đợt này không? | Để sau, nằm ngoài bản vẽ đã duyệt. |
| 4 | Ai viết mã? | Codex viết trên bản chép `src/`, tôi rà diff, chạy test và xem trên trình duyệt. |

## 7. Kết quả Codex review thiết kế

Xong ngày 26/12/2026. Năm lượt đọc mã nguồn bản vẽ (không xem ảnh dựng), báo 101 phát hiện, trong đó 24 mức chặn. Các mục mức "nên sửa" và "nhỏ" **chưa được kiểm lại**.

### 7.1. Chỗ thiếu trên bản vẽ, đã vẽ bổ sung ngày 26/12/2026

Đã cập nhật đủ 18 canvas và đưa vào kho thiết kế (commit c8ca479, đã push). Sửa chân ngăn kéo (nút không hẹp hơn chữ) áp cho mọi nhóm.

| Nhóm | Đã bổ sung |
|---|---|
| 01 | Ô xác minh Turnstile (đăng nhập email, đăng ký, quên mật khẩu, cả lúc bị chặn); nút Google và lối xem gia phả mẫu ở màn đăng nhập email |
| 03, 09, 17 | Trình soạn dùng chung `OSoanThao` đủ công cụ; trường "Nội dung" của di sản |
| 05 | Sửa người có "Vai trò", "Thuỷ tổ", "Con thứ mấy", "Loại khỏi “Việc cần làm”", nơi ở theo tỉnh, xã, địa chỉ; trạng thái "Chờ admin xác nhận" ở Trực hệ; ô Tiểu sử dùng trình soạn |
| 07 | Sự kiện Tảo mộ theo dương lịch có "Nơi an nghỉ" |
| 09 | Bản chỉ xem không còn nút "Xoá lần cải táng" |
| 14 | "Phân loại lịch sử", bộ lọc QR "Chỉ người đã mất", "Xoá hẳn", "Gỡ thiệp" |
| 16 | Tạo mã nhận hồ sơ. Nhãn nút rút gọn thành "Tạo mã nhận hồ sơ" (app đang ghi "Tạo mã để người này nhận hồ sơ") vì dài quá nút |
| 18 | Bước chọn Trang Facebook và "Kiểm tra token" |

Bốn mục trước đây ghi thiếu nhưng thật ra đã có: "Đọc tất cả" ở đầu bảng chuông, nút làm mới của ô tìm kiếm, "Bạn là ai" (vẽ ở nhóm 16), "Ghim" (là trạng thái còn lại của nút "Bỏ ghim").

Kèm theo: chân ngăn kéo ba nút và nút chữ dài không còn tràn viền; luật chung đổi từ "các nút bằng nhau" thành "không hẹp hơn chữ, thiếu chỗ thì xuống dòng".

### 7.2. Codex báo chặn nhưng là thay đổi đã được yêu cầu, đề xuất giữ

- Danh bạ bỏ "Đặt nơi ở" cho nhiều người (nơi ở vẫn sửa được từng người).
- Trực hệ thành tab riêng, bên nội/ngoại nằm trong ngăn tuỳ chọn.
- Cài đặt dòng họ dùng một nút "Lưu" chung.
- Lịch trang công khai gộp lịch và danh sách.

### 7.3. Xử lý khi code, không cần vẽ lại

- Link riêng có token: tiếp tục ẩn nút Facebook.
- Mọi điều kiện theo quyền, trạng thái đang tải và lỗi: giữ như mã hiện tại.

### 7.4. Chưa kiểm

Danh mục ghim ở "Tuỳ chỉnh trang chủ" có lọc theo quyền hay không (nhóm 04).

## Rủi ro

- Đổi `Button` và `SidePanel` làm vỡ bố cục ở nhiều chỗ cùng lúc (nút viên thuốc rộng hơn, ngăn kéo cao khác). Đợt 1 phải soát các màn chật trước khi đi tiếp.
- Test tìm theo chữ hoặc vai trò sẽ đỏ khi đổi nhãn hay gom thao tác vào "⋯".
- Chủ đề theo mùa ghi đè biến màu: biến mới phải có giá trị trong từng chủ đề.
- Trang Cây chặn phóng to toàn app; chữ nhỏ trên cây không đi theo thang cỡ chữ.
