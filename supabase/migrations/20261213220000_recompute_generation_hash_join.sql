-- Tính lại đời ngay sau khi nhập hàng loạt: các dòng vừa chèn chưa có thống kê, planner tưởng dòng họ chỉ
-- có vài người nên nối lồng từng dòng (nested loop) — 3000 người chạy quá 60 giây, vượt statement_timeout.
-- Hàm này luôn quét cả dòng họ nên nối băm (hash join) mới đúng; tắt nested loop riêng trong hàm.
-- Lưu ý: `create or replace` hàm này về sau phải giữ lại mệnh đề SET này.
alter function public.recompute_generation_for_clan(uuid) set enable_nestloop = off;
