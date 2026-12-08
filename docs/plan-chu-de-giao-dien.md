# Kế hoạch: Chủ đề giao diện (thay "Giao diện theo dịp")

> Trạng thái: **đã chốt hướng (08/12/2026)**, chưa viết code. Gốc vấn đề: phần "giao diện theo dịp" (hiện chỉ có Tết) mọc ra từ plan Tết 2027 nên rải ở nhiều nơi, mỗi nơi một cách hiểu "áp dụng cho ai". Kế hoạch gom lại thành khái niệm **Chủ đề** như các app hiện đại.

## 0. Đã chốt với chủ dự án

1. **Trang chia sẻ luôn giống dòng họ** — không có chủ đề riêng cho trang chia sẻ; một chủ đề cho cả app của họ và trang chia sẻ, cho dễ quản lý.
2. **Người dùng theo chủ đề dòng họ**, không tự chọn chủ đề riêng. Ngoại lệ duy nhất là **Sáng / Tối / Theo hệ thống** (cá nhân, theo thiết bị).
3. **Hình nền gộp vào chủ đề** (bỏ bộ chọn hình nền riêng của từng người).
4. **Chủ đề cần có trước Tết 2027:** **Noel**, **Ông Công Ông Táo**, **Giao thừa** (cùng với **Tết** đã có).
5. **Chỉ admin hệ thống** tạo/sửa chủ đề và hình ảnh (hiện tại chưa mở cho vai trò khác), **có kèm công cụ MCP** (`admin_*_theme`) để làm bằng AI/script như các thông báo hệ thống.
6. **Ngày hiển thị do admin tự chọn, không cố định:** mỗi chủ đề có khoảng ngày bật do admin đặt (dương hoặc âm, một lần hoặc lặp hằng năm); **hết khoảng ngày tự về Mặc định**. Không có ngày mặc định gắn cứng cho Noel hay Ông Công Ông Táo.
7. **Không hard-code chủ đề và hình ảnh:** **admin hệ thống** tạo / sửa / cập nhật chủ đề và tải hình ảnh trong một màn quản trị; mã chỉ giữ bộ máy (resolver, các "ô trang trí") và vài chủ đề gốc làm dự phòng.

## 1. Hiện trạng: vì sao rối

| Nơi | Đang làm gì | Phạm vi thật sự |
|---|---|---|
| `lib/theme.ts` | Sáng / Tối / Theo hệ thống | Theo **thiết bị** (giữ nguyên) |
| `lib/season.ts` + `SeasonToggle` (Tài khoản) | Tự động / Luôn bật Tết / Tắt | Theo **thiết bị**; bị chính sách dòng họ đè → **bỏ** |
| `clans.season_theme` (`auto`/`off`/`tet`) + `SeasonThemeFields` | Admin ép bật/tắt Tết | App của họ + trang chia sẻ → **trở thành chủ đề dòng họ** |
| `BackgroundPicker` / `AppBackground` (theo người dùng) | Hình nền app, "tự bật nền theo dịp" | → **gộp vào chủ đề**, bỏ bộ chọn riêng |
| `site/TetSections` + token `html[data-season="tet"]` trong `index.css` | Trang chia sẻ đổi giao diện Tết | một dịp cứng → **thành một chủ đề trong registry** |
| Mục "Dịp lễ" (Lịch, Gửi thiệp) + share section `occasions` | Nội dung: lịch dịp, thiệp | là **nội dung**, tách khỏi chủ đề |

## 2. Mô hình

### 2.1 Chủ đề là một bản ghi dữ liệu, không phải code
**Chủ đề** = bảng màu (token sáng + tối) + **hình nền** + **trang trí** (hình đặt vào các **ô** cố định) + **lịch bật** + **ưu tiên**, lưu trong DB và do **admin hệ thống** quản lý. Mã chỉ có:
- bộ giải (`resolveTheme`) và bộ áp (đặt token lên `<html>`, vẽ các ô trang trí);
- danh sách **ô trang trí** có sẵn (bộ máy): `nền ứng dụng`, `ảnh bìa hero`, `góc trên phải`, `góc dưới trái`, `vạch phân cách`, `footer`, `banner đếm ngược` (+ lời chúc). Chủ đề chọn ảnh/nội dung nào cho ô nào; **không** có HTML/CSS tự do;
- 1–2 chủ đề **gốc** (Mặc định, Tết hiện có) gói sẵn trong bản build làm **dự phòng** khi chưa tải được dữ liệu.

### 2.2 Một nơi chọn duy nhất
- **Cài đặt dòng họ → card "Chủ đề"** (admin): chọn chế độ **Tự động theo dịp** (mặc định) / **Luôn dùng một chủ đề** (chọn trong thư viện) / **Tắt**. Áp dụng cho **cả app của họ và trang chia sẻ**.
- **Tài khoản → "Giao diện của tôi"**: chỉ còn Sáng / Tối / Theo hệ thống (+ một dòng nói chủ đề do dòng họ đặt). Người dùng không có công tắc chủ đề.
- **Trang chia sẻ**: kế thừa chủ đề dòng họ; khách có nút sáng/tối.
- Người không thuộc dòng họ nào (trang cá nhân, đăng nhập) dùng chủ đề mặc định hệ thống.

### 2.3 Chế độ "Tự động theo dịp" và xử lý chồng lấn
Mỗi chủ đề có `schedule` (một hoặc nhiều **khoảng ngày do admin đặt**: dương hoặc âm, một lần hoặc lặp hằng năm) và `priority`. Không có ngày gắn cứng trong mã; hết mọi khoảng ngày thì về **Mặc định**. Hàm duy nhất `resolveTheme(clan, date)`: lấy các chủ đề đang trong lịch, **chọn chủ đề cụ thể nhất** (priority cao hơn, rồi khoảng ngắn hơn thắng); không chủ đề nào trong lịch thì dùng **Mặc định**.

| Chủ đề | Ví dụ lịch admin có thể đặt (chỉ để minh hoạ) | Ưu tiên |
|---|---|---|
| **Giao thừa** | từ chiều 30 tháng Chạp đến hết mùng 1 (âm) | cao nhất |
| **Ông Công Ông Táo** | 22–23 tháng Chạp (âm) | cao |
| **Tết** | 20 tháng Chạp → mùng 10 tháng Giêng (âm) — đang có | thường (nền của mùa) |
| **Noel** | 20–26/12 dương | thường |
| **Mặc định** | còn lại | thấp nhất |

Hệ quả: trong mùa Tết, hai ngày 22–23 Chạp tạm đổi sang Ông Công Ông Táo, đêm 30 và ngày mùng 1 sang Giao thừa, rồi quay về Tết. `lib/season.ts` (tính ngày âm) được tái dùng để sinh khoảng ngày.

### 2.4 Nội dung ban đầu (admin tạo bằng màn quản trị, không viết code)
- **Noel:** đỏ–xanh thông, nền tuyết/thông nhẹ, banner "Còn N ngày đến Giáng sinh".
- **Ông Công Ông Táo:** cam đất–đỏ, hình bếp/cá chép, nhắc lễ cúng 23 tháng Chạp.
- **Giao thừa:** nền tối sao/pháo hoa vàng, **banner đếm ngược tới 0 giờ**.
- **Tết:** nhập lại từ chủ đề hiện có (làm chủ đề gốc).
Nguyên tắc giữ: chỉ **token màu + hình trang trí**, không đổi bố cục; tôn trọng reduced-motion; kiểm tương phản sáng/tối **ngay trong màn quản trị**.

### 2.5 Màn quản trị chủ đề (admin hệ thống)
Đặt trong khu quản trị nền tảng (cùng chỗ với giới hạn dòng họ / thông báo hệ thống). Gồm:
- **Danh sách** chủ đề: trạng thái (Nháp / Đã đăng / Lưu trữ), lịch, ưu tiên, nút nhân bản.
- **Trình chỉnh** một chủ đề: tên, mô tả; **bảng màu** chọn bằng ô màu cho từng token (sáng và tối) — hệ thống **tự báo tương phản** (chữ/nền, nút) và chặn lưu khi không đạt; **tải hình** cho từng ô trang trí và các hình nền (xem trước tại chỗ); **lịch** (khoảng ngày âm hoặc dương, nhiều khoảng, lặp hằng năm) + **ưu tiên**; bật/tắt đếm ngược và lời chúc (có bản dịch vi/en).
- **Xem trước** trực tiếp trên app và trang chia sẻ mẫu ở sáng/tối, **đặt thử ngày giả** để thấy chủ đề tự động chọn ra sao.
- **Đăng / gỡ**: chỉ chủ đề **Đã đăng** mới xuất hiện cho admin dòng họ chọn và trong chế độ Tự động; sửa chủ đề đã đăng thì có phiên bản (quay lại được).
- Mỗi hình có ô **nguồn / giấy phép** (bắt buộc) để theo dõi hình lấy từ đâu, theo nguyên tắc nguồn ngoài đã duyệt.

### 2.5b Công cụ MCP cho admin hệ thống
Cùng quyền và cùng kiểm định với màn quản trị (một lớp dịch vụ dùng chung, không hai đường): `admin_list_themes`, `admin_get_theme`, `admin_create_theme`, `admin_update_theme` (màu, lịch, ưu tiên, lời chúc), `admin_set_theme_asset` (đặt hình vào ô từ URL hoặc file đã tải; bắt buộc nguồn/giấy phép), `admin_publish_theme` / `admin_archive_theme`, `admin_preview_theme` (trả kết quả giải chủ đề cho một ngày giả). Token chỉ dành cho tài khoản admin hệ thống; mọi lệnh ghi audit log; không có công cụ cho admin dòng họ sửa nội dung chủ đề.

### 2.6 Hình ảnh trong chủ đề
- Lưu trong kho (Storage) bucket riêng `theme-assets` **công khai đọc**, chỉ admin hệ thống được ghi.
- Kiểm tra khi tải: JPG/PNG/WebP/SVG-an-toàn (SVG bị lọc script), **kích thước ≤ 500 KB** mỗi nền (WebP, nén sẵn như pipeline ảnh hiện có), cạnh tối đa theo từng ô; đặt tên theo hash để cache lâu dài.
- Hình nền tải lười, không tải khi "tiết kiệm dữ liệu"; có `srcset` sm/lg như `public/backgrounds` hiện nay.
- Admin dòng họ chọn **nền** trong số nền của chủ đề (và vẫn có "ảnh gia đình của họ" như hiện có).

## 3. Dữ liệu, quyền và migration

**Bảng mới**
- `themes`: `id`, `slug` (unique), `name` (vi/en), `status` (`draft`/`published`/`archived`), `tokens` jsonb (`light`, `dark`: map token → giá trị HSL đã **kiểm định theo danh sách token cho phép**), `slots` jsonb (ô → `asset_id` + tuỳ chọn như `opacity`), `schedule` jsonb (mảng khoảng ngày do admin đặt: `{calendar:'lunar'|'solar', from:{y?,m,d}, to:{y?,m,d}, repeat:'once'|'yearly'}`; có `y` thì chỉ chạy đúng năm đó), `priority` int, `greeting` jsonb, `countdown` jsonb, `version`, `published_at`, `updated_by`.
- `theme_assets`: `id`, `theme_id`, `kind` (`background`/`hero`/`corner`/`footer`/`divider`), `path` (Storage), `width`/`height`, `bytes`, `credit`/`license`, `alt` (vi/en).
- `theme_versions` (hoặc lưu bản chụp jsonb): để quay lại.
- Cột dòng họ: `clans.theme_mode` (`auto`/`fixed`/`off`), `clans.theme_id` (khi `fixed`), `clans.theme_background` (id nền hoặc `family`).

**Quyền (RLS)**
- Đọc: mọi người đọc được chủ đề **Đã đăng** (cả khách xem trang chia sẻ); nháp chỉ admin hệ thống.
- Ghi: chỉ admin hệ thống (`is_platform_admin()`), bao gồm Storage `theme-assets`.
- Admin dòng họ chỉ **chọn** (ghi `clans.theme_*`), không sửa nội dung chủ đề.

**An toàn nội dung**
- Token chỉ nhận giá trị màu hợp lệ cho một **danh sách token cố định** (không nhận chuỗi CSS tuỳ ý) → không chèn được CSS/JS; ô trang trí chỉ nhận ảnh từ `theme-assets`, đi qua `checkImageUrl`/kiểm MIME như ảnh hiện có.
- Mọi thay đổi chủ đề ghi audit log.

**Tải và hiệu năng (tránh nháy giao diện)**
- App: danh sách chủ đề đã đăng tải kèm bước khởi động và **lưu cache trong localStorage**; lần đầu không có mạng thì dùng chủ đề gốc dự phòng trong bản build. Token áp lên `<html>` **trước khi vẽ** như `initTheme` hiện có.
- Trang chia sẻ: `share-view` trả sẵn **chủ đề đã giải** (token + URL hình + chữ chúc) cho ngày hiện tại, nên khách không phải biết luật; cache theo `data_version`.
- Đổi chủ đề của dòng họ hoặc cập nhật chủ đề đã đăng: tăng `data_version` để người xem thấy ngay.

**Chuyển từ hiện trạng**
- `season_theme`: `auto` → `theme_mode='auto'`; `tet` → `fixed` + chủ đề Tết; `off` → `off`. Giữ cột cũ một bản phát hành rồi bỏ.
- Chủ đề **Tết** hiện nay (token trong `index.css`, `site/TetSections`, hình ở `public/tet`) được **nhập vào bảng `themes`** bằng một lần chạy seed và tải hình lên `theme-assets`; sau đó bỏ khối `html[data-season="tet"]` hard-code.
- Xoá khoá localStorage `family-tree:season` và cấu hình nền riêng khi tải lần đầu sau cập nhật.
- Migration áp tay lên self-host theo quy trình đã có; Storage bucket tạo qua migration.

## 4. Lộ trình (có mốc thời gian)

Hôm nay 08/12/2026; Noel bắt đầu 20/12; mùng 1 Tết = 06/02/2027 (23 Chạp ≈ cuối tháng 01/2027, tính chính xác bằng lịch âm trong code).

| Giai đoạn | Nội dung | Hạn |
|---|---|---|
| **0 — Dọn tên gọi** | Đổi nhãn thành "Chủ đề", đưa card ra khỏi "Cách hiển thị", ghi rõ "áp dụng cho cả họ và trang chia sẻ"; ẩn công tắc Tết trong Tài khoản. Chưa đổi dữ liệu. | ~11/12 |
| **1 — Nền dữ liệu + bộ giải** | Migration `themes`/`theme_assets`/`theme_versions`/`clans.theme_*` + bucket; RLS; `resolveTheme`, bộ áp token và các ô trang trí; nhập chủ đề Tết vào bảng; test bảng quyết định + test kiểm định token. | ~17/12 |
| **1b — Màn quản trị v1** | Danh sách + trình chỉnh (màu, tải hình, lịch, ưu tiên, đăng/gỡ), xem trước, đặt thử ngày, **kèm công cụ MCP `admin_*_theme`**. Dùng nó để **tạo Noel**. | **~19/12** |
| **2 — UI dòng họ** | Card "Chủ đề" (thư viện thẻ xem trước, chọn Tự động / Cố định / Tắt, chọn nền), gỡ `BackgroundPicker`, `share-view` trả chủ đề đã giải. | ~15/01 |
| **3 — Ông Công Ông Táo, Giao thừa** | Admin tạo bằng màn quản trị; kiểm tay các khoảng chồng lấn với Tết. | trước ~25/01 |
| **4 — Sau Tết** | Phiên bản/quay lại, bản dịch en cho chữ chúc, thêm chủ đề (Giỗ tổ, Trung thu, "Trang nghiêm"); cân nhắc mở vai trò biên tập nếu cần. | sau 06/02 |

Phương án dự phòng cho Noel nếu 1b chưa kịp: tạo chủ đề Noel bằng SQL/seed và tải hình thủ công vào `theme-assets`; màn quản trị hoàn thiện sau, không phải làm lại phần dữ liệu.

## 5. Rủi ro và việc phụ thuộc

- **Phạm vi lớn hơn bản hard-code:** có thêm màn quản trị, bảng, RLS, Storage. Đổi lại không phải sửa code mỗi dịp mới. Giữ phạm vi nhỏ bằng cách **chỉ cho chỉnh token màu + hình vào ô có sẵn**, không dựng trình thiết kế tự do.
- **Màu do admin chọn có thể kém tương phản/khó đọc** → bắt buộc kiểm tương phản tự động trước khi **Đăng**; chủ đề gốc dự phòng luôn đạt.
- **Hình ảnh** vẫn cần người chuẩn bị (nguồn ngoài đã duyệt) nhưng nay tải lên bằng giao diện, có ô nguồn/giấy phép.
- **Tải chậm/mất mạng làm chủ đề nháy** → cache localStorage + chủ đề gốc trong bản build + áp token trước khi vẽ.
- **Chồng lấn trong mùa Tết** cần kiểm bằng ngày giả cho các năm có tháng nhuận (màn quản trị có công cụ đặt thử ngày).
- Mất lựa chọn nền riêng của từng người: thông báo một lần, đã chấp nhận vì chốt "theo dòng họ".

## 6. Kiểm thử
Bảng quyết định `resolveTheme` (đơn vị); ảnh chụp app + trang chia sẻ cho từng chủ đề ở sáng/tối; kiểm không nháy sai giao diện khi tải (áp chủ đề trước khi vẽ như `initTheme`); reduced-motion; tương phản chữ trên nền từng chủ đề; kiểm với `data_version`/cache để đổi chủ đề hiện ngay.

## 7. Còn cần chốt khi bắt đầu
1. **Lối thoát trợ năng** (xem giải thích dưới): có hay không?
2. Khi hai khoảng ngày của hai chủ đề chồng nhau, quy tắc "ưu tiên cao thắng, bằng nhau thì khoảng ngắn hơn thắng" có ổn không?

**Giải thích mục 1:** vì người dùng không tự chọn chủ đề, nên một người nhạy với hình động hoặc màu rực (đau mắt, động kinh nhạy sáng, mắt kém) sẽ không có cách tắt khi dòng họ bật chủ đề. "Lối thoát trợ năng" là một công tắc nhỏ trong Tài khoản — **"Tắt chủ đề, dùng giao diện đơn giản trên thiết bị này"** — chỉ tắt trang trí và màu chủ đề cho riêng thiết bị đó, không ảnh hưởng ai khác, không phải chọn chủ đề khác. Đề xuất: **có**, vì rẻ (một khoá localStorage) và tránh bị khiếu nại về trợ năng; hệ thống vẫn tự tôn trọng "giảm chuyển động" của máy.


## 8. Trạng thái triển khai (08/12/2026)

Giai đoạn 0–3 đã làm và đã lên prod (migration `20261208100000_themes`, edge function `share-view`, app). Khác kế hoạch ban đầu:
- **Lịch hiển thị:** admin chỉ nhập ngày bắt đầu + số ngày (hoặc ngày kết thúc), dương lịch, KHÔNG lặp hằng năm — mỗi năm tạo khoảng mới hoặc sửa khoảng cũ. Bộ giải vẫn hiểu lịch âm / lặp hằng năm (dữ liệu cũ, MCP).
- **Mặc định** là một mục hệ thống (thẻ trong thư viện chọn + dòng ở danh sách quản trị), thay cho "Tắt"; chọn Mặc định lưu `theme_mode = off`.
- **Ngoài dòng họ** (trang công khai khác, đăng nhập…): Tự động theo lịch như hành vi cũ, không phải "giao diện mặc định" như kế hoạch.
- **Trang chia sẻ giải chủ đề ở máy khách** (cùng `resolveTheme`), `share-view` chỉ trả `theme_mode`/`theme_id`; trang chia sẻ KHÔNG có hình nền (`/share`, `/xem`, `/khoe`).
- **Hình nền:** hình admin tải lên hiện mặc định khi chủ đề chạy; nền có sẵn trong build (Tết) chỉ hiện khi dòng họ chọn. Độ phủ/mờ theo sáng/tối (slots.dim/blur/saturate).
- **Nút "Áp dụng ngay"** (chủ đề và Mặc định) thay cho việc chỉnh ưu tiên tay.
- Lối thoát trợ năng: ô "Tắt chủ đề trên thiết bị này" ở Tài khoản.

Việc còn lại (giai đoạn 4, sau 06/02/2027): quay lại phiên bản chủ đề trên màn quản trị, thêm chủ đề (Giỗ Tổ, Trung thu, Trang nghiêm), hình cho Noel / Ông Công Ông Táo / Giao thừa, gỡ cột `clans.season_theme` sau một bản phát hành.
