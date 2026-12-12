# Kế hoạch: Cây cộng đồng — ai cũng vào thêm được, miễn tuân thủ luật

Trạng thái: **P0 đã code ở local (2026-12-11), CHƯA áp prod, CHƯA commit** — xem "Đã làm ở P0" ngay dưới. Đã chốt hết (mục 2 và mục 10). Mô hình nối cây: **một gốc chung, mỗi người tự tạo nhánh hoặc gắn vào nhánh người khác** (mục 6).

### Đã làm ở P0 (2026-12-11, chỉ local)
- Migration `20261211140000_community_tree_p0.sql`: bảng `community_members / persons / parent_links / spouse_links / edits / rate`,
  RLS bật và KHÔNG có policy (chỉ hàm security definer truy cập), hàm `community_status / accept_rules / set_allowed /
  add_person / window / branch_heads / search`. Đã áp và thử trên DB local: chặn con sinh trước cha, chặn cha thứ hai,
  chặn người còn sống, hạn mức 100 mục / ngày. Có sẵn khối DROP (dạng chú thích) ở cuối file.
- Giao diện `src/features/community-tree/`: `CommunityTreePage` (cổng allowlist + bấm đồng ý luật, tab Cây / Danh bạ /
  Các nhánh chưa nối), `CommunityChart` (family-chart, cùng kiểu thẻ với cây 2D), `AddPersonPanel`, `CommunityPeople`,
  `toF3`, `api`. Route `/cay-cong-dong` chỉ có khi `VITE_COMMUNITY_TREE=1`. Test `communityToF3.test.ts`.
- Giao diện theo `docs/design-language.md` (rà 2026-12-11): Danh bạ theo chuẩn màn danh sách (phễu trong ô tìm, bộ lọc /
  sắp xếp trong ngăn kéo, khung chia vạch, `IconTile` + chip có icon, `Pagination` luôn hiện, tìm / lọc / trang trên URL);
  thêm = `Fab` + ngăn kéo với `FormGroup` (2 nhóm, nhóm tuỳ chọn thu gọn), `OptionSelect`, ô có icon, placeholder "Vd: …",
  thanh nút dính đáy `[ Hủy ] [ Thêm ]`; xem = ngăn kéo chỉ đọc dùng lại chính bộ ô của form (`ReadOnlyFieldset`) +
  `DrawerViewActions`; bấm thẻ trên cây = `PersonActionDialog`; ghi chú bằng `Callout`. `community_search` /
  `community_branch_heads` nhận thêm lọc giới tính và sắp xếp.
- Màn cây chỉ còn **một ô tìm + phễu** (kiểu trang Cây của dòng họ); "Cách xem" (Cây / Danh bạ / Các nhánh chưa nối) và bộ lọc
  nằm trong ngăn kéo Tuỳ chọn, trạng thái trên URL (`?xem`, `?q`, `?gt`, `?xep`, `?trang`, `?p`). Gõ tên ở cách xem Cây thì hiện
  kết quả để chọn người làm tâm.
- **Rào chắn tách riêng** (`src/test/lib/communityIsolation.test.ts`, chạy ở CI): không file nào ngoài thư mục riêng import cây
  cộng đồng (trừ `App.tsx`, nạp lười sau cờ); code cộng đồng không import trang / truy vấn / ngữ cảnh dòng họ và chỉ import phần
  chung theo danh sách cho phép; không ghi localStorage / sessionStorage / cookie; khoá React Query đều bắt đầu bằng `community`;
  migration chỉ đụng đối tượng `community_*` (không policy / trigger / bảng cũ).
- **P1 đã code (2026-12-11, chỉ local)** — migration `20261211150000_community_tree_p1.sql`:
  - Báo cáo một người với 5 lý do (sai sự thật · người còn sống · xúc phạm · rác · trùng) + ghi chú; mỗi người chỉ một báo cáo đang
    mở cho một người; tài khoản dưới 24 giờ không báo cáo được; trần 30 báo cáo / 24 giờ.
  - **Tự ẩn**: trọng số báo cáo theo bậc (new = 3, từ member = 5); đủ **15 điểm** (≈ 5 người mới hoặc 3 thành viên) thì ẩn; lý do
    "người còn sống" ẩn ngay từ báo cáo đầu. Người bị ẩn **vẫn nằm trong cây** (giữ liên kết) nhưng hiện "Nội dung đã ẩn" với người
    thường, không có trong Danh bạ / tìm kiếm; Điều hành thấy đủ.
  - **Điều hành** = admin hệ thống hoặc bậc `moderator`: cách xem "Hàng chờ xử lý" (nặng nhất lên trước, "người còn sống" trước hết),
    ngăn kéo xử lý (xem nội dung thật + các báo cáo, **Ẩn / Khôi phục / Bỏ qua**), **giới hạn tài khoản** 7 ngày (chỉ đọc, không ghi;
    không giới hạn được chính mình hay Điều hành khác).
  - Báo cáo không lộ danh tính người báo cáo cho giao diện. Mọi hành động ghi vào `community_edits`.
  - Đã thử trên DB local: 4 báo cáo chưa ẩn, người thứ 5 ẩn, báo cáo lặp bị chặn, người thường không thấy nội dung thật và không vào
    được hàng chờ, khôi phục, giới hạn tài khoản (không thêm được) rồi gỡ, báo "người còn sống" ẩn ngay.
- **P2 đã code (2026-12-11, chỉ local)** — migration `20261211160000_community_tree_p2.sql`:
  - **Bậc tính trực tiếp từ hoạt động** (không lưu, luôn đúng): Tin cậy ≥ 100 đóng góp hiện hữu + ≥ 30 ngày + tỉ lệ bị ẩn ≤ 5%; Thành viên
    ≥ 10 + ≥ 7 ngày + ≤ 20%; còn lại Mới; Điều hành = admin hệ thống hoặc được chỉ định. **Hạn mức ghi / ngày**: Mới 20 · Thành viên 100 ·
    Tin cậy 300 · Điều hành 1000.
  - **Sửa có lịch sử**: người tạo / người đã nhận hồ sơ sửa được; người khác phải từ bậc Thành viên và **ghi lý do**; mỗi trường đổi là một dòng
    lịch sử (cũ → mới, ai: "Bạn" hoặc bậc, khi nào, vì sao). **Hoàn tác**: Thành viên hoàn tác sửa của mình, Tin cậy trở lên hoàn tác của người
    khác; chặn nếu giá trị đã bị sửa tiếp (không đè), chặn hoàn tác hai lần.
  - **Khoá dữ kiện** (Tin cậy trở lên, phải có nguồn): bậc thấp hơn không sửa được. Người còn sống không đổi lại từ "đã mất" trừ Điều hành.
  - **Người còn sống**: chỉ bậc Thành viên trở lên thêm được; chỉ người tạo, người đã nhận hồ sơ và Điều hành thấy đủ — người khác thấy nút
    "Người còn sống" (giữ cấu trúc nhánh), không có trong Danh bạ / tìm kiếm. **Mã nhận hồ sơ**: người tạo cấp, hiện một lần, lưu dạng băm,
    dùng một lần, 7 ngày; sai quá 10 lần / 24 giờ thì khoá thử; mỗi tài khoản nhận tối đa một hồ sơ. Chủ hồ sơ tự **ẩn / hiện** hồ sơ của mình
    (Điều hành đã ẩn thì chủ không tự hiện lại).
  - Lỗi đã gặp và sửa: so sánh `claimed_by = auth.uid()` ra NULL khi chưa ai nhận làm điều kiện che người còn sống bị bỏ qua (người thường vẫn
    thấy tên) → mọi chỗ dùng `coalesce(..., false)`. Truy vấn của cây này dùng tuỳ chọn riêng (`queryOptions.ts`: cũ sau 15 giây, tải lại khi mở
    lại) vì mặc định của app là 4 giờ + không tải lại → lịch sử / cây hiện dữ liệu cũ sau khi sửa.
  - Giao diện: ngăn kéo Sửa (cùng bộ ô với Thêm / Xem), lịch sử có nút Hoàn tác, khối "Thao tác khác" (Báo cáo, Khoá, Tạo mã nhận hồ sơ, Ẩn hồ sơ
    của tôi), "Tài khoản của bạn" trong Tuỳ chọn (bậc, hạn mức hôm nay, còn thiếu gì để lên bậc, Nhập mã nhận hồ sơ).
  - Chưa làm ở P2: **đề xuất sửa** cho bậc thấp hơn khi dữ kiện đã khoá (hiện chỉ báo "đã khoá"), gộp bản ghi trùng (P4), thông báo.
- **P3 đã code (2026-12-11, chỉ local)** — migration `20261211170000_community_tree_p3.sql`:
  - **Danh tính**: không dùng tên thật. Mỗi người có **tên hiển thị** tự đặt (mặc định "Thành viên #ABCD"; chặn liên kết và giả danh "điều hành /
    admin") và một `public_id` ngẫu nhiên chỉ dùng trong khối này — user id thật không ra client.
  - **Bình luận** dưới mỗi người: một cấp trả lời, 1–1000 ký tự, **chặn liên kết** (ghi nguồn bằng chữ), tính vào hạn mức ghi; báo cáo bình luận
    cùng cách tính điểm (15 điểm thì tự ẩn; tác giả và Điều hành vẫn đọc được, người khác thấy "Bình luận đã bị ẩn"); tác giả / Điều hành xoá,
    Điều hành ẩn / khôi phục. Bình luận chỉ có trên người mà bạn được phép thấy.
  - **Bảng hoạt động**: "ai vừa thêm / sửa / khoá / nhận hồ sơ / bình luận gì", mới nhất lên đầu (KHÔNG xếp theo độ hot), lọc *Tất cả / Nhánh đang
    xem (tới 8 đời con cháu) / Chỉ của tôi*, "Xem thêm". Chỉ nói tới người bạn được phép thấy.
  - **"Cảm ơn"** thay Like: cảm ơn một lần thêm / sửa, mỗi người một lần, không tự cảm ơn mình, trần 20 lời / 24 giờ; hiện số lời cảm ơn.
  - **Hồ sơ người đóng góp** (chỉ xem): tên, bậc, tham gia từ tháng nào, số đóng góp / bình luận / lời cảm ơn, 10 đóng góp gần đây (chỉ người thấy được).
  - **Thông báo trong app**: bình luận về người của bạn, trả lời bình luận của bạn, lời cảm ơn, bình luận của bạn bị ẩn; chuông thể hiện bằng số
    trong nhãn cách xem "Thông báo (N)", bấm "Đánh dấu đã đọc".
  - Giao diện: cách xem mới "Bảng hoạt động" và "Thông báo" trong ngăn Tuỳ chọn; ô "Tên hiển thị" trong "Tài khoản của bạn"; bình luận nằm trong
    ngăn kéo xem một người.
  - Chưa làm ở P3: báo cáo bình luận chưa có hàng chờ riêng cho Điều hành (hiện Điều hành ẩn / khôi phục / xoá ngay trong bình luận); thông báo
    đẩy ra email / push (chỉ trong app); lịch sử sửa (P2) vẫn ẩn danh; huy hiệu cảm ơn mới là con số, chưa có mốc / hình.
- **Hiệu năng đã đo (2026-12-11, DB local, dữ liệu giả ~1,13 triệu người / 1,05 triệu liên kết, 6 tài khoản)** — migration
  `20261211180000_community_tree_perf.sql`. Dữ liệu giả đã xoá sạch sau khi đo.

  | Thao tác | Trước (106 nghìn người) | Sau (1,13 triệu người) |
  |---|---|---|
  | Danh bạ không từ khoá (trang đầu) | 17,7 giây | 69 ms |
  | Danh bạ trang sâu (offset 15.000) | 17,8 giây | 174 ms |
  | Tìm tiền tố phổ biến ("Nguyễn", ~130 nghìn khớp) | 1,7 giây | ~200 ms |
  | Tìm từ khoá hiếm / không khớp | 0,4 giây | 0,7 ms |
  | Các nhánh chưa nối (78 nghìn đỉnh nhánh) | 9 giây | ~360 ms |
  | Bảng hoạt động (trang đầu / trang sâu offset 3000 / theo nhánh) | 2,7 giây / 4,9 giây / — | 72 ms / 297 ms / 214 ms |
  | Cửa sổ cây (3 lên 3 xuống) | 1–3 ms | 1–3 ms (rộng 8+8 đời: 15 ms; nút 4000 con, cắt còn 300: 32 ms) |

  Nguyên nhân và cách sửa: hàm che dữ liệu `community_mask_of` là security definer nên không inline được, bị gọi trên từng dòng và mỗi
  lần lại tra quyền Điều hành → thay bằng hàm thuần `community_visible(p, uid, mod)` (tính "là Điều hành" MỘT lần); `ORDER BY CASE` không dùng
  được chỉ mục → tách nhánh truy vấn theo kiểu sắp xếp; từ khoá hiếm bị quét cả chỉ mục theo thứ tự → lấy các dòng khớp ra trước (CTE);
  bảng hoạt động tính nhãn / bậc (đếm cả bảng) cho từng dòng trước khi cắt trang → cắt trang bằng chỉ mục trước, tính sau.
  **Phía trình duyệt** (family-chart, cửa sổ tối đa 300 thẻ ≈ 5.800 nút DOM, CPU giả lập chậm 4×): dựng ~1,7 giây, kéo 20 bước 270 ms,
  khung hình p95 28 ms / lớn nhất 42 ms — đủ mượt; trần 300 thẻ là điểm then chốt, đừng nới.
  **Còn lại / lưu ý**: bảng hoạt động lấy dư (số dòng × 4 + 40) mỗi nguồn trước khi lọc quyền xem, nên nếu rất nhiều dòng bị che có thể trả
  trang ngắn hơn; đếm đóng góp để tính bậc (`status`) với một tài khoản có hàng trăm nghìn đóng góp mất ~90 ms (dữ liệu giả dồn cho 6 tài khoản —
  thực tế ít gặp); danh sách "Các nhánh chưa nối" vẫn cần sắp xếp mọi đỉnh nhánh mỗi lần (~360 ms ở 78 nghìn đỉnh) — nếu vượt xa, lưu cờ
  đỉnh nhánh. Chưa đo: tải đồng thời nhiều người dùng, máy chủ thật (cấu hình / mạng khác DB local).
- **P4 đã code (2026-12-11, chỉ local)** — migration `20261211190000_community_tree_p4.sql`:
  - **Gợi ý "có thể là cùng một người"**: cùng họ tên (bỏ dấu tiếng Việt, không phân biệt hoa thường) + cùng giới; điểm theo năm sinh (±3 năm +20, trùng +30, lệch
    xa trừ), nơi sinh, tên cha / mẹ, tên vợ / chồng; loại tổ tiên / hậu duệ của chính người đó; chỉ hiện người bạn được thấy. CHỈ GỢI Ý, không bao giờ tự gộp.
  - **Gộp** (bậc Tin cậy trở lên): bản bị gộp KHÔNG xoá (`merged_into` + ảnh chụp đủ để hoàn tác); cha mẹ / con / vợ chồng / bình luận chuyển sang bản giữ; chỗ trống
    của bản giữ được điền từ bản bị gộp; chặn khác giới, khác tình trạng, tổ tiên-hậu duệ của nhau; bản đã khoá luôn là bản được giữ (trừ Điều hành). **Hoàn tác gộp**
    trả lại đúng liên kết và trường đã điền, nút nằm trong lịch sử của người được giữ.
  - **Nối người đã có** vào cha / mẹ hoặc vợ / chồng: Tin cậy trở lên, hoặc người sở hữu cả hai bên, nối NGAY; còn lại gửi **đề xuất** cho chủ bên kia (hoặc Tin cậy trở lên)
    chấp nhận / từ chối; người đề xuất không tự duyệt. Server kiểm: không vòng, cha mẹ sinh trước con, vai còn trống, chưa nối. Thông báo trong app cho các bên.
  - Giao diện: khối "Có thể là cùng một người" trong ngăn xem một người, ngăn kéo "Gộp hai người" (chọn bản giữ + lý do), ngăn kéo "Nối với người đã có" (tìm + chọn quan hệ),
    cách xem "Đề xuất nối", lịch sử hiện "Gộp / Hoàn tác gộp / Nối" kèm nút Hoàn tác gộp.
  - Chưa làm ở P4: gợi ý trùng cho CẢ danh sách "Các nhánh chưa nối" (hiện chỉ theo từng người; tính hàng loạt đắt), gợi ý theo tên gần đúng (chỉ khớp tên đã chuẩn hoá, chưa chịu lỗi
    đánh máy), gỡ một liên kết đã nối (hiện chỉ hoàn tác gộp; gỡ nối cần thêm quy trình), kiểm hiệu năng của gợi ý trùng với hàng triệu người.
- Chưa làm ở P1: gỡ giới hạn từ giao diện (hiện gọi hàm `community_mod_restrict(user, 0)`), thông báo cho Điều hành khi có báo cáo
  mới, báo cáo cho bình luận (chưa có bình luận), bậc tín nhiệm tự lên (P2).
- Chưa làm: lối vào ở trang chủ, ảnh, sửa / hoàn tác, báo cáo (P1), đo hiệu năng với dữ liệu lớn (mục 7a), kiểm tra bằng
  điện thoại.
- Để thử trên prod phải: áp migration bằng tay (backup trước), thêm tài khoản thử bằng `community_set_allowed`, đặt
  `VITE_COMMUNITY_TREE=1` lúc build.

## 1. Mục tiêu & ý tưởng

Một **cây chung cho cả hệ thống**, vận hành như một nhóm cộng đồng: ai vào cũng **thêm** người, quan hệ, ảnh,
chuyện kể, ghi chú; không cần chờ admin duyệt trước. Quản trị bằng **luật rõ ràng + báo cáo + ẩn tự động**,
không bằng một người gác cổng.

Khác với "dòng họ" hiện nay (mỗi họ một cây riêng, có chủ, chỉ editor ghi) và khác với `docs/plan-dong-gop-cong-dong.md`
(người thân góp ký ức vào cây của MỘT họ). Đây là cây mở thật sự.

Nguyên tắc:
- **Thêm thì tự do, sửa thì có lịch sử.** Ai cũng thêm mới thoải mái; sửa hoặc xoá thứ người khác đã thêm vẫn được nhưng
  ghi lại từng thay đổi và hoàn tác được.
- **Luật là cái duy nhất chặn.** Vi phạm luật thì bị báo cáo → tự ẩn → người điều hành xử lý.
- **Người còn sống được bảo vệ mặc định** (mục 5).
- **Không cần giống FamilySearch**: không ép một người = một bản ghi toàn cầu; trùng lặp xử lý dần bằng gợi ý + gộp
  có hoàn tác (mục 6).

## 2. Đã chốt

| Câu hỏi | Quyết định |
|---|---|
| Mô hình | **Một cây chung toàn hệ thống** |
| Sửa / xoá thứ người khác thêm | **Thêm tự do, sửa có lịch sử** (hoàn tác từng bước) |
| Xử lý vi phạm | **Báo cáo + ẩn tự động** |
| Cấu trúc cây | **Một gốc chung duy nhất**; người dùng tạo nhánh riêng dưới gốc hoặc gắn vào nhánh có sẵn (mục 6) |
| Các câu còn mở (mục 10) | **Chốt theo đề xuất** (2026-12-11) |

## 3. Tách riêng khỏi hệ thống đang chạy ổn định (đã chốt 2026-12-11)

Cây cộng đồng là **một sản phẩm con độc lập**, không đụng tới các chức năng đang chạy. Thay cho hướng "một dòng họ đặc biệt"
ở bản nháp đầu (sẽ kéo theo RLS, hàm, trang của dòng họ):

- **Dữ liệu riêng**: bảng riêng tiền tố `community_` (người, quan hệ, lịch sử, báo cáo, hạn mức, thành viên cây). KHÔNG
  dùng `clans`, `persons`, `families`, không sửa RLS / hàm / trigger hiện có. Có thể bỏ cả khối bằng một migration
  `DROP` mà không ảnh hưởng gì.
- **Trang riêng**: route độc lập (vd `/cay-cong-dong`), nạp lười (lazy chunk), không nằm trong menu dòng họ; có mục
  vào riêng ở trang chủ. Không dùng `Tree.tsx`, `FanChartView`, `TreeOptionsPanel`.
- **Code riêng**: thư mục `src/features/community-tree/` (trang, truy vấn, canvas, kiểu dữ liệu). Chỉ **import một chiều**
  từ phần chung (ui, icons, auth, supabase client); phần cũ không import ngược vào đây.
- **Cờ bật / tắt**: biến môi trường + (nếu cần) cờ phía server; tắt cờ là trang biến mất, không dấu vết.
- Khi cần dùng lại ý tưởng của phần cũ (pan/zoom canvas, hit-test…), **sao chép có chủ ý** vào thư mục riêng thay vì
  sửa file dùng chung, để đổi bên này không làm vỡ bên kia.
- Thống kê, thông báo, MCP, xuất PDF, trang chia sẻ: **không nối** ở giai đoạn đầu.

### Tận dụng Danh bạ (đã chốt 2026-12-11)
`pages/clan/People.tsx` dài ~1.450 dòng và gắn chặt với `useClanContext` + truy vấn của dòng họ, nên **không dùng lại cả trang**
(sửa trang đó hoặc bọc nó đều đụng vào chức năng đang chạy ổn). Thay vào đó:
- **Dùng lại các thành phần giao diện chung**, chỉ import một chiều: `SearchInput`, `FilterDrawer` / `CollapsibleFilters`,
  `Pagination`, `PersonAvatar`, `Chip`, `EmptyState`, `PageHeader`, `ViewModeSelect`, `Select`.
- **Viết mới một trang mỏng** `CommunityPeople` trong `src/features/community-tree/`, lấy dữ liệu từ `community_persons`
  (tìm theo tên, lọc giới tính / đời / quê, phân trang phía server), bấm một người → mở người đó trên canvas.
- Nếu về sau muốn dùng chung hẳn một "hàng người" (`PersonRow`), **tách phần hiển thị** ra file nhỏ rồi cho cả hai bên dùng,
  làm ở một đợt riêng có test, không gộp vào P0.

### Phạm vi bản đầu tiên (P0) — đơn giản nhất có thể
1. Một **trang cây 2D** trống, **vẽ bằng đúng cách vẽ của cây 2D hiện tại** (thư viện `family-chart`, mục 7b): kéo, phóng, bấm một thẻ để đặt làm tâm. **Có tải lười theo cửa sổ quanh người làm tâm ngay từ bản đầu** (mục 7a) — không được "dựng rồi mới tối ưu".
2. Chỉ có nút **gốc chung** ("Các nhánh chưa nối", nút ảo) giữa canvas.
3. Bấm một nút (gốc hoặc một người) → **"Thêm người"**: họ tên, giới tính, năm sinh / mất (tuỳ chọn), quan hệ so với nút
   đang chọn (cha / mẹ / con / vợ chồng), nguồn (tuỳ chọn).
4. Người mới hiện lên canvas; bấm vào xem chi tiết. Có tab **Danh bạ** (tìm / lọc / phân trang) dựng bằng các thành phần chung ở trên. Phải đăng nhập mới thêm; hạn mức mỗi ngày.
5. Nhật ký thay đổi cho từng người (ghi lại, chưa cần giao diện hoàn tác).

Chưa làm ở P0: báo cáo, bậc tín nhiệm, bình luận, gộp / nối nhánh, ảnh, tìm kiếm nâng cao.

## 4. Luật & tín nhiệm

### 4.1 Bộ luật cộng đồng (hiển thị ngay lúc tham gia, phải bấm đồng ý)
1. Chỉ ghi điều mình biết hoặc có nguồn; không bịa quan hệ, không tự nhận dòng dõi để nổi.
2. Ngày sinh / mất và quan hệ cha mẹ – con nên có **nguồn** (gia phả giấy, bia mộ, lời kể của ai). Không nguồn thì hiện
   nhãn "chưa kiểm chứng".
3. Người còn sống: chỉ thêm khi chính họ hoặc người nhà (cha mẹ, con) đồng ý; không đăng ảnh / thông tin của trẻ em.
4. Không nội dung xúc phạm, quảng cáo, liên kết rác, thông tin liên lạc cá nhân.
5. Không phá: xoá hàng loạt, sửa ngược đi sửa lại, gộp bừa.

### 4.2 Mức tín nhiệm (tự lên bậc theo hoạt động)
| Bậc | Điều kiện | Được làm |
|---|---|---|
| Mới | vừa tham gia | thêm mới, hạn mức thấp (vd 20 mục / ngày); sửa chỉ thứ do mình thêm |
| Thành viên | ≥ 10 đóng góp không bị ẩn, ≥ 7 ngày | hạn mức cao hơn, sửa thứ người khác thêm (có lịch sử), báo cáo có trọng số |
| Tin cậy | ≥ 100 đóng góp, tỉ lệ bị ẩn thấp | khoá dữ kiện đã xác nhận, gộp bản ghi trùng, hoàn tác thay người khác |
| Điều hành | admin hệ thống chỉ định | xử lý báo cáo, ẩn / khôi phục, hạn chế tài khoản |

(Cơ chế "tin cậy sau 3 lần duyệt" của `community-submit` là tiền lệ; dùng lại cách đếm.)

### 4.3 Xoá & sửa
- Xoá luôn là **xoá mềm** (`deleted_at` + người xoá trong bảng `community_*`); ai cũng thấy trong lịch sử.
- Sửa một trường: ghi giá trị cũ + người sửa + giờ vào lịch sử; nút "Hoàn tác" cho bậc Thành viên trở lên.
- **Dữ kiện đã khoá** (Tin cậy xác nhận, có nguồn): chỉ Tin cậy trở lên sửa được; bậc thấp hơn gửi đề xuất.

## 5. Riêng tư (bắt buộc, không thương lượng)
- Người còn sống hoặc **mất dưới ~100 năm mà chưa được người nhà xác nhận**: mặc định chỉ hiện tối thiểu ("Người trong
  cây, còn sống") với người không phải thành viên; không lên trang chia sẻ công khai / SEO.
- **Cách thực hiện**: mỗi người có cờ `is_living` (mặc định = còn sống nếu chưa có năm mất). Người còn sống chỉ **người tạo,
  người đã "nhận hồ sơ" (self-claim) và Điều hành** thấy đầy đủ; người khác chỉ thấy nút trong cây (giữ cấu trúc nhánh) với
  tên rút gọn. Tự nhận hồ sơ cần xác minh (email trùng / xác nhận của người nhà đã nhận) — chi tiết chốt ở P2.
- Trẻ em: không ảnh, không ngày sinh đầy đủ.
- Người nhà có thể **yêu cầu ẩn / xoá** thông tin về mình (nút ngay trên hồ sơ, xử lý ưu tiên).
- Ghi vào luật: nội dung đăng lên cây cộng đồng thuộc cộng đồng, không rút được hàng loạt; riêng thông tin cá nhân
  còn sống thì luôn được rút.

## 6. Một gốc chung, nhánh riêng, nối dần

Ý tưởng đã chốt: cây chỉ có **một gốc chung** duy nhất. Người dùng không biết mình chung dòng họ với ai thì không cần
biết: họ **tạo nhánh của mình** dưới gốc chung, hoặc **gắn vào nhánh của người khác** khi thấy có họ hàng.

- **Gốc chung = nút ảo** trên giao diện, tên "Các nhánh chưa nối" (không có ngày, không hồ sơ). Mọi người đầu nhánh chưa
  rõ tổ tiên đều hiện dưới nút này, nên không có mảnh "mồ côi" ngoài cây.
- **Hai cách vào cây**:
  1. *Tạo nhánh mới*: nhập mình và tổ tiên mình biết → đỉnh nhánh nằm dưới gốc chung.
  2. *Gắn vào nhánh có sẵn*: tìm một người đã có trong cây (tìm theo tên, quê, đời) → thêm cha / mẹ / con / vợ chồng
     cho người đó, hoặc nhận "đây là tổ tiên của nhánh mình".
- **Nối nhánh về sau**: khi hai nhánh hoá ra chung tổ, **thêm liên kết cha / mẹ** cho đỉnh nhánh trỏ tới người tổ tiên
  chung (nhánh tự rời khỏi "Các nhánh chưa nối"), có lịch sử và hoàn tác. Người đủ bậc thực hiện; nhánh bị dời được báo cho chủ nhánh.
- **Gợi ý "có thể chung tổ / có thể là cùng một người"**: so họ tên + năm sinh + quê + tên cha mẹ / vợ chồng; hiện ở hồ sơ
  và ở màn "Nhánh của tôi". KHÔNG tự gộp hay tự nối.
- **Gộp hai bản ghi trùng**: bản bị gộp giữ `merged_into`, không xoá; quan hệ chuyển sang bản giữ; hoàn tác được. Chỉ bậc
  Tin cậy trở lên gộp. Gộp sai là báo cáo được.

**Mô hình dữ liệu gợi ý (đơn giản hoá)**
- `community_persons`: id, họ tên, giới tính, ngày sinh / mất (+ độ chính xác), `is_living`, nơi sinh, nguồn, `created_by`,
  `merged_into`, `deleted_at`, `hidden_at`.
- `community_parent_links(child_id, parent_id, kind)` — một người có tối đa 2 cha mẹ (cha, mẹ); `community_spouse_links`.
- **Gốc chung KHÔNG lưu thành một dòng**: nút "Các nhánh chưa nối" chỉ là phần hiển thị; **người chưa có cha mẹ nào** tự
  động hiện dưới nút đó. Nhờ vậy "tạo nhánh mới" và "nối nhánh" chỉ là thêm / bớt liên kết cha mẹ, không có thao tác riêng
  nào cho gốc, và không cần bỏ qua một dòng ảo ở mọi truy vấn.
- Lịch sử: `community_edits(person_id, field, old, new, by, at, reason)`; báo cáo `community_reports`; hạn mức
  `community_rate`.

**Ràng buộc toàn vẹn (kiểm ở server, không tin giao diện)**
- Không tạo **vòng** (một người không thể là tổ tiên của chính mình) — kiểm khi thêm / đổi liên kết cha mẹ.
- Hợp lý về tuổi: cha / mẹ phải sinh trước con (ít nhất ~12 năm, cảnh báo chứ chưa chặn cứng khi năm chưa chắc).
- Tối đa 2 cha mẹ; không tự làm cha mẹ / vợ chồng của chính mình; không trùng liên kết.
- "Đời thứ n" tính từ đỉnh nhánh (người chưa có cha mẹ), không phải từ gốc.

## 6b. Gia phả lịch sử móc vào cây cộng đồng (chỉ xem, không cho sửa)

Ý tưởng: một số dòng họ lịch sử (Trần, Nguyễn…, đã có nguồn trích dẫn từng dữ kiện) được **móc** vào cây cộng đồng làm các
nhánh gốc đã dựng sẵn; ai có dòng dõi nối được thì gắn nhánh của mình vào đó. Người dùng **không sửa** được phần này.

**Rủi ro cần tránh**: nếu cây cộng đồng trỏ thẳng vào `persons` của họ lịch sử, mỗi lần bên đó thêm / xoá / gộp người thì
các nhánh người dùng đã gắn có thể **mất cha mẹ, treo lơ lửng hoặc sai** ("vỡ cây").

**Giải pháp chốt: bản chụp có phiên bản (snapshot) + bia tưởng niệm (tombstone), không trỏ trực tiếp.**
1. **Nhập một chiều, chỉ đọc nguồn.** Một script / hàm admin ĐỌC họ lịch sử và **sao chép** vào `community_persons` với
   `origin_clan_id`, `origin_person_id`, `origin_version`, cờ `is_locked = true`, kèm trích dẫn nguồn. Không ghi gì ngược
   về họ lịch sử; dữ liệu lịch sử vẫn chỉ cập nhật qua MCP như hiện nay.
2. **Khoá**: hàm RPC từ chối mọi sửa / xoá / gộp trên bản ghi `is_locked` của người dùng (trừ Điều hành). Người dùng chỉ
   **thêm con cháu / nhánh bên dưới** và **bình luận / báo cáo sai sót** (báo cáo chuyển cho người giữ dữ liệu lịch sử).
3. **Cập nhật có kiểm soát, KHÔNG tự đồng bộ.** Khi họ lịch sử thay đổi, Điều hành chạy "đồng bộ" tạo ra một **bản so
   sánh** (thêm / sửa / bớt) để xem và bấm áp dụng; mỗi lần áp dụng tăng `origin_version`. Ghép theo `origin_person_id`.
   - *Thêm người mới* ở nguồn → chèn thêm bản khoá.
   - *Sửa trường* → cập nhật bản khoá (lịch sử ghi lại).
   - *Quan hệ đổi* → cập nhật liên kết; nếu làm một nhánh người dùng đang gắn bị mất cha mẹ thì **chặn và báo** để xử lý tay.
   - *Nguồn xoá một người* → **không xoá bản chụp** nếu có nhánh người dùng gắn dưới nó: đánh dấu `retired_at` và hiện
     "đã rút khỏi nguồn" (bia tưởng niệm); các nhánh bên dưới vẫn nguyên. Chỉ xoá hẳn khi không còn ai tham chiếu.
4. **Không bao giờ xoá cứng** một nút khoá có liên kết cha mẹ từ người dùng; ràng buộc kiểm ở server.
5. **Người dùng nhập trùng** người đã có bản khoá (vd tự thêm "Trần Thái Tông"): gợi ý trùng ưu tiên bản khoá, và khi
   gộp thì **bản người dùng gộp vào bản khoá** (`merged_into`), không bao giờ ngược lại.
6. **Giới hạn đồng bộ**: khoá theo `origin_version`; đồng bộ chạy trong một giao dịch, có bản sao lưu (pg_dump bảng
   `community_*`) trước khi áp dụng, và có đường quay lại phiên bản trước.

Hệ quả: hai bên **tách rời về dữ liệu** (đúng nguyên tắc mục 3), chỉ liên hệ qua `origin_*`; họ lịch sử thay đổi thế nào thì
cây cộng đồng cũng không vỡ, chỉ đổi khi Điều hành xem và duyệt.

Làm ở giai đoạn **P4b** (sau khi đã có gắn nhánh và gộp trùng); P0–P3 chưa nhập gì.

## 6c. Hướng xây dựng theo kiểu "dòng lịch sử" (chốt 2026-12-12)

Cây cộng đồng được dựng như một **bức tranh lịch sử Việt Nam**, không phải một gia phả duy nhất:

- **Gốc là Lạc Long Quân + Âu Cơ** ("con rồng cháu tiên"): văn hoá Việt Nam bắt đầu từ đó. Đây là cặp gốc có thật (hồ sơ có
  nguồn, khoá dữ kiện), thay cho "gốc ảo" ở mục 6. Dưới họ là dòng họ Hồng Bàng (Hùng Vương và các con).
- **Nhiều dòng họ lịch sử không liên quan nhau**, không có cách nào nối bằng quan hệ huyết thống, nhưng đều là "đời sau"
  trong dòng chảy lịch sử (Thục, Triệu, Trần, Lý, Nguyễn…). Mỗi dòng là một nhánh riêng, **không được ép nối cha–con** khi
  nguồn không có (ví dụ Triệu Đà không phải hậu duệ Hùng Vương).
- **Một số dòng nối nhau bằng hôn nhân** (ví dụ Mỵ Châu ⚭ Trọng Thủy nối nhà Thục với nhà Triệu). Quan hệ vợ chồng là cách
  nối duy nhất giữa hai nhánh độc lập; nên ghi rõ nguồn và (nếu là truyền thuyết) đánh dấu là truyền thuyết.
- Người dùng bình thường vẫn thêm nhánh của mình dưới gốc chung như mục 6; nhánh có thể nối vào cây lịch sử khi có dòng dõi
  thật, hoặc nối qua hôn nhân.

**Việc cần làm theo hướng này (chưa làm):** (1) thay thẻ "Gốc chung của cây" ở cây mặc định bằng cặp Lạc Long Quân + Âu Cơ,
các nhánh độc lập treo bằng nét đứt (chưa nối thật); (2) đánh dấu quan hệ "truyền thuyết" để hiện khác nét; (3) sắp các nhánh
theo thời đại; (4) quy trình nhập có kiểm soát các dòng họ lịch sử (mục 6b) thay vì người dùng tự thêm các nhân vật này.

## 7. Kỹ thuật & quy mô

### 7a. Phải tải lười và chỉ vẽ phần cần xem (bắt buộc từ P0)
Cây cộng đồng không thể tải cả cây rồi vẽ hết: vài nghìn nút đã nặng, hàng trăm nghìn thì treo trình duyệt. Hai tầng:

**Tầng dữ liệu — tải theo nhánh, theo nhu cầu**
- Mở trang chỉ tải **một "cửa sổ"** quanh người đang xem: vài đời lên (tổ tiên) và vài đời xuống (con cháu) — mặc định
  ~3 lên / 3 xuống, tối đa vài trăm nút mỗi lượt. Hàm RPC `community_window(person_id, up, down, limit)` trả về các nút
  và liên kết, kèm **cờ "còn nhánh chưa tải"** và `descendant_count` (số con cháu, lưu sẵn / cập nhật định kỳ).
- Nút còn nhánh hiện **"+N"**; bấm hoặc phóng gần tới thì tải tiếp nhánh đó (có chỗ giữ chỗ khi đang tải). Nhánh tải rồi
  được **cache** theo `person_id` + `origin_version` / thời điểm sửa; bộ nhớ có trần, nhánh xa lâu không xem thì thải bớt.
- **Nút "Các nhánh chưa nối" (gốc ảo) không vẽ hàng nghìn đầu nhánh**: hiển thị là danh sách phân trang / ô tìm (tên, quê,
  số người), chọn một nhánh mới mở lên canvas.
- Tìm người (Danh bạ) phân trang và tìm **phía server**; kết quả bấm vào thì tải cửa sổ quanh người đó.

**Tầng vẽ — chỉ vẽ cái đang nhìn thấy (hướng canvas tự viết, chỉ dùng cho chế độ tổng quan / nhiều nút; cây chính dùng cách vẽ 2D hiện tại, xem 7b)**
- Canvas 2D (như quạt hiện có): vị trí nút tính một lần cho phần đã tải, **cắt theo vùng nhìn (viewport culling)**: duyệt
  chỉ mục không gian (lưới ô / quadtree) lấy nút giao với khung hình, không duyệt toàn bộ.
- **Mức chi tiết theo độ phóng (LOD)**: xa → chấm / ô màu, không chữ; vừa → khung + họ tên; gần → thêm năm sinh mất,
  ảnh đại diện. Dưới ngưỡng cỡ chữ nhỏ thì bỏ chữ (như `none` trong `fanCanvas`).
- Vẽ theo `requestAnimationFrame`, chỉ vẽ lại khi kéo / phóng / dữ liệu đổi; kéo thả dùng bản chụp tạm (offscreen) khi cần.
- Bố cục tính **theo cửa sổ đã tải**, thêm nhánh mới thì chỉ tính lại phần thay đổi; vị trí nút đã có **không nhảy** khi tải
  thêm (neo theo người đang xem).
- Hit-test (bấm / rê chuột) dùng cùng chỉ mục không gian.

### 7b. Dùng lại cách vẽ cây 2D hiện tại (đã chốt 2026-12-11)
Cây 2D hiện tại dùng thư viện **`family-chart`** (d3, thẻ SVG / DOM, nạp lười), cấu hình trong `pages/clan/Tree.tsx`.
Điểm quan trọng: nó **đã vẽ theo cửa sổ**, không vẽ cả cây: `setAncestryDepth` / `setProgenyDepth` giới hạn số đời quanh người
làm tâm (mặc định 5 đời; họ 4–5 nghìn người vẫn chạy), bấm một thẻ → `updateMainId` đổi tâm. Đây đúng là cơ chế "tải lười
theo nhánh" cần cho cây cộng đồng, nên:

- **Vẽ cây cộng đồng bằng `family-chart`**, giữ nguyên giao diện thẻ, màu đường nối (con trai / con gái / hôn nhân), kiểu
  avatar, zoom, hướng dọc / ngang — người dùng thấy cùng một kiểu cây quen thuộc.
- **Dữ liệu**: viết `toF3(window)` trong thư mục riêng, đổi kết quả `community_window` (mục 7a) sang đúng dạng `F3Datum`
  (`id`, `data{gender, full name, birthday, death_year, is_living, generation, avatar…}`, `rels{parents, spouses, children}`)
  — **dùng lại kiểu `F3Datum`** và hàm dựng avatar theo giới của `familyChartAdapter.ts` (import một chiều, không sửa file cũ).
- **Tải lười gắn với đổi tâm**: bấm thẻ → gọi `community_window` quanh người đó (đã cache nếu từng xem) → `updateMainId`
  + `updateTree`. Thẻ ở biên cửa sổ có nút "+N" mở tiếp.
- **Giới hạn cứng số thẻ vẽ**: cửa sổ tối đa ~150–300 thẻ (family-chart là DOM / SVG, không cắt theo vùng nhìn); vượt thì
  tự rút số đời và hiện nút "+N" ở nhánh bị cắt. Đây là điểm khác với canvas: **DOM nặng hơn canvas khi nhiều thẻ**, nên
  cây lớn phải dựa vào cửa sổ chứ không dựa vào cắt vùng nhìn.
- **Không sửa `Tree.tsx`**: phần khởi tạo `family-chart` trong đó (~vài trăm dòng: thẻ, màu đường nối, zoom, hướng,
  khoảng cách) **sao chép có chủ ý** sang `src/features/community-tree/CommunityChart.tsx`. Sau khi bản cộng đồng ổn định,
  nếu muốn mới tách phần chung ra module dùng chung ở một đợt riêng có test, để hai bên cùng gọi.
- **Chế độ tổng quan nhiều nút** (xem cả nhánh lớn một lần): dùng cách vẽ canvas như biểu đồ quạt (`fanCanvas`: vẽ phần
  dùng, mất chữ khi nhỏ) — làm sau ở P5, không nằm trong P0.

**Kiểm tra bắt buộc trước khi mở thử**: dữ liệu giả ~100.000 – 500.000 người; đo thời gian mở trang, bộ nhớ, khung hình
khi kéo / phóng; đặt ngưỡng (vd ≥ 50 fps với ~2.000 nút trong khung, trang mở < 2 giây trên mạng thường).

### Các điểm kỹ thuật khác
- **Mọi thao tác ghi đi qua hàm RPC** (`security definer`) của khối `community_`, không cho client ghi thẳng vào bảng: một
  chỗ duy nhất kiểm hạn mức, ràng buộc toàn vẹn (mục 6), ghi lịch sử, kiểm quyền theo bậc. RLS chỉ cho phép ĐỌC.
- **Chống lạm dụng**: yêu cầu email đã xác minh; tài khoản mới có hạn mức thấp và chờ ≥24 giờ mới được thêm hàng loạt.
- Hạn mức ghi (mới / ngày) bằng bảng đếm như `community_submit_rate`; chặn trùng nội dung, chặn request quá lớn
  (tái dùng `spamGuard`).
- **Ổ đĩa**: server từng phải tắt nhận diện mặt vì thiếu chỗ lưu ảnh → cây cộng đồng chỉ nhận ảnh nén nhỏ
  (≤200 KB) hoặc **dán link** (Google Photos, Drive…); có trần ảnh mỗi tài khoản / ngày.
- Migration áp tay trên self-host (xem memory); backup trước khi áp.
- i18n (Lingui) và thành phần giao diện: dùng nền hiện có. Thông báo / SEO / trang công khai: **để sau**, nối qua lớp bọc
  mỏng khi cần, không sửa hệ thống cũ; trang công khai chỉ hiện người đã mất đủ điều kiện mục 5.
- **Quyền Điều hành** dùng lại phép kiểm admin hệ thống hiện có (chỉ ĐỌC, không sửa).

## 8. Giao diện: cảm giác "đăng bài, ai cũng bình luận"
- **Bảng hoạt động**: dòng thời gian "ai vừa thêm gì" (thêm người, ảnh, chuyện kể, sửa ngày), có lọc theo nhánh / theo người.
- **Bình luận dưới mỗi người**: ai cũng bình luận, trả lời, kèm nguồn; bình luận bị báo cáo thì ẩn như mọi nội dung.
- **Hồ sơ người đóng góp**: số đóng góp, bậc, đóng góp gần đây (không Like / Follow; thưởng bằng huy hiệu cảm ơn).
- **Báo cáo** ở mọi nội dung: lý do chọn sẵn (sai sự thật, người còn sống, xúc phạm, rác, trùng) + ghi chú.
- **Hàng chờ xử lý** cho người điều hành, sắp theo số báo cáo / mức nghiêm trọng.
- Bấm "Tham gia" có hướng dẫn 3 bước + bộ luật rút gọn; nút "Thêm người vào cây" nổi bật ở hồ sơ để mời đóng góp.

## 9. Lộ trình

| Giai đoạn | Nội dung | Ghi chú |
|---|---|---|
| **P0 Canvas tối thiểu** | bảng `community_*` riêng + RLS riêng; trang cây 2D (vẽ bằng family-chart, mục 7b) **có tải lười theo cửa sổ (mục 7a)** + thêm người (mục 3); hạn mức; ghi nhật ký; trang luật + bấm đồng ý | tách hẳn khỏi hệ thống cũ; **danh sách cho phép** (allowlist) tài khoản thử, tắt cờ là biến mất |
| **P1 Báo cáo** | nút báo cáo, ẩn tự động theo ngưỡng, hàng chờ điều hành, giới hạn tài khoản | bắt buộc xong trước khi mở công khai |
| **P2 Tín nhiệm** | các bậc, khoá dữ kiện, hạn mức theo bậc | |
| **P3 Hoạt động** | bảng hoạt động, bình luận, hồ sơ người đóng góp, thông báo | tạo cảm giác cộng đồng |
| **P4 Trùng & nối** | gợi ý trùng, gộp có hoàn tác, nối mảnh rời | khi đã có dữ liệu thật |
| **P4b Móc họ lịch sử** | nhập bản chụp khoá, so sánh + áp dụng cập nhật, bia tưởng niệm (mục 6b) | bắt đầu từ 1 họ (Trần), kiểm thử rồi mới thêm họ khác |
| **P5 Quy mô** | tinh chỉnh quy mô lớn (chỉ mục không gian, cache, thống kê); tải lười + chỉ vẽ phần thấy đã nằm ở P0 | đo với dữ liệu giả hàng trăm nghìn người trước khi mở công khai |

Mở thử **kín** (mời ~20–50 người) từ cuối P1, mở công khai sau P2.

## 10. Các câu đã chốt (theo đề xuất, 2026-12-11)
1. **Dữ liệu sẵn có không tự đổ vào cây chung, và P0–P5 không có đường nhập từ dòng họ** (vì hai bên tách riêng, mục 3).
   Họ lịch sử được móc vào ở P4b theo mục 6b (bản chụp khoá, chỉ đọc). Họ của người dùng: nếu cần, một tính năng riêng
   "đăng bản sao nhánh" do admin họ chủ động chọn, là **bản sao độc lập**, có hộp xác nhận, bỏ người còn sống.
2. **Ngưỡng ẩn tự động**: nội dung bị ≥3 báo cáo từ tài khoản bậc Thành viên trở lên (hoặc ≥5 từ bậc Mới) thì tự ẩn chờ
   xử lý; báo cáo "người còn sống" ẩn ngay từ báo cáo đầu. **Người Điều hành ban đầu**: admin hệ thống hiện tại.
3. **Mốc ~100 năm** cho người đã mất: dùng làm mặc định thận trọng; vẫn cần tra lại thông lệ và pháp luật trước khi mở
   công khai (việc còn lại, chưa xác minh).
4. **Phải có tài khoản** mới thêm / sửa được (khách chỉ xem), để truy trách nhiệm.
5. **Nguồn khuyến khích**, không bắt buộc; thiếu nguồn thì hiện nhãn "chưa kiểm chứng".
6. **Điều khoản + pháp lý**: soạn trang điều khoản + quy trình gỡ thông tin riêng cho cây cộng đồng trước khi mở công khai (việc còn
   lại). Cần rà các quy định bảo vệ dữ liệu cá nhân hiện hành của Việt Nam (vd Nghị định 13/2023/NĐ-CP — mình nhớ có
   nhưng chưa tra lại nội dung, phải kiểm chứng) vì cây chứa thông tin người thật.

## 11. Tham khảo: FamilySearch xử lý việc sửa dữ liệu người khác thế nào
(Theo hiểu biết chung, chưa tra lại tài liệu hiện hành; kiểm tra lại trước khi dùng làm căn cứ.)
- Là **một cây chung**, người dùng đã đăng ký phần lớn **sửa được dữ liệu người đã mất do người khác nhập**; không có "chủ
  cây".
- Mọi thay đổi ghi **lịch sử** (ai, lúc nào, giá trị cũ / mới), thường yêu cầu **lý do** ngắn khi sửa, có thể **khôi phục**.
- Mỗi người có **thảo luận (discussion)** và **nguồn đính kèm**; người dùng có thể **theo dõi (watch)** một người để nhận
  thông báo khi có sửa.
- Có **gộp bản ghi trùng** và **tách lại**; người còn sống chỉ người nhập thấy; một số bản ghi bị **hạn chế sửa**.
- Tranh chấp giải quyết chủ yếu bằng thảo luận + lịch sử + nguồn, không có một người duyệt trước.

→ Hướng của plan này gần giống, thêm: **hạn mức và bậc tín nhiệm** (chống phá), **báo cáo + ẩn tự động**, và **khoá dữ kiện
có nguồn**.
