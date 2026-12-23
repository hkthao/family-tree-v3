-- Token cho app Lịch Họ Việt đọc ngày giỗ, sinh nhật, sự kiện qua Edge Function `calendar-api`.
--
-- Bảng RIÊNG, không dùng api_tokens: token ở đây mọi thành viên tự tạo được và chỉ mở đúng lịch,
-- không được phép lọt vào máy chủ MCP.
--  - Mỗi token gắn MỘT người và MỘT dòng họ; chỉ lưu băm SHA-256, bản rõ do trình duyệt sinh.
--  - Thu hồi = đặt revoked_at. Rời dòng họ thì hàm calendar-api tự từ chối.
create table public.calendar_app_tokens (
  id           uuid primary key default gen_random_uuid(),
  clan_id      uuid not null references public.clans(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  token_hash   text not null unique,
  expires_at   timestamptz not null default now() + interval '365 days',
  last_used_at timestamptz,
  revoked_at   timestamptz,
  created_at   timestamptz not null default now(),
  constraint calendar_app_tokens_hash_fmt check (token_hash ~ '^[0-9a-f]{64}$')
);
create index calendar_app_tokens_user_idx on public.calendar_app_tokens (user_id, clan_id);

alter table public.calendar_app_tokens enable row level security;

create policy calendar_app_tokens_select on public.calendar_app_tokens for select to authenticated
  using (user_id = (select auth.uid()));
create policy calendar_app_tokens_insert on public.calendar_app_tokens for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_clan_member(clan_id));
create policy calendar_app_tokens_update on public.calendar_app_tokens for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and revoked_at is not null);

-- Grant theo cột: không đọc lại được bản băm, không tự nới hạn, chỉ đặt được revoked_at.
revoke all on public.calendar_app_tokens from anon, authenticated;
grant select (id, clan_id, user_id, expires_at, last_used_at, revoked_at, created_at)
  on public.calendar_app_tokens to authenticated;
grant insert (clan_id, user_id, token_hash) on public.calendar_app_tokens to authenticated;
grant update (revoked_at) on public.calendar_app_tokens to authenticated;

-- Rời dòng họ là thu hồi hẳn: được mời lại cũng phải nối lại, token cũ không sống dậy.
create or replace function public.revoke_calendar_app_tokens_on_leave()
  returns trigger
  language plpgsql
  security definer
  set search_path = public, pg_temp
  as $$
begin
  update public.calendar_app_tokens
     set revoked_at = now()
   where clan_id = old.clan_id and user_id = old.user_id and revoked_at is null;
  return old;
end $$;
revoke all on function public.revoke_calendar_app_tokens_on_leave() from public, anon, authenticated;

create trigger clan_members_revoke_calendar_app_tokens
  after delete on public.clan_members
  for each row execute function public.revoke_calendar_app_tokens_on_leave();
