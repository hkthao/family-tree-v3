-- Thêm giá trị 'tet' cho clans.season_theme: quản trị dòng họ ÉP BẬT giao diện Tết cho mọi người xem (app + trang chia sẻ), không đợi tới
-- 20 tháng Chạp (dùng để xem trước / chạy sớm). 'auto' = theo ngày, 'off' = luôn giao diện thường.
alter table public.clans drop constraint if exists clans_season_theme_check;
alter table public.clans add constraint clans_season_theme_check check (season_theme in ('auto', 'off', 'tet'));
notify pgrst, 'reload schema';
