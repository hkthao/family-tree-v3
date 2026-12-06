-- ============================================================================
-- person_facts: nghề nghiệp, nơi ở, học vấn, tôn giáo… và sự kiện khác của một người (GEDCOM `OCCU`, `RESI`, `EDUC`,
-- `RELI`, `EVEN`…), để nhập/xuất GEDCOM-VN không mất các mục này.
--
-- Thời gian ghi theo KHOẢNG NĂM (from_year/to_year) như person_titles: nguồn gia phả thường chỉ có năm. Kèm NGÀY ÂM LỊCH
-- tuỳ chọn (lunar_*): người lớn tuổi thường chỉ nhớ năm hoặc ngày âm chứ không nhớ đủ ngày tháng năm dương.
-- Cố ý KHÔNG có `IDNO` (số định danh): app không thu thập số căn cước từ tệp nhập.
-- RIÊNG TƯ: đây là thông tin cá nhân của người (kể cả người còn sống) nên CHỈ thành viên dòng họ xem được; không có
-- chính sách đọc cho khách hay cho dòng họ công khai, và không được đưa vào trang chia sẻ / view công khai.
-- ============================================================================

create table if not exists public.person_facts (
  id uuid primary key default gen_random_uuid(),
  clan_id uuid not null references public.clans(id) on delete cascade,
  person_id uuid not null references public.persons(id) on delete cascade,
  tag text not null check (tag in (
    'OCCU', 'RESI', 'EDUC', 'RELI', 'NATI', 'PROP', 'CAST', 'DSCR', 'NCHI',
    'CHR', 'BAPM', 'CREM', 'EMIG', 'IMMI', 'NATU', 'GRAD', 'RETI', 'PROB', 'WILL', 'CENS', 'EVEN'
  )),
  fact_type text check (fact_type is null or char_length(fact_type) <= 100),   -- tên loại, chủ yếu cho EVEN
  value text check (value is null or char_length(value) <= 500),              -- tên nghề, tôn giáo…
  place text check (place is null or char_length(place) <= 300),
  from_year int check (from_year is null or from_year between -3000 and 9999),
  to_year int check (to_year is null or to_year between -3000 and 9999),
  lunar_year int check (lunar_year is null or lunar_year between 1 and 9999),
  lunar_month int check (lunar_month is null or lunar_month between 1 and 12),
  lunar_day int check (lunar_day is null or lunar_day between 1 and 30),
  lunar_is_leap boolean not null default false,
  note text check (note is null or char_length(note) <= 2000),
  sort int not null default 0,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (from_year is null or to_year is null or from_year <= to_year),
  check (lunar_day is null or lunar_month is not null),
  check (not lunar_is_leap or lunar_month is not null)
);

create index if not exists person_facts_person_idx on public.person_facts (person_id, sort);
create index if not exists person_facts_clan_idx on public.person_facts (clan_id);

create trigger person_facts_clan_trg
  before insert or update on public.person_facts
  for each row execute function public.check_historical_child_clan();

create trigger person_facts_set_updated_at
  before update on public.person_facts
  for each row execute function public.set_updated_at();

alter table public.person_facts enable row level security;

-- Chỉ thành viên (hoặc quản trị nền tảng) mới đọc được.
create policy "person_facts_member_select" on public.person_facts for select
  to authenticated
  using (public.is_clan_member(clan_id) or public.is_platform_admin());

create policy "person_facts_editor_write" on public.person_facts for all
  to authenticated
  using (public.can_edit_clan(clan_id) or public.is_platform_admin())
  with check (public.can_edit_clan(clan_id) or public.is_platform_admin());
