-- Mỗi dòng họ chọn số đời hiển thị MẶC ĐỊNH khi mở trang Cây gia phả (quanh người làm tâm).
-- 0 = hiện tất cả; còn lại là số đời (3, 4, 5, 8). Người xem vẫn tự đổi bằng ô "Số đời" trên cây
-- (?depth= trên URL ghi đè mặc định này).
alter table public.clans
  add column if not exists tree_default_depth smallint not null default 8
  check (tree_default_depth in (0, 3, 4, 5, 8));
