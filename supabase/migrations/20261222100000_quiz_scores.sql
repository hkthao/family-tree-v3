-- Bảng xếp hạng Đố vui: mỗi người một dòng cho mỗi tuần (chỉ lượt đầu được tính).
-- Điểm do trình duyệt tính rồi gửi lên: đủ cho cuộc vui trong họ, không chống được người cố tình sửa.
create table if not exists public.quiz_scores (
  clan_id uuid not null references public.clans(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  week text not null check (week ~ '^\d{4}-W\d{2}$'),
  player_name text not null check (btrim(player_name) <> '' and char_length(player_name) <= 60),
  score integer not null check (score between 0 and 1500),
  correct integer not null,
  total integer not null check (total between 1 and 10),
  created_at timestamptz not null default now(),
  primary key (clan_id, user_id, week),
  check (correct between 0 and total),
  check (score <= correct * 150)
);

alter table public.quiz_scores enable row level security;
revoke all on public.quiz_scores from anon, authenticated;
grant select, insert, delete on public.quiz_scores to authenticated;

drop policy if exists quiz_scores_member_read on public.quiz_scores;
create policy quiz_scores_member_read on public.quiz_scores
  for select to authenticated using (public.is_clan_member(clan_id));

drop policy if exists quiz_scores_own_insert on public.quiz_scores;
create policy quiz_scores_own_insert on public.quiz_scores
  for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_clan_member(clan_id));

-- Chỉ quản trị dòng họ gỡ được điểm; người chơi không tự xoá để chơi lại.
drop policy if exists quiz_scores_admin_delete on public.quiz_scores;
create policy quiz_scores_admin_delete on public.quiz_scores
  for delete to authenticated using (public.is_clan_admin(clan_id));
