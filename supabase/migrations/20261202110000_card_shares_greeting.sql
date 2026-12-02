-- Thiệp chúc Tết gửi cho một người: dùng lại card_shares (ảnh + link /khoe/:token), thêm thông tin người nhận / người gửi / lời chúc
-- để trang nhận thiệp hiện "Thiệp chúc Tết gửi <người nhận>" và người gửi xem lại mình đã gửi cho ai.
--   kind = 'khoe'     : thiệp khoe thường (như trước)
--   kind = 'greeting' : thiệp chúc gửi một người
-- Link riêng cho từng thiệp (token khó đoán), không liệt kê công khai; RLS giữ nguyên (chỉ người tạo / người sửa được dòng họ đọc bảng).
alter table public.card_shares
  add column if not exists kind text not null default 'khoe' check (kind in ('khoe', 'greeting')),
  add column if not exists to_person_id uuid references public.persons(id) on delete set null,
  add column if not exists to_name text,
  add column if not exists from_name text,
  add column if not exists message text;

create index if not exists card_shares_sent_idx
  on public.card_shares (created_by, clan_id, created_at desc)
  where kind = 'greeting';
