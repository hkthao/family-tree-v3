# Plan: Redis cache cho app

Trạng thái: **đã chốt nơi đặt + thứ tự làm** (2026-11-25): Redis đặt ở **DB host** (128 MB, nội bộ docker), làm theo khuyến nghị — đo trước (bước 0), vòng 1 = A + C. Đã chốt cả 4 câu hỏi mục 8 (OG trễ 15 phút được; Redis sẽ mở rộng cho việc khác nên bật persistence). Chưa có code.

## 1. Mục tiêu và nhận định thẳng

Redis chỉ đáng làm nếu có **một nút thắt đo được** mà nó gỡ. Hiện chưa có số đo nào cho thấy cache là nút thắt, nên plan này bắt đầu bằng **đo**, rồi mới dựng.

Cái Redis **không** thay được: cache phía trình duyệt. React Query (staleTime 4h) + IndexedDB persist (`src/lib/queryClient.ts`) đã lo việc "mở lại app là thấy dữ liệu ngay" và nằm ở máy người dùng, không tốn server. Redis chỉ có ý nghĩa ở **tầng server dùng chung** cho nhiều người / nhiều lượt gọi ẩn danh.

Ràng buộc hạ tầng: DB host là self-host Supabase trên 1 VPS nhỏ (xem `docs/plan-may-chu-xuat-so.md`: 1 vCPU / 2 GB RAM). Thêm một dịch vụ chạy nền là thêm RAM, thêm thứ phải vá và theo dõi. Redis phải **nhỏ (≤ 128 MB), không bắt buộc** (mất Redis thì app vẫn chạy, chỉ chậm hơn).

## 2. Ứng viên dùng Redis (xếp theo giá trị / rủi ro)

| # | Chỗ | Hiện trạng | Redis giúp gì | Giá trị |
|---|---|---|---|---|
| A | Rate limit `share-view` (+ `og-*`, `community-submit`, `submit-contribution`) | Bảng `share_view_rate`: **mỗi request** = 1 SELECT + 1 UPDATE/INSERT vào Postgres, thỉnh thoảng gọi `prune_share_view_rate` (`share-view/index.ts` ~131-165) | `INCR` + `EXPIRE` nguyên tử, không ghi DB, không cần dọn bảng | **Cao** — ghi DB theo từng lượt xem ẩn danh, đúng loại tải bot quét tạo ra |
| B | Cache phản hồi `share-view` (cây, `part=`, trang dòng họ) | Mỗi lượt: dựng lại persons/families, che người còn sống, ký lại URL ảnh (`createSignedUrls`, 3600 s) | Lưu JSON đã che + đã ký theo `(token, part, version)`, TTL < hạn URL ký | **Cao nếu** trang dòng họ có lượt truy cập thật (cần đo) |
| C | `og-post` / `og-khoe` / `sitemap` | Trình quét MXH gọi lặp lại một link; sitemap dựng lại mỗi lần (chỉ có `Cache-Control: max-age=3600` ở trình duyệt/CDN) | Cache HTML/XML theo khoá, TTL 10-60 phút | Trung bình |
| D | Bộ đếm trần ngày trong `spamGuard.ts` | Đếm bằng truy vấn `count` vào bảng đóng góp | Bộ đếm Redis theo link / theo họ | Thấp — lượng nhỏ, truy vấn hiện đủ |
| E | Cache URL ảnh ký | `bcdad33` đã cache dài hạn phía client | Không cần | Bỏ |

**Đề xuất phạm vi vòng 1: A + C.** B làm ở vòng 2 **chỉ khi số đo cho thấy cần**. D, E không làm.

## 3. Bước 0 — Đo trước (bắt buộc, ~nửa ngày)

Không dựng gì trước khi có số:

1. Đếm số request/ngày vào `share-view`, `og-post`, `og-khoe`, `sitemap` (log Kong / `query_logs` / Umami).
2. Đo thời gian trả lời trung bình và p95 của `share-view` theo từng `part`; phần nào chiếm thời gian (truy vấn DB vs ký URL).
3. Đếm số hàng ghi vào `share_view_rate` mỗi giờ + kích thước bảng + tác động lên `pg_stat` (autovacuum, bloat).
4. Xem load/RAM còn trống của DB host.

**Cổng quyết định:** nếu (1) < vài nghìn lượt/ngày **và** (3) không gây áp lực → dừng, ghi lại "chưa cần Redis", giữ nguyên bảng Postgres. Cái có thể làm rẻ hơn thay thế: `Cache-Control` + nginx `proxy_cache` cho `og-*` / `sitemap` (không thêm dịch vụ nào).

### Kết quả bước 0 (đo 2026-11-25, chỉ đọc)

- DB host: 4 GB RAM (khả dụng ~2,2 GB, swap dùng 0,66 GB), 1 vCPU, load ~0,5. Đủ chỗ cho Redis 128 MB.
- Kong 24 giờ qua: `share-view` 524 lượt (~0,4/phút), `og-post` 29, `og-khoe` 4, `sitemap` 4, `community-submit` 3, `submit-contribution` 3, `calendar-feed` 6.
- `share_view_rate`: 6 hàng, 96 kB, `n_dead_tup` = 0; autovacuum chạy bình thường.
- **Kết luận: tải hiện tại quá thấp, chưa có nút thắt cache.** Theo cổng quyết định ở trên, chưa cần Redis lúc này. Chưa đo p95 vì log Kong không ghi thời gian xử lý từng function.

## 4. Kiến trúc đề xuất

- **Một container Redis** trong stack Supabase self-host (`/root/supabase/docker-compose.override.yml`, cùng chỗ đã chứa cấu hình SMTP), nối network nội bộ `root_default` — **không publish port ra host**, không mở firewall. Edge function gọi qua tên service.
- Cấu hình: `maxmemory 128mb` (nâng lên khi có thêm việc khác), `maxmemory-policy volatile-lru` (chỉ đuổi khoá **có TTL**, nên khoá không TTL như hàng đợi/khoá cron không bị đuổi), **bật persistence** `appendonly yes` + `appendfsync everysec` với volume riêng, vì sau này Redis còn dùng cho việc khác (hàng đợi, khoá chống chạy trùng). Mọi khoá cache **bắt buộc có TTL**; khoá không TTL chỉ dành cho hàng đợi/khoá, tên theo mục đích (`ft:v1:q:*`, `ft:v1:lock:*`). Cache vẫn coi là mất được: code không được phụ thuộc vào việc khoá cache còn tồn tại. Có `requirepass` (secret qua env của edge-functions, **không** commit; theo `feedback_no_infra_in_repo`: placeholder trong repo).
- **Client trong edge function:** thêm module `supabase/functions/_shared/cache.ts` bọc Redis (`npm:ioredis` hoặc `jsr`/`npm:redis` — chọn bản chạy được trong Edge Runtime self-host, thử trước). Giao diện nhỏ:
  - `cacheGet<T>(key)`, `cacheSet(key, value, ttlSec)`, `cacheIncr(key, ttlSec)`.
  - **Fail-open:** mọi lỗi Redis (timeout 200 ms, mất kết nối) → coi như cache miss / rate limit cho qua, ghi `console.error`, **không** làm hỏng request.
  - Bật/tắt bằng env `REDIS_URL` — không đặt thì module là no-op (dev local và test không cần Redis).
- **Đặt tên khoá:** `ft:v1:<mục>:<...>` (có tiền tố phiên bản để bust hàng loạt khi đổi định dạng).

## 5. Thiết kế từng phần

### A. Rate limit

- Khoá `ft:v1:rl:<scope>:<ip>:<phút>`; `INCR` rồi `EXPIRE 120` khi giá trị = 1. So với `RATE_PER_MINUTE` / `RATE_PER_MINUTE_PARTS` hiện có; giữ nguyên logic `SHARED_BUCKET_FACTOR` và `isPrivateIp`.
- Chuyển lần lượt: `share-view` trước (nhiều lượt nhất), rồi `community-submit` / `submit-contribution`.
- Khi Redis lỗi: **fail-open** cho `share-view` (đọc, dữ liệu đã che); **fail về bảng Postgres cũ** cho các hàm ghi (đường dẫn spam nhạy hơn). Giữ bảng `share_view_rate` + RPC cũ làm đường lùi, **không DROP** ở vòng này.

### C. Cache HTML/XML

- `og-post`, `og-khoe`: khoá theo `(token|clan, id)`, TTL 15 phút. Cổng kiểm tra quyền (link còn hiệu lực, mục Bảng tin bật, bài đã đăng) vẫn chạy **trước** khi trả cache, hoặc TTL đủ ngắn — chốt ở mục 8 (thu hồi link / ẩn bài phải có hiệu lực ngay là yêu cầu bảo mật, xem `docs/og-post-nginx.md`: "Mọi lỗi đều trả 404 trơn").
- `sitemap`: khoá cố định, TTL 1 giờ.

### B. (Vòng 2, nếu cần) Cache `share-view`

- Khoá `(link_id, part, params, clans.data_version)`: **`data_version` đã có sẵn** (DB trigger tăng khi dữ liệu họ đổi) nên tự vô hiệu khi sửa dữ liệu, không cần xoá tay.
- TTL ≤ 30 phút (URL ký sống 1 giờ; cùng lý do `SIGNED_URL_STALE_MS` ở `queryClient.ts`) — trả cache cũ hơn thì ảnh lỗi `exp claim timestamp check failed`.
- Cache **sau khi đã che** dữ liệu người còn sống; không bao giờ cache bản chưa che. Khoá phải gồm mọi thứ làm đổi nội dung theo người xem (scope link, `share_sections`, `root_person_id`, cờ ẩn ảnh).
- Thu hồi / hết hạn / tạm dừng link phải kiểm tra **ngoài** cache (1 truy vấn nhẹ theo token) rồi mới trả cache.

## 6. Triển khai và vận hành

- Thêm container Redis là thao tác **tay trên DB host** (giống migration và function: `deploy-vps.yml` không đụng tới stack Supabase). Ghi các bước vào `docs/` (không kèm IP/hostname thật).
- Biến `REDIS_URL` thêm vào env của `supabase-edge-functions`, restart container; verify bằng JWT anon như quy trình deploy function đã có.
- Theo dõi: `INFO memory`, `evicted_keys`, `keyspace_hits/misses`; chỉ cần kiểm tay vài lần đầu, chưa cần dashboard.
- Theo `feedback_test_local_before_deploy`: code xong dừng ở local, user test xong mới deploy prod.

## 7. Kiểm thử

- Test đơn vị cho `_shared/cache.ts` với Redis giả (map trong bộ nhớ) + nhánh no-op khi không có `REDIS_URL` + nhánh fail-open.
- Test rate limit: vượt ngưỡng trả 429, sang phút mới được reset, `isPrivateIp` giữ hành vi cũ.
- Test (C): thu hồi link → og trả 404 ngay, không phục vụ bản cache.
- Chạy `noInfraSecrets` để chắc không lộ host/mật khẩu.
- Thử local bằng Redis docker, tải thử so trước/sau (số ghi vào Postgres, p95).

## 8. Câu hỏi mở

1. ~~Số đo bước 0~~ — **chốt: đo trước**, rồi mới quyết định phạm vi.
2. ~~Nơi đặt~~ — **chốt: DB host**, giới hạn 128 MB, không publish port. Lý do: mọi chỗ dùng Redis là edge function chạy ở DB host; đặt ở app host phải đi qua Internet (cần firewall + TLS/tunnel, thêm độ trễ mỗi lệnh). Kiểm RAM thật của DB host ở bước 0.
3. ~~OG cache~~ — **chốt: chấp nhận trễ tối đa 15 phút** khi thu hồi link / ẩn bài; TTL 15 phút, không kiểm tra quyền mỗi lượt. (Link thu hồi vẫn bị chặn ngay ở `share-view` thật; chỉ trang xem trước MXH trễ.)
4. ~~Mở rộng~~ — **chốt: sẽ dùng cho việc khác sau này** → bật persistence AOF từ đầu, `volatile-lru`, đặt tên khoá theo mục đích (xem mục 4). Chưa lên plan cho từng việc đó.

## 9. Việc làm theo thứ tự

1. Bước 0: đo (mục 3) → quyết định có tiếp tục không.
2. Thử client Redis chạy trong Edge Runtime self-host (nhỏ, dùng function thử).
3. `_shared/cache.ts` + test.
4. Chuyển rate limit `share-view` (A).
5. Cache `og-*` + `sitemap` (C).
6. Đo lại; chỉ khi cần mới làm (B).
7. Dựng Redis trên prod + deploy theo quy trình tay, sau khi user test local.
