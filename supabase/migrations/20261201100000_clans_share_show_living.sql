-- Cho link chia sẻ (và trang dòng họ) xem thêm thông tin NGƯỜI CÒN SỐNG (ngày sinh; ảnh vẫn theo hide_photos_in_share).
-- Mặc định TẮT: người sống chỉ hiện tên + đời như trước. Quản trị dòng họ bật khi cả họ đồng ý.
alter table public.clans
  add column if not exists share_show_living boolean not null default false;
