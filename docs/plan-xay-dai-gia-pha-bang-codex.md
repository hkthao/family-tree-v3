# Kế hoạch: dựng Đại gia phả bằng Codex (bắt đầu từ Lạc Long Quân – Âu Cơ)

Trạng thái: **kế hoạch, chưa chạy** (12/12/2026). Hạ tầng đã sẵn: Đại gia phả đã deploy cho admin hệ thống; bộ công cụ MCP `admin_dgp_*`
(15 tool) đã deploy; prod chưa có người gốc nên cây đang hiện nút "Gốc chung" ảo. Xem thiết kế ở `docs/plan-cay-cong-dong.md` (mục 6b, 6c)
và cách dùng MCP ở `docs/mcp-ket-noi-ai.md`.

## 1. Câu hỏi đã nêu: có nên gắn luôn các đời Thuỷ tổ của từng dòng họ (Lý, Trần, …) rồi để người dùng mở rộng ra?

**Có, nhưng gắn theo từng tầng và KHÔNG ép nối cha–con giữa các dòng không có quan hệ.** Đề xuất:

| Tầng | Nội dung | Cách nối |
|---|---|---|
| 0 | Gốc: **Lạc Long Quân ⚭ Âu Cơ** (và Kinh Dương Vương ở trên) | Người gốc của cây (`admin_dgp_set_root`) |
| 1 | **Họ Hồng Bàng**: các đời Hùng Vương và các con (truyền thuyết) | Con cháu thật của cặp gốc, mọi quan hệ ghi "truyền thuyết" trong nguồn |
| 2 | **Các triều / dòng họ lịch sử đã có sẵn trên app** (Thục, Triệu, Trưng, Khúc, Ngô, Đinh, Tiền Lê, Lý, Trần, Hồ, Hậu Lê, Mạc, Tây Sơn, Trịnh, Nguyễn…) | Mỗi dòng là **một nhánh riêng**, treo dưới cặp gốc bằng nét đứt ("chưa nối được"). Chỉ nối nhau bằng **hôn nhân có nguồn** |
| 3 | **Thuỷ tổ họ** (Trần Kinh, Lê Hối, Nguyễn Bặc, Trịnh Kiểm…) — chỉ những người **đã có trong dòng họ lịch sử** và có nguồn | Là đầu nhánh / thành phần của tầng 2, không tạo nhân vật mới |
| 4 | **Người dùng** thêm nhánh của mình | Tự do dưới gốc; muốn nối vào cây lịch sử thì **đề xuất nối kèm nguồn** |

Lý do không gắn kiểu "Thuỷ tổ họ Trần là cha của mọi người họ Trần":
- Cùng một họ **không có nghĩa cùng một tổ**: họ Nguyễn có hàng triệu người từ rất nhiều gốc khác nhau. Cây chỉ nên nối khi có nguồn.
- Các triều đại **không nối được cha–con** với nhau (Triệu Đà không là hậu duệ Hùng Vương, Trần Kinh gốc Phúc Kiến không là hậu duệ vua Lý). Ép nối là bịa sử và làm trái luật số 1 của Đại gia phả ("không bịa quan hệ, không tự nhận dòng dõi để nổi").
- Khoảng cách 20–30 đời không có tài liệu: người dùng sẽ phải bịa các đời giữa. Thay vào đó cho phép **nút "Chưa rõ" làm cầu nối** (đã có ở form thêm người) và ghi rõ là chưa kiểm chứng.

Rủi ro riêng cần chặn trước khi mở cho mọi người (xem mục 7): người dùng thêm "con" dưới một vị vua để nhận dòng dõi.

## 2. Nguyên tắc dữ liệu (kế thừa `docs/plan-gia-pha-vua-chua.md`)

- **Mỗi người phải có `source`** (sách, quyển, kỷ/trang). Không nguồn thì không nhập. Wikipedia chỉ để đối chiếu, không đủ để nhập.
- **Truyền thuyết ghi rõ** trong `source` ("truyền thuyết", tên sách: *Lĩnh Nam chích quái*, *Đại Việt sử ký toàn thư – Ngoại kỷ*…). Tên húy/danh sách các đời Hùng Vương mà nguồn không có thì ghi "Hùng Vương đời N (khuyết tên)" và đánh dấu.
- **Chỉ người đã mất.** Không nhập người còn sống.
- **Năm TCN không lưu được** (cột năm 1–2100): để trống năm, ghi niên đại vào `source` ("ước 2879 TCN", "ở ngôi 257–208 TCN").
- **Dị bản**: nguồn mâu thuẫn thì ghi cả hai trong `source`, không tự chọn.
- **Trung lập chính trị**: tên triều theo cách app đang dùng (Nhà Mạc, Nhà Tây Sơn…).
- **Không bịa liên kết giữa các dòng không liên quan.** Triệu Đà ↔ Hùng Vương chỉ qua truyền thuyết Mỵ Châu ⚭ Trọng Thủy (vợ chồng, ghi "truyền thuyết"), không cha–con.

## 3. Các việc theo giai đoạn

Quy ước **khoá (`key`)** cho `admin_dgp_upsert`, ổn định để chạy lại không nhân đôi:
`<nhóm>.<slug-tên>` ví dụ `hb.lac-long-quan`, `hb.hung-vuong-01`, `thuc.an-duong-vuong`, `tran.tran-canh`. Một khoá một người, không đổi khoá sau khi đã nạp.

### Giai đoạn 0 — chuẩn bị (không ghi dữ liệu)
1. Cấu hình Codex gọi được các tool mới: trong `~/.codex/config.toml` thêm `[mcp_servers.dong-ho-viet-admin.tools.<tool>] approval_mode = "approve"` cho `admin_dgp_overview`, `admin_dgp_search`, `admin_dgp_tree`, `admin_dgp_upsert`, `admin_dgp_edit`, `admin_dgp_link`, `admin_dgp_set_root`, `admin_dgp_lock`, `admin_dgp_import_clan`, `admin_dgp_sync_clan` (xoá / gỡ nối / gộp để mặc định hỏi, vì cần `confirm`).
2. Chạy `admin_dgp_overview` để xác nhận kết nối và thấy "chưa đặt người gốc".
3. Chốt nơi để dữ liệu soạn thảo: repo `family-tree-data` (không đưa dữ liệu vào repo code), thư mục `dai-gia-pha/`.

### Giai đoạn 1 — dựng gốc và Hồng Bàng (truyền thuyết)
- Nguồn: *Đại Việt sử ký toàn thư* (Ngoại kỷ, Kỷ Hồng Bàng thị), *Lĩnh Nam chích quái*, họ Hồng Bàng đã có trên app (9 người, có bio và nguồn — đọc bằng `get_person` làm nền).
- Việc làm: `hb.kinh-duong-vuong` → `hb.lac-long-quan` ⚭ `hb.au-co` → `hb.hung-vuong-01` và các con (Lang Liêu, Tiên Dung ⚭ Chử Đồng Tử, Mị Nương ⚭ Sơn Tinh…). Các đời Hùng Vương sau theo Toàn thư (18 đời) nếu nguồn có, không có tên thì ghi "(khuyết tên)".
- Sau khi nạp: `admin_dgp_set_root` (người gốc = Lạc Long Quân), `admin_dgp_lock` các nút đã có nguồn.

### Giai đoạn 2 — đưa các triều lịch sử vào làm nhánh riêng
- Dùng **`admin_dgp_import_clan`** cho từng dòng họ lịch sử công khai đã có trên app: được sao chép với id mới, **giữ liên kết với danh bạ dòng họ gốc** (cập nhật mỗi đêm), có sẵn nguồn trích dẫn. Thứ tự gợi ý: Thục → Triệu → Trưng → Khúc → Ngô → Đinh → Tiền Lê → Lý → Trần → Hồ → Hậu Lê → Mạc → Tây Sơn → Trịnh → Nguyễn (khoảng 1.100 người).
- Mỗi lần nhập một dòng họ → `admin_dgp_tree` kiểm tra → chuyển sang dòng kế. Dòng nào chưa công khai hoặc chưa bật hiện cây thì báo lại, không tự đổi.
- Chưa nối cha–con giữa các triều; mỗi triều tự động hiện thành nhánh nét đứt dưới cặp gốc.

### Giai đoạn 3 — nối các triều bằng hôn nhân có nguồn
Codex **xác minh từng cặp từ nguồn** rồi nối bằng `admin_dgp_link` (`kind=spouse`) hoặc khai `spouses` trong `admin_dgp_upsert`. Ứng viên (Codex phải xác minh và ghi nguồn trước, cái nào không xác minh được thì bỏ):
- Mỵ Châu ⚭ Trọng Thủy (Thục – Triệu; **truyền thuyết**, ghi rõ). Trọng Thủy chưa có trong dữ liệu: cần thêm, là con Triệu Đà theo truyền thuyết (đây là lớp truyền thuyết, **không** nối cha–con vào Triệu Đà trừ khi nguồn phân định).
- Lý Chiêu Hoàng ⚭ Trần Cảnh (Lý – Trần).
- Trịnh Thị Ngọc Tú (con Trịnh Tùng) ⚭ Nguyễn Phúc Nguyên (Trịnh – Nguyễn).
- Lê Ngọc Hân ⚭ Nguyễn Huệ (Hậu Lê – Tây Sơn).
- Các cặp khác Codex tự tìm trong dữ liệu 15 dòng họ (Trần – Hồ, Lê – Trịnh, Lê – Mạc…) và **liệt kê để duyệt**, không tự nối.

### Giai đoạn 4 — bổ sung "xương sống" thuỷ tổ họ (tầng 3)
Chỉ với những họ **đã có trong các triều ở giai đoạn 2** và có nguồn: Trần Kinh, Lê Hối (tổ Lê Lợi), Nguyễn Bặc/Nguyễn Kim, Trịnh Kiểm… Tạo thêm các đời tổ tiên của người sáng lập triều nếu sử chép (Toàn thư, thế phả) bằng `admin_dgp_upsert`, nối cha–con với **đời đầu của triều đã nhập**. Không tạo "Thuỷ tổ họ X" chung chung.

### Giai đoạn 5 — kiểm tra, mở cho người dùng
- Rà `admin_dgp_queue`, nút chưa nguồn (`⚠chưa nguồn` trong `admin_dgp_tree`), nhánh mồ côi, quan hệ sai giới tính / tuổi.
- Thêm vào `admin_dgp_overview` bản tóm tắt số người theo triều (nếu cần).
- Đổi `DAI_GIA_PHA_OPEN` thành `true` (`src/lib/daiGiaPhaAccess.ts`) khi xong, và quyết định bỏ danh sách thử kín (xem mục 7).

## 4. Cách làm việc với Codex (theo nếp các đợt gia phả lịch sử trước)

1. **Soạn → duyệt → áp.** Codex `exec` soạn `dai-gia-pha/<nhóm>_proposal.json` (danh sách nút theo đúng schema `admin_dgp_upsert`: `key, name, gender, birth_year, death_year, birth_place, source, father, mother, spouses`) kèm file `unresolved` ghi các chỗ lệch nguồn. Claude (hoặc bạn) duyệt. Chỉ sau khi duyệt mới áp.
2. **Áp theo lô nhỏ** (khoảng 40–100 nút một lần; tối đa 500). `admin_dgp_upsert` chạy lại an toàn (cùng khoá thì cập nhật). Mỗi lô: áp → `admin_dgp_tree` kiểm tra → ghi worklog.
3. **Sau mỗi lô kiểm tra**: lỗi báo theo nút (sai giới tính cha/mẹ, vòng, cha sinh sau con) phải xử lý trước lô sau.
4. **Worklog + handoff** ở `family-tree-data/dai-gia-pha/worklog/` (nhóm đã nạp, khoá nào, nguồn nào, mục chưa xác minh).
5. **Lệnh mẫu** (như các đợt trước): `codex exec -s workspace-write --add-dir <thư-mục> -C <thư-mục> --skip-git-repo-check -o final.txt - < prompt.md`.
6. **Mô tả công việc cho Codex (brief chung)**: dựng Đại gia phả bằng MCP `dong-ho-viet-admin`; mọi người có `source`; truyền thuyết ghi rõ; không bịa liên kết; không người sống; năm TCN để trống và ghi vào nguồn; hỏi lại khi nguồn lệch.
7. **Hoàn tác**: sai một nút thì `admin_dgp_edit`; sai một liên kết thì `admin_dgp_unlink` (cần `confirm`); xoá một người `admin_dgp_delete` (cần `confirm`, refuse nếu còn con trừ khi `detach`). Có sao lưu DB prod trước giai đoạn 2 (nhập hàng loạt).

## 5. Gợi ý bổ sung để xây cây này (không bắt buộc, theo thứ tự đáng làm)

1. **Nhóm "Các nhánh" theo họ**: tự gom các đầu nhánh theo họ (từ tên, ví dụ "Trần", "Lý") để người dùng thấy ngay cụm — không tạo "Thuỷ tổ họ" giả. Chỉ là cách hiển thị.
2. **Gắn nhãn mức tin cậy**: chip "truyền thuyết / một nguồn / nhiều nguồn / có tranh cãi" trên thẻ và hồ sơ (hiện mới có "chưa kiểm chứng"). Dùng `source` có cấu trúc.
3. **Dòng thời gian của cây**: sắp các nhánh theo thời đại (năm trên chip) để cây đọc như một bức tranh lịch sử.
4. **Cầu nối "Chưa rõ"**: hướng dẫn người dùng nối nhánh của họ về triều lịch sử bằng một chuỗi nút "Chưa rõ" thay vì bịa tên; tách riêng "dòng dõi chưa kiểm chứng".
5. **Trang giới thiệu / SEO** cho từng triều (lấy từ dòng họ gốc) để kéo người vào và gắn nhánh của mình.
6. **Số liệu đo**: có bao nhiêu người dùng thêm nhánh, bao nhiêu nối được về cây lịch sử, bao nhiêu đề xuất nối bị từ chối (đo để biết có cần siết luật).

## 6. Rủi ro

| Rủi ro | Cách giảm |
|---|---|
| Codex bịa quan hệ hoặc năm | Bắt buộc nguồn, duyệt trước khi áp, lô nhỏ, ghi `unresolved` |
| Nhập trùng khi chạy lại | Khoá `key` ổn định; `import_clan` chỉ thêm người mới |
| Người dùng nhận bừa dòng dõi vua | Xem mục 7 (chặn thêm con dưới người đã khoá) |
| Tên triều gây tranh luận chính trị | Dùng tên trung tính của app |
| Lỡ tay làm hỏng cây | Sao lưu DB trước giai đoạn 2; mọi thao tác phá có `confirm` và nhật ký `mcp_admin_log` |

## 7. Việc cần chốt trước khi mở cho mọi người (chưa làm)

1. **Chặn người dùng thêm "con" dưới người đã khoá** (nhân vật lịch sử): hiện server cho thêm con cháu dưới bản khoá. Đề xuất: chỉ admin / bậc Tin cậy trở lên thêm trực tiếp dưới nhân vật đã khoá; người thường dùng **đề xuất nối kèm nguồn**. Cần migration + test.
2. **Bỏ danh sách thử kín** (cho mọi tài khoản thêm sửa được) hay giữ cho tới khi có đủ người điều hành.
3. **Bản tiếng Anh** của giao diện mới.
4. **Luật sư xem lại** mục Đại gia phả trong chính sách và điều khoản.
