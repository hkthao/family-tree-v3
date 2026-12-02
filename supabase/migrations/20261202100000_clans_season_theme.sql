-- Giao diện theo dịp (Tết…): quản trị dòng họ bật/tắt cho cả app và trang chia sẻ của họ.
--   'auto' (mặc định): giao diện đổi theo dịp (hiện có: Tết, 20 tháng Chạp → mùng 10 tháng Giêng).
--   'off'            : luôn dùng giao diện mặc định ban đầu, kể cả trong mùa Tết.
alter table public.clans
  add column if not exists season_theme text not null default 'auto'
  check (season_theme in ('auto', 'off'));
