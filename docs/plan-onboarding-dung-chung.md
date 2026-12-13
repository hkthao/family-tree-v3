# Kế hoạch: Onboarding dùng chung (theo từng bước) + luồng đầu tiên cho Đại gia phả

Chốt (13/12/2026): **lưu trạng thái bằng localStorage** (cả khách lẫn người đăng nhập). Sau này đổi sang lưu theo tài khoản chỉ cần thay `OnboardingStore`, không sửa luồng nào.

## Mục tiêu
1. Một **khung onboarding dùng lại được**: chức năng nào về sau cần hướng dẫn từng bước chỉ viết một file cấu hình luồng.
2. Luồng đầu tiên: **Đại gia phả** — hỏi 1 câu "Bạn muốn làm gì?" rồi dẫn người dùng (không rành công nghệ, 50–80 tuổi vẫn dùng được) tới đúng chỗ, thay vì ném thẳng vào cây hàng nghìn ô.

## A. Khung dùng chung
Thư mục:
- `src/lib/onboarding/types.ts` — `OnboardingFlow { id, version, steps: Step[] }`; `Step` có `id`, `title`, `body?`, `kind` (`"choice" | "info" | "custom"`), `next(answer, ctx)` trả id bước kế hoặc `{ done: Action }`. `Action` là điều hướng (`{ to: string }`) hoặc hàm. Tối đa 4 bước mỗi nhánh.
- `src/lib/onboarding/store.ts` — `interface OnboardingStore { get(flowId): State | null; set(flowId, state): void; reset(flowId): void }` và `localStorageStore` (khoá `onboarding:<flowId>`; bọc try/catch như `TreeGuide`; State = `{ version, status: "done" | "skipped", at }`). Nâng `version` của luồng → hiện lại cho người cũ.
- `src/lib/onboarding/useOnboarding.ts` — `useOnboarding(flow, { store? })` → `{ open, start, close, skip, finish, reset, shouldAutoOpen }`. `shouldAutoOpen` = chưa có state hoặc state.version < flow.version.
- `src/components/onboarding/OnboardingFlow.tsx` — khung giao diện: ngăn kéo/hộp thoại toàn màn hình trên điện thoại, thanh chấm tiến độ, nút **Quay lại / Bỏ qua / Tiếp**, nút lớn (cao ≥ 48px), chữ ≥ 16px, hợp theme tối, đóng được bằng Esc, focus trap, `aria-*` đầy đủ.
- `src/components/onboarding/steps/` — khối bước dùng lại: `ChoiceStep` (các thẻ lựa chọn lớn có icon + một dòng mô tả), `InfoStep` (văn bản + tuỳ chọn ảnh/icon), `PersonSearchStep` (ô tìm + danh sách kết quả, nhận hàm tìm bằng props), `SelectStep` (danh sách chọn có lọc, dùng `FilterableSelect` có sẵn).
- `src/components/onboarding/ReplayLink.tsx` — mục/nút "Xem lại hướng dẫn" gọi `start()` từ bất kỳ chỗ nào.
- Đo lường: mỗi lần mở/bước/hoàn thành/bỏ qua gọi `track("onboarding_<flowId>_<event>", { step })` (hàm `track` đã có trong app).
- Test (vitest): store (đọc/ghi/phiên bản/localStorage lỗi), hook (auto-open, bỏ qua, hoàn thành, version tăng), luồng mẫu (nhánh đúng), khối bước (render + bàn phím).
- KHÔNG đụng `TreeGuide` (hướng dẫn tại chỗ trên biểu đồ vẫn giữ).

## B. Luồng "Đại gia phả" (`src/features/community-tree/onboarding.ts`)
Bước 1 — "Bạn muốn làm gì hôm nay?" (5 thẻ lớn):
1. **Tôi đã có dòng họ trong app** → `SelectStep` chọn một dòng họ của mình (danh sách `FilterableSelect`, dùng dữ liệu như `ImportClanPanel`) → nút **"Thêm vào Đại gia phả"** (gọi `importClan`) → điều hướng `?xem=nhanh`. Người chưa đăng nhập: bước này hiện lời mời đăng nhập thay vì danh sách.
2. **Tìm người thân / cụ tổ** → `PersonSearchStep` (dùng `searchPeople`) → chọn kết quả → `go({ p: id, xem: "cay" })`.
3. **Tìm theo họ và quê gốc** → hai ô (họ, quê) → `?xem=danhba&q=<họ> <quê>` (v1 dùng tìm kiếm theo từ khoá có sẵn; ghi rõ giới hạn trong lời nhắc nếu không khớp).
4. **Chỉ muốn xem lịch sử** → đi thẳng cây theo thời đại (`?xem=cay`), không thêm bước.
5. **Tôi muốn góp thông tin** → `InfoStep` 1 màn giải thích ngắn (chỉ thêm người có nguồn; người còn sống chỉ người nhà thấy) → nếu đã đăng nhập: `?xem=cay` mở sẵn nút Thêm; nếu chưa: mời đăng nhập.
Quy ước chữ: tiếng Việt đời thường, KHÔNG dùng thuật ngữ khó ("thuỷ tổ", "nhánh độc lập") ở thẻ lựa chọn; câu ngắn, ấm áp.
Điểm vào: tự mở lần đầu ở `/dai-gia-pha` khi chưa chọn người (`p` trống) và `xem` là cây; thêm mục **"Xem lại hướng dẫn"** trong nhóm menu Đại gia phả (`src/lib/navModel.tsx`) và nút "?" ở đầu trang.
Chú ý cổng `DAI_GIA_PHA_OPEN` (hiện chỉ admin thấy): luồng chỉ chạy khi trang Đại gia phả hiển thị.

## Ràng buộc chung khi làm
- Chỉ làm local, không push/deploy/ghi DB; mỗi phần (A, B) một commit, `tsc` + `vitest` xanh (test cần Supabase local / `functions serve` có thể đỏ sẵn).
- Theo design doc, theme sáng + tối, chụp màn hình kiểm tra (điện thoại 390px và máy tính) bằng playwright như script đã dùng.
- Không thêm thư viện mới nếu không bắt buộc.
