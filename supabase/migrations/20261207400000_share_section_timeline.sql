-- Khoá chia sẻ mới "timeline": trang Dòng thời gian trên trang dòng họ công khai / link chia sẻ.
alter table public.clans drop constraint if exists clans_share_sections_check;
alter table public.clans add constraint clans_share_sections_check
  check (share_sections <@ array['info', 'board', 'map', 'heritage', 'graves', 'honor', 'mosaic', 'events', 'profiles', 'occasions', 'timeline']::text[]);

notify pgrst, 'reload schema';
