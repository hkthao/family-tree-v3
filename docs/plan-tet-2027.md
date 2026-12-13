# Kế hoạch Tết Đinh Mùi 2027

> Trạng thái: **bản nháp để duyệt** (1/12/2026; 2/12/2026 đã bỏ P1-D thăm họ hàng, P1-E câu hỏi họ hàng, P2-F khung avatar con giáp và P2-G "Một năm của dòng họ"). Đang làm. Mùng 1 Tết = **6/2/2027** (thứ Bảy) → còn ~9 tuần.
> Đã chốt với chủ dự án: (1) tính năng cho **mọi thành viên có tài khoản**; (2) **quản trị dòng họ tạo "Lịch Tết" riêng và chia sẻ trên trang chia sẻ**;
> (3) **trang chia sẻ cũng đổi giao diện theo mùa Tết**; (4) nội dung **soạn sẵn theo 3 miền**, người dùng tự chọn; (5) **không tự vẽ hình** — lấy từ nguồn ngoài.

## 0. Tiến độ (2/12/2026)

Lịch dịp lễ đã gỡ ngày 14/12/2026, dữ liệu giữ trong DB.

Đã làm xong ở local: giao diện mùa Tết (+ công tắc admin `clans.season_theme`), hero và footer trang chia sẻ, mục **Dịp lễ** riêng trong menu (Tổng quan / Lịch / Gửi thiệp / Đã gửi), 16 mẫu thiệp Tết + trang nhận thiệp (link riêng `/khoe/<mã>`), **Lịch dịp lễ** (bảng `occasion_plans`/`occasion_items` + RLS, mẫu Tết 3 miền + giỗ / Thanh minh / Vu Lan / Trung thu / Noel, trang trong app, trang chia sẻ chỉ xem `lich-dip-le`, khoá `share_sections` mới `occasions`), hình nền Tết + tự bật theo dịp (P1-A2), nhắc việc web push 20:00 (`notify-occasions`, cột `profiles.notify_occasions`).
Chưa làm / để sau: email (5b), thông báo đếm ngược T-7/T-3/T-1, nhắc "trước giờ việc 1 giờ", ảnh OG theo Tết, giao diện theo dịp khác ngoài Tết, giao diện admin chỉnh khoảng ngày từng dịp, MCP tool cho Lịch dịp lễ. Nội dung mẫu (3 miền, lời chúc) là bản nháp chờ chủ dự án duyệt.

## 1. Cái đã có để dựa vào

| Có sẵn | Dùng cho |
|---|---|
| Kho thiệp (`lib/cards/registry.tsx`, thể loại `tet`), `/khoe/:token`, thẻ xem trước (OG) | Thiệp chúc Tết |
| `get_kinship` / `lib/kinship.ts` (xưng hô theo vai vế), danh bạ nội/ngoại | Lời chúc đúng vai |
| Lịch âm (`lib/lunarDate`), Sự kiện, lịch ngày tốt (có lễ tết), Thông báo (push + email, `notify-events`) | Lịch Tết, nhắc việc |
| Trang chia sẻ dạng website (`site/*`, `share_sections`, menu theo khoá bật) | Trang Lịch Tết công khai, giao diện mùa |
| Sổ tay Văn hoá (quy trình viết bài có nguồn, `so-tay-viet-bai`) | Nội dung phong tục 3 miền |
| **Không còn trợ lý AI trong app** | Mọi "trợ lý" làm bằng **mẫu có sẵn + nhắc việc**, không chatbot |

## 2. Tính năng và thiết kế

### P1-A. Giao diện mùa Tết (app + trang chia sẻ)
- Cơ chế `season`: `auto` (mặc định) bật từ **20 tháng Chạp đến mùng 10 tháng Giêng** (tính bằng lịch âm sẵn có), `off`, `tet` (ép bật để xem thử).
- Thiết đặt cấp **dòng họ** (admin): `clans.season_theme` (`auto|off|tet`) — áp cho **trang chia sẻ**; riêng từng **người dùng** có thể tắt trong tuỳ chọn hiển thị (localStorage) cho app.
- Nội dung: dải banner đếm ngược "Còn N ngày đến Tết", viền/nền đỏ-vàng nhẹ, đèn lồng + hoa đào ở góc, ảnh bìa mùa (từ `public/tet/photos`). Chỉ **token màu + vài hình trang trí**, không đổi bố cục; tôn trọng chế độ sáng/tối.
- Thẻ xem trước (OG) của trang chia sẻ đổi sang ảnh Tết trong mùa.
- Công sức: **S–M**. Rủi ro thấp (chỉ CSS + hình).

### P1-A2. Hình nền ứng dụng (đổi được trong app)
- Mỗi **người dùng** tự chọn hình nền riêng cho app (lưu theo tài khoản, không ảnh hưởng người khác): Mặc định (không hình), Hoa đào, Hoa mai, Câu đối, Mâm ngũ quả, Bánh chưng, Mâm cơm sum họp, hoặc **ảnh gia đình của họ** chọn từ thư viện ảnh.
- Chỉ hiện **phía sau** các thẻ nội dung; có thanh chỉnh **độ tối phủ** (mặc định 86%) và **độ mờ** (mặc định nhiều, ~10px) để chữ luôn đọc được, kiểm tra tương phản ở cả chế độ sáng/tối.
- Công tắc **"Tự bật hình nền theo dịp"**: trong **khoảng ngày admin đặt cho từng dịp** (từ ngày … đến ngày …, âm hoặc dương, nhiều khoảng) dùng hình nền của dịp đó; hết khoảng ngày tự về hình đã chọn trước đó.
- Lưu cấu hình trong bảng thiết lập người dùng (cột/ JSON `ui_background`), ảnh thư viện chỉ dùng ảnh đã được phép xem; ảnh nền dựng sẵn tải lười, WebP ≤ 500 KB, không tải trên mạng chậm (tôn trọng "tiết kiệm dữ liệu").
- Công sức: **S–M**. Phụ thuộc: ảnh trong `public/tet/photos/`.

### P1-B. Thiệp chúc Tết cho người thân
- Thêm ~6 mẫu thiệp Tết 2027 (con giáp Mùi, hoa đào, đèn lồng, bao lì xì) vào kho thiệp hiện có.
- Luồng: chọn người nhận trong danh bạ → app gợi ý **lời chúc theo vai vế** (ông bà, cha mẹ, cô chú, anh chị em, cháu) bằng `kinship` + bộ câu chúc soạn sẵn (có sửa được) → xuất ảnh / link `/khoe` để gửi Zalo, Facebook.
- Gửi hàng loạt: **không tự gửi** (không có API Zalo cá nhân) — tạo sẵn từng thiệp + nút sao chép lời chúc/ link cho từng người.
- Công sức: **M**.

### P1-C. Lịch dịp lễ dòng họ (tổng quát hoá từ "Lịch Tết") — trọng tâm
Không làm riêng cho Tết: làm **một bộ máy "Lịch dịp"** dùng chung, Tết là **mẫu đầu tiên**. Các dịp sau chỉ thêm mẫu, không thêm bảng/màn hình.

- **Thư viện mẫu theo dịp** (soạn trong mã, `lib/occasions/templates/*.ts`):
  | Dịp | Mốc chính | Có 3 miền? |
  |---|---|---|
  | Tết Nguyên Đán | 23 Chạp → mùng 3 (tất niên, giao thừa, mùng 1/2/3) | Có |
  | Giỗ (giỗ đầu, giỗ thường, giỗ tổ họ) | trước 3 ngày, ngày chính, hôm sau | Có |
  | Thanh minh / tảo mộ | chuẩn bị, đi mộ, lễ vật | Có |
  | Rằm tháng Giêng, Rằm tháng 7 / Vu Lan, Trung thu | mâm cúng, cúng chay/mặn, lễ chùa | Một phần |
  | Giỗ Tổ Hùng Vương, Đoan Ngọ, Hàn thực | lễ vật theo dịp | Một phần |
  | Cưới hỏi (dạm ngõ, ăn hỏi, rước dâu) | theo mốc T-30…T+1 | Có |
  | Tân gia, đầy tháng / thôi nôi, mừng thọ | theo mốc | Không |
  | Họp họ / lễ chạp họ (đã có Sự kiện) | tuỳ chỉnh | Không |
  | **Tuỳ chỉnh** (trống) | admin tự tạo | — |
- Mẫu mô tả theo **mốc tương đối**, không theo ngày cố định: `anchor` = ngày âm/dương của dịp (vd `lunar:12-23`, `lunar:1-1`, `event:<id>`, `date:…`), mỗi việc có `offset` (ngày trước/sau) + giờ. Nhờ đó cùng một mẫu dùng lại mọi năm và gắn được vào **một Sự kiện / ngày giỗ có sẵn** (cưới, giỗ, họp họ).
- Admin: **Thêm lịch → chọn dịp → chọn miền (nếu có) → chọn ngày** → app sinh danh sách việc → sửa/giao việc → bật **chia sẻ** (khoá `occasions` trong `share_sections`) → trang chia sẻ hiện mục "Lịch" (Tết hiện nổi bật trong mùa, các dịp khác xếp dưới).
- Thành viên có tài khoản: xem lịch, **"Việc của tôi"** (gom mọi dịp), tick xong, nhắc (push/email).
- Dữ liệu (đổi tên cho tổng quát; thay `tet_plans`/`tet_plan_items`):
  - `occasion_plans(id, clan_id, kind[tet|gio|thanh_minh|ram|trung_thu|vu_lan|cuoi_hoi|tan_gia|day_thang|tuy_chinh…], year, region, anchor_date, event_id?, title, public, created_by)`
  - `occasion_items(id, plan_id, offset_days, time_of_day, category[cung|nau|mua|ve_que|tham|kieng|khac], title, note, assignee_person_id, assignee_user_id, done, sort)`
  - RLS như các bảng dòng họ khác (xem: thành viên; sửa: admin/editor; chia sẻ: `public` + khoá `occasions`).
- Giao diện mùa (P1-A) cũng tổng quát: mỗi dịp có **bảng màu + ảnh bìa** riêng (Tết đỏ–vàng, Trung thu vàng–xanh, Vu Lan nâu–trắng, Thanh minh xanh lá…); mùa Tết là trường hợp đầu tiên.
- Làm theo thứ tự: **Tết trước (mốc 6/2/2027)**, bộ máy viết sẵn tổng quát; các dịp sau chỉ là thêm mẫu (≈ nửa ngày/mẫu, phần lớn là duyệt nội dung).
- Công sức: **L** cho bộ máy + Tết; mỗi dịp thêm: **S**.

### P1-C2. Thư viện mẫu dựng sẵn (việc + lời chúc)

Admin chỉ chọn, không phải nghĩ: chọn dịp, chọn miền, bỏ tick việc không cần, xong. Mọi việc đã tick sẵn, giao người sau trên lịch. Thành viên chọn người nhận, giọng văn, sửa vài chữ rồi gửi. Nội dung đầy đủ (Tết 3 miền, giỗ, thanh minh, Vu Lan, Trung thu, Giỗ Tổ, cưới hỏi, tân gia, thôi nôi, mừng thọ, họp họ, lời chúc theo người nhận và giọng văn) nằm ở `docs/mau-dip-le.md`. Mẫu nằm trong code, chép ra lịch của họ rồi sửa tự do. Chủ dự án duyệt nội dung trước khi đưa vào app. Thiết kế: canvas "Chọn việc từ mẫu" và "Chọn lời chúc".

### P2. Mẫu "story" 9:16
- Chỉ thêm **khổ dọc** cho 2–3 mẫu Tết nếu kho thiệp chưa có; bỏ phong cách meme / retro (cần nhiều thiết kế).

## 2b. Phân quyền: quản lý trong app, trang chia sẻ chỉ xem

- **Trong app (đăng nhập):** mọi thao tác **thêm / sửa / xoá** (lịch, việc, giao việc, chia sẻ, cài đặt giao diện theo dịp, hình nền) chỉ làm trong app, và **chỉ admin / admin dòng họ** có quyền sửa cấu trúc lịch. Thành viên thường: xem lịch, đánh dấu việc **được giao cho mình** xong, bật nhắc.
- **Trang chia sẻ (công khai):** **chỉ xem**. Hiện lịch (khi admin bật chia sẻ), tiến độ chung, tên người phụ trách đã được phép hiển thị. Không có ô tick, "Việc của tôi", nhắc việc, sao chép link. Có nút "Đăng nhập" để quay về app.
- **Kiểm tra ở máy chủ, không chỉ giao diện:** RLS bảng `occasion_plans` / `occasion_items` (sửa: admin/editor của dòng họ; tick xong: người được giao hoặc admin); endpoint chia sẻ chỉ có `SELECT` qua `share-view`, không có đường ghi.

## 3. Không làm (hoặc để rất sau)
- Trợ lý "Tết không stress" riêng, chia việc theo ngân sách, nhắc cá nhân hoá nâng cao → trùng Todoist/Google Keep; chỉ giữ **nhắc việc trong Lịch Tết**.
- Trợ lý về quê: lịch trình di chuyển, điểm dừng, đặt vé → trùng Google Maps / app vé.
- Tết xanh: điểm đổi voucher, theo dõi rác nhựa → cần đối tác + kiểm duyệt. (Có thể chỉ làm **trang gợi ý quà ít bao bì** sau Tết.)
- Avatar theo tính cách / nghề nghiệp, phong cách meme → cần nhiều ảnh thiết kế.

## 4. Nguồn hình (không tự vẽ)
- **Đã lấy** (`public/tet/`, ghi nguồn trong `public/tet/CREDITS.md`): 12 con giáp (bản VN: Mão = Mèo) + 12 vật Tết từ **Fluent Emoji Flat (MIT)** qua Iconify; 7 ảnh thật Tết Việt Nam **CC0** từ Wikimedia Commons (bánh chưng, bao lì xì, mâm ngũ quả, hoa đào, câu đối).
- **Chưa lấy được tự động**: vectơ minh hoạ hoa mai / hoa đào / đèn lồng / hoạ tiết kiểu tranh Đông Hồ từ Freepik/Magnific, Vecteezy, Pngtree, Template.net, Canva… — các trang này **chặn tải bằng chương trình** (đăng nhập / CAPTCHA). Cách làm: bạn tải tay vào `public/tet/inbox/` (kèm link nguồn), mình đổi sang WebP/SVG, tối ưu và ghi vào `CREDITS.md`.
- Phong cách: ưu tiên **truyền thống (đỏ–vàng, hoa đào/mai, câu đối)** và **tối giản**. Hình ảnh thật dùng làm nền có lớp phủ để chữ đọc được; icon dùng cho con giáp / nhãn / khung.

## 5. Kỹ thuật chung
- **Cờ tính năng** cho từng mục, bật theo ngày; có thể tắt nhanh nếu lỗi giữa mùa Tết.
- **i18n**: chuỗi mới đi qua hàm dịch `t`; nội dung mẫu (lời chúc, lịch) tách tệp để dịch; chạy lại bước trích xuất Lingui.
- **Riêng tư**: không lưu số tiền lì xì; Lịch Tết công khai **không** liệt kê người đang sống ngoài những gì admin tự nhập; giao việc chỉ hiện tên người đã được phép hiển thị.
- **Hiệu năng**: ảnh nền tải lười; trang chia sẻ giữ giới hạn tần suất sẵn có (quanh Tết lượng xem tăng).
- **MCP**: sau khi có Lịch Tết, thêm tool `list/create/update_tet_item` để ChatGPT soạn lịch (tuỳ chọn).
- **Kiểm thử**: test mẫu 3 miền (không thiếu mốc), test `day_key` khớp năm, test RLS, test theme tự bật/tắt theo ngày.

## 5b. Thông báo (web push + email) cho Lịch dịp lễ

**Dựa trên hạ tầng có sẵn:** `notify-events` (push + email, `notification_log` chống gửi trùng), `weekly-digest`, `push-action`, cờ `notify_via_push`, `notify_weekly_digest`. Thêm hàm cron `notify-occasions` (15 phút/lần, giờ Việt Nam), khoá chống trùng `occasion:<lịch>:<việc>:<mốc>`.

**Push** (≤ 40 ký tự tiêu đề, ≤ 90 nội dung, nút "Đã xong"/"Xem"):
1. 20:00 hôm trước nếu mai có việc được giao.
2. Trước giờ việc 1 giờ (khi người dùng bấm "Nhắc tôi").
3. Vừa được giao việc (gộp trong 10 phút).
4. Đếm ngược T-7, T-3, T-1 (mỗi dịp, mỗi dòng họ tối đa 1 tin/ngày).
5. 06:30 mùng 1: chúc mừng năm mới, mời gửi thiệp.

**Email** (ít, chỉ tin cần đọc kỹ):
1. Lịch Tết đã sẵn sàng (khi admin chia sẻ, một lần).
2. Việc của bạn dịp Tết (22 Chạp).
3. Chúc mừng năm mới (mùng 1, chỉ người bật bản tin tuần).
4. Admin: từ 27 Chạp, tóm tắt hằng ngày "còn N việc chưa ai nhận".

**Quy tắc:** không gửi 22:00–07:00 (trừ nhắc giao thừa); nhóm cài đặt "Dịp lễ" gồm 3 công tắc (Việc của tôi mặc định bật; Đếm ngược & thông báo của họ; Thiệp & gợi ý); thêm hai cột trên `profiles`.

**Mẫu email (600 px):** (1) nhắc việc/giao việc: thẻ trắng nền kem, vạch đỏ, một nút; (2) thông báo lớn: dải đỏ viền vàng, ảnh hoa 600×240, tiêu đề serif; (3) bản tin tuần: giữ cấu trúc cũ + dải Tết + đếm ngược. Font hệ thống (Georgia cho tiêu đề), ảnh là URL công khai, chữ đọc được ở chế độ tối của Gmail/Apple Mail.

## 6. Lịch 9 tuần (từ 1/12/2026)

| Tuần | Việc |
|---|---|
| 1–2 | Giao diện mùa Tết (app + trang chia sẻ + OG), mẫu thiệp Tết |
| 3–6 | Lịch dịp lễ (bộ máy tổng quát) + mẫu Tết: DB, mẫu 3 miền, trang quản trị, trang công khai, Việc của tôi, nhắc việc |
| 9 | Kiểm thử, duyệt nội dung 3 miền, dự phòng |

## 7. Việc cần chủ dự án quyết / làm
1. **Duyệt nội dung 3 miền** (cúng gì, nấu gì, kiêng gì) — mình soạn nháp có nguồn, bạn / người am hiểu duyệt.
2. **Tải tay vectơ minh hoạ** (hoa mai, hoa đào, đèn lồng, hoạ tiết Đông Hồ) từ Freepik/Vecteezy… nếu muốn đẹp hơn bộ hiện có.
3. Chốt thời điểm tự bật giao diện Tết (đề xuất: 20 tháng Chạp → mùng 10 tháng Giêng).
