# Kế hoạch gộp menu (27 mục còn khoảng 13)

Ngày soạn: 2/12/2026. Trạng thái: **vòng 1 đã code ở local (chưa commit, chưa deploy)**, xem "Tiến độ" cuối tài liệu.

## 1. Vì sao

Menu một dòng họ hiện có khoảng 27 mục, cộng menu tài khoản 8 mục, và đã phải có trang "Tất cả tính năng" để gom lại. Nhiều mục làm việc gần giống nhau (hai trang cùng tên "Đóng góp", ba chỗ cùng chia sẻ, bốn chỗ cùng xử lý dữ liệu). Thêm bộ tính năng Tết (xem `docs/plan-tet-2027.md`) vào menu như hiện nay sẽ làm rối thêm. Cần gộp trước, rồi đặt tính năng mới vào đúng chỗ.

Nguyên tắc:
- Không thêm tính năng mới ở bước này. Chỉ sắp xếp lại.
- Không xoá trang nào, không đổi logic bên trong từng trang.
- Địa chỉ cũ vẫn mở được (chuyển hướng), để link đã chia sẻ, hướng dẫn và video cũ không hỏng.

## 2. Kiểu tab thống nhất

Mọi mục gộp dùng đúng một kiểu tab, theo trang Chia sẻ hiện tại (ảnh tham chiếu của chủ dự án):

- Hàng tab nằm trên một đường kẻ ngang, chữ thường, tab đang chọn **đậm, có gạch chân màu chủ đạo**, tab còn lại chữ mờ. Không viền hộp, không nền.
- Tab đầu thường là "Tất cả" khi mục có danh sách nhiều loại.
- Ở bên phải hàng tab (hoặc ngay dưới, khi màn hẹp) là **hàng bộ lọc**: ô tìm theo tên, rồi các ô chọn (trạng thái, loại...). Cùng chiều cao 36px.
- Trên điện thoại: hàng tab cuộn ngang, mỗi tab cao tối thiểu 44px, bộ lọc xuống dòng dưới.
- Tab điều khiển bằng bàn phím (mũi tên trái phải), có `role="tablist"`, `role="tab"`, `aria-selected`.
- Tab lưu trong địa chỉ (`?tab=ten-tab`) để chia sẻ link, nút Back và chuyển hướng từ địa chỉ cũ đều đúng.

Hiện kiểu này viết thẳng trong `src/pages/clan/ShareHub.tsx` (khoảng dòng 244, tab với `border-b-2`, `border-primary font-semibold`). Các trang khác (`Heritage`, `Todo`, ...) đang dùng kiểu tab khác nhau. Việc làm:

1. (Đã làm, 2/12/2026) Tách thành `src/components/ui/underline-tabs.tsx`: nhận `tabs: {id, label, count?}[]`, `value`, `onChange`, `aria-label`, `rightSlot` (chỗ cho ô lọc). Điều khiển bằng URL qua hook `useTabParam('tab', default)`.
2. Dùng lại cho `ShareHub` trước (đổi cho khớp, hình không đổi) để kiểm tra giao diện không lệch.
3. Các mục gộp mới đều dùng thành phần này. Tab kiểu khác ở trang cũ (thanh nút trong `Heritage`) thì để nguyên cho đến khi có lý do sửa.

## 3. Bảng gộp

| Mục mới | Gộp từ (địa chỉ cũ) | Tab (thứ tự) |
|---|---|---|
| **Lịch** | Sự kiện (`events`), Lịch âm dương & xem ngày (`xem-ngay`) | Sự kiện, Lịch âm dương. Về sau thêm "Dịp lễ" (Tết) |
| **Người & quan hệ** | Danh bạ (`people`), Tra cứu quan hệ (`relations`), xưng hô (`kinship`), Dòng của tôi (`my-lineage`) | Danh bạ, Quan hệ, Xưng hô, Dòng của tôi |
| **Cây & bản đồ** | Cây gia phả (`tree`), Bản đồ (`map`), Dòng thời gian (`timeline`) | Cây, Bản đồ, Dòng thời gian |
| **Đóng góp** | Đóng góp nội dung (`dong-gop`), Đóng góp từ cộng đồng (`contributions`) | Câu chuyện và ảnh, Đề xuất sửa (cần duyệt) |
| **Ảnh & ký ức** | Phòng ký ức (`memory-room`), Ảnh ghép (`mosaics`) | Phòng ký ức, Ảnh ghép |
| **Di sản & mộ phần** | Di sản dòng họ (`heritage`), Mộ phần & tro cốt (`graves`) | Di sản, Mộ phần |
| **Quỹ & công đức** | Quỹ họ (`fund`), Bảng vàng công đức (`honor`) | Quỹ họ, Bảng vàng |
| **Chia sẻ & xuất** | Chia sẻ (`chia-se`), Xuất QR cá nhân (`qr-export`), thiệp khoe, phần xuất dữ liệu trong Cài đặt (`settings#xuat-du-lieu`) | Tất cả, Link cây, QR người, QR mộ, QR di sản, Mời góp, Thiệp khoe, Xuất dữ liệu |
| **Dữ liệu** | Nhập từ Excel (`import`), Gộp người trùng (`merge`), Nhật ký (`audit`), Việc cần làm (`todo`) | Cần bổ sung, Nhập Excel, Gộp trùng, Nhật ký |
| **Cài đặt dòng họ** | Cài đặt dòng họ (`settings`), Thông tin & Sổ gia phả (`so-gia-pha`), Chi (nhánh) (`branches`) | Chung, Sổ gia phả, Chi (nhánh), Hiển thị |

Giữ nguyên, không gộp: Tổng quan, Bảng tin (`board`), Thành viên (`members`, kèm Liên kết dòng họ `inlaws`), Kết nối AI (`ket-noi-ai`).

Kết quả: menu dòng họ còn khoảng 13 mục.

Việc cần làm (`todo`) đổi tên thành **"Cần bổ sung"** để khỏi nhầm với việc trong Lịch dịp lễ.

### Menu tài khoản (8 mục thành 2 nhóm)
- **Học & trợ giúp**: Sổ tay Văn hoá, Podcast, Trợ giúp, video hướng dẫn.
- **Giới thiệu**: Có gì mới, Góp ý, Chính sách riêng tư, Điều khoản.
- Thông báo (`/announcements`) vẫn ở quả chuông trên thanh đầu.

### Những chỗ cần mở lại để kiểm trước khi làm
- `Kinship` và `MyLineage` không có tiêu đề riêng trong mã. Có thể là trang con hoặc nhúng ở nơi khác, cần xem chúng được gọi từ đâu.
- `Memories` (trang 1133 dòng) và `Contributions` có "Lọc đóng góp" riêng. Gộp thì dùng chung một hàng bộ lọc, hoặc mỗi tab giữ bộ lọc riêng.
- `Settings`, `BookInfo`, `Branches` sửa các phần khác nhau của cùng bản ghi dòng họ. Cần xác nhận chúng không ghi đè nhau khi nằm cùng một trang.
- Quyền xem: mỗi tab giữ quyền của trang cũ (ví dụ Gộp trùng, Nhật ký chỉ admin). Tab không đủ quyền thì ẩn, không báo lỗi.
- Cờ tính năng (`disabled_features`): nếu dòng họ tắt một tính năng thì tab đó ẩn. Nếu tắt hết tab, ẩn cả mục.

## 4. Cách làm kỹ thuật

1. **Mô hình menu** (`src/lib/navModel.tsx`): thay các mục cũ bằng mục mới; mỗi mục có danh sách tab và cờ tính năng. Trang "Tất cả tính năng" và ngăn "Tính năng" lấy từ cùng mô hình nên tự đổi theo.
2. **Trang vỏ** (`src/pages/clan/hub/*.tsx`): mỗi mục một trang mỏng gồm tiêu đề, `UnderlineTabs`, và nhúng trang cũ làm nội dung tab. Trang cũ giữ nguyên, chỉ bỏ tiêu đề lặp nếu cần.
3. **Chuyển hướng** (`src/App.tsx`): các địa chỉ cũ chuyển sang `/<mục-mới>?tab=<tab>`. Thêm `Navigate` kèm giữ lại `search` và `hash`.
4. **Địa chỉ trang cá nhân** như `people/:personId`, `graves/:graveId`, `heritage/:itemId`, `board/:postId` giữ nguyên, chỉ đổi đường dẫn nút quay lại (breadcrumb) về mục mới.
5. **Thanh dưới trên điện thoại** (`BottomTabBar`): chỉ đổi đường dẫn nếu có tab trỏ vào mục bị gộp.
6. **Chuỗi dịch**: thêm tên mục và tab mới vào Lingui, chạy lại bước trích xuất, kiểm tra không còn chuỗi tiếng Việt thiếu bản dịch EN.
7. **Tài liệu và video**: rà `docs/`, `/docs` trong app, `Changelog`, trang hướng dẫn video, các `PageHelpVideo`/`HelpButton` có trỏ tên mục cũ. Sửa tên và link.

## 4b. Cập nhật tìm kiếm toàn cục (`GlobalSearch`)

`src/components/GlobalSearch.tsx` dựng danh sách "menu" từ `buildSections` trong `navModel` (tên mục + mô tả làm từ khoá). Sau khi gộp phải cập nhật, nếu không người dùng gõ tên cũ sẽ không ra gì:

1. **Mỗi tab là một kết quả tìm riêng.** Ví dụ gõ "nhật ký" ra "Dữ liệu › Nhật ký" (`/dulieu?tab=nhat-ky`), gõ "QR mộ" ra "Chia sẻ & xuất › QR mộ". `navModel` cho mỗi mục khai danh sách tab; `GlobalSearch` trải phẳng thành các dòng kết quả (tiêu đề `Mục › Tab`, dẫn thẳng tới tab).
2. **Tên cũ là từ khoá phụ (alias).** Mỗi mục và tab giữ danh sách tên cũ: "Sự kiện", "Lịch âm dương", "Xem ngày", "Tra cứu quan hệ", "Xưng hô", "Việc cần làm", "Gộp người trùng", "Nhập từ Excel", "Xuất QR cá nhân", "Phòng ký ức", "Ảnh ghép", "Quỹ họ", "Bảng vàng"... Gõ tên cũ vẫn ra đúng chỗ mới, kèm nhãn nhỏ "trước đây: Nhật ký".
3. **Tìm không dấu** vẫn hoạt động như hiện nay (đã có từ khoá không dấu); thêm bản không dấu cho các alias mới.
4. **Quyền và cờ tính năng:** kết quả tab chỉ hiện khi người dùng thấy được tab đó (cùng điều kiện với menu).
5. **Các kết quả khác** (người, mộ phần, di sản, hướng dẫn) giữ nguyên. Thêm kết quả cho tab "Dịp lễ" và các thiết lập Tết khi làm phần Tết (ví dụ "nền Tết", "khung con giáp").
6. **Test:** mỗi tên cũ trong bảng mục 3 phải tìm ra đúng mục mới; không có kết quả trỏ tới địa chỉ chuyển hướng cũ.

## 5. Kiểm thử

- Test nav: mô hình menu mới không còn mục mồ côi, mỗi tab có đường dẫn hợp lệ.
- Test chuyển hướng: mọi địa chỉ cũ ở mục 3 chuyển đúng tab, giữ `search`, `hash`.
- Test quyền: thành viên thường không thấy tab Gộp trùng, Nhật ký, Nhập Excel.
- Test tính năng bị tắt: ẩn tab và ẩn mục.
- Test UI nhanh bằng ảnh chụp ở 390px và 1280px cho từng mục có tab, so sánh với kiểu tab của trang Chia sẻ.
- Chạy `npm run typecheck` (không dùng `tsc --noEmit -p .`), test, lint. Kiểm tra thủ công trên điện thoại thật, chủ yếu thanh tab cuộn ngang và các ô lọc.

## 6. Thứ tự làm và thời gian

| Bước | Việc | Ước lượng |
|---|---|---|
| 1 | `UnderlineTabs` + `useTabParam`, áp dụng cho `ShareHub` | nửa ngày |
| 2 | Mục "Chia sẻ & xuất" và "Dữ liệu" (nhiều trang rời, ít phụ thuộc) | 1 ngày |
| 3 | "Lịch", "Cài đặt dòng họ", "Đóng góp" | 1 đến 2 ngày |
| 4 | "Người & quan hệ", "Cây & bản đồ", "Ảnh & ký ức", "Di sản & mộ phần", "Quỹ & công đức" | 1 ngày |
| 5 | Menu tài khoản 2 nhóm, "Tất cả tính năng", chuyển hướng, **tìm kiếm toàn cục (mục 4b)**, dịch, tài liệu | 1 ngày |
| 6 | Kiểm thử, kiểm tra tay trên điện thoại, chốt | 1 ngày |

Tổng khoảng 5 đến 6 ngày. Làm theo từng bước, mỗi bước dừng ở local cho chủ dự án thử trước khi bước tiếp theo.

## 7. Phần Tết sẽ đặt ở đâu sau khi gộp

| Tính năng Tết | Chỗ đặt |
|---|---|
| Lịch dịp lễ (Tết, giỗ, Thanh minh...) | Tab "Dịp lễ" trong **Lịch** |
| Thiệp Tết, lời chúc dựng sẵn | Tab "Thiệp khoe" trong **Chia sẻ & xuất** |
| Giao diện mùa Tết (công tắc) | **Cài đặt dòng họ** → Hiển thị |
| Ảnh nền Tết | Bộ ảnh nền có sẵn (`BackgroundPicker`) |
| Khung avatar con giáp | Danh sách viền có sẵn (`AvatarFramePicker`) |
| Câu hỏi họ hàng | Trang công khai, không vào menu; liên kết từ Sổ tay Văn hoá |
| Thông báo dịp lễ | Nhóm công tắc trong cài đặt thông báo có sẵn |

## 8. Rủi ro và cách giảm

- **Link cũ hỏng**: chuyển hướng toàn bộ địa chỉ cũ, có test.
- **Người dùng quen vị trí cũ**: thêm một thông báo một lần "Menu đã gọn hơn" và để trang Tìm kiếm toàn cục tìm được cả tên mục cũ (ví dụ gõ "Nhật ký" ra mục "Dữ liệu"). Ghi vào "Có gì mới".
- **Trang vỏ làm chậm**: mỗi tab tải lười (`lazy`) như hiện nay, chỉ tải tab đang mở.
- **Hai trang cùng sửa một dữ liệu**: xem mục "Những chỗ cần mở lại để kiểm" ở trên.
- **Làm dở giữa mùa Tết**: gộp xong và ổn định trước khi đặt Tết vào; không để hai việc đang dở cùng lúc.

## 9. Việc chủ dự án cần chốt

1. Danh sách 10 mục gộp ở bảng mục 3 có ổn không, mục nào muốn tách hoặc giữ nguyên.
2. "Việc cần làm" đổi tên thành "Cần bổ sung" được không.
3. Tab cuối của "Chia sẻ & xuất" (Xuất dữ liệu) có nên tách riêng không.
4. Thứ tự làm ở mục 6, bắt đầu từ "Chia sẻ & xuất" và "Dữ liệu" có ổn không.

## 10. Tiến độ (2/12/2026)

**Vòng 1 đã làm (local):** 7 mục gộp, khai báo ở `src/lib/clanHubs.ts`, trang vỏ `src/pages/clan/ClanHub.tsx`.

| Mục | Địa chỉ | Tab (`?muc=`) |
|---|---|---|
| Lịch | `events` | `su-kien`, `am-duong` |
| Đóng góp | `dong-gop` | `cau-chuyen`, `de-xuat` |
| Ảnh & ký ức | `memory-room` | `phong-ky-uc`, `anh-ghep` |
| Di sản & mộ phần | `heritage` | `di-san`, `mo-phan` |
| Quỹ & công đức | `fund` | `quy-ho`, `bang-vang` |
| Dữ liệu | `du-lieu` (mới) | `can-bo-sung`, `nhap-excel`, `gop-trung`, `nhat-ky` |
| Cài đặt dòng họ | `settings` | `chung`, `so-gia-pha` |

Quyết định khác với bản plan ban đầu:
- Tham số tab là **`muc`**, không phải `tab` (trang Di sản đã dùng `tab`).
- Địa chỉ của mục giữ đúng địa chỉ cũ của tab đầu (trừ Dữ liệu): link và ô "Thao tác nhanh" đã ghim không hỏng. Ô "Thao tác nhanh" vẫn trải ra từng tab, khoá bền là địa chỉ con cũ (`graves`, `todo`…).
- Địa chỉ con cũ (`xem-ngay`, `contributions`, `mosaics`, `graves`, `honor`, `todo`, `import`, `merge`, `audit`, `so-gia-pha`) chuyển hướng sang `<mục>?muc=<tab>`, giữ tham số và `#hash` (`LegacyHubRedirect`). Trang chi tiết (`graves/:id`, `heritage/:id`, `memory-room/:id`…) giữ nguyên.
- Trang nhúng tự bỏ tiêu đề và breadcrumb (`hubEmbed`), vẫn giữ mô tả và hàng nút hành động.
- Tìm kiếm toàn cục: mỗi tab là một kết quả ("Dữ liệu › Nhật ký"), tên cũ (alias) tìm ra đúng tab; từ khoá riêng xếp trên mô tả chung.
- Menu "Việc cần làm" đổi tên thành tab "Cần bổ sung" (badge nằm ở mục Dữ liệu).

**Chưa làm (vòng 2):**
- "Chia sẻ & xuất" (Trung tâm chia sẻ đã có hàng tab riêng; cần làm phẳng các tab của nó vào cùng một hàng, tránh hai hàng tab lồng nhau) và gộp Xuất QR cá nhân, Xuất / nhập dữ liệu.
- "Chi (nhánh)": đang hiện cho cả người không phải admin nên chưa gộp vào Cài đặt.
- Hai mục lõi "Người & quan hệ" và "Cây & bản đồ" (lưu lượng cao, Cây là canvas toàn màn hình; làm sau khi vòng 1 chạy ổn).
- Menu tài khoản 2 nhóm; cập nhật tài liệu hướng dẫn và video trỏ tên mục cũ; thông báo "Menu đã gọn hơn" một lần; mục "Có gì mới".
- 98 chuỗi tiếng Anh chưa dịch (catalog EN).

**Vòng 2 (2/12/2026, làm một phần):** thêm mục gộp **Chia sẻ & xuất** (`chia-se`; tab `lien-ket` = Trung tâm chia sẻ, `qr-ca-nhan` = QR cá nhân; `qr-export` chuyển hướng). Menu bỏ "Xuất QR cá nhân", "Chia sẻ", "Xuất / nhập dữ liệu" (GEDCOM/CSV nằm ở Cài đặt dòng họ › Chung). Trong mục gộp, bộ lọc loại liên kết của Trung tâm chia sẻ thành ô chọn để không có hai hàng tab lồng nhau.
Còn lại: "Chi (nhánh)", Người & quan hệ, Cây & bản đồ, menu tài khoản 2 nhóm, tài liệu/video, thông báo "Menu đã gọn hơn", dịch EN.

**Vòng 2b (2/12/2026):** thêm mục gộp **Bản đồ & dòng thời gian** (`map`; tab `ban-do`, `dong-thoi-gian`; `timeline` chuyển hướng, `timeline/clan` giữ). Bài hướng dẫn trong `/docs` đã đổi sang tên mới (Dữ liệu → …, Chia sẻ & xuất → QR cá nhân). Dấu "Mới" cho `du-lieu`.
Quyết định: menu tài khoản đã đúng thứ tự hai nhóm (Học & trợ giúp rồi Giới thiệu) trong một nhóm "Chung", không tách thành hai nhóm riêng vì nhiều chỗ phụ thuộc id `global`; thông báo "Menu đã gọn hơn" làm bằng tin công khai ở `/changelog` (nội dung do admin đăng lúc deploy, không nằm trong mã).
Còn lại: Chi (nhánh), Người & quan hệ, Cây (canvas), video hướng dẫn, dịch EN.
