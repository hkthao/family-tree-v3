-- Lưu vết ai mở rộng phần người ngoài xem được, lúc nào (NĐ 356/2025, Điều 6 khoản 2). Giao diện bắt tích ô xác nhận
-- trước khi lưu; bảng này ghi lại lần thay đổi đó (kể cả đổi qua đường khác như MCP).
-- Rollback: drop trigger clan_public_consent_log on public.clans; drop function public.log_clan_public_consent();
--           drop table public.clan_public_consent_log;
create table public.clan_public_consent_log (
  id                bigint generated always as identity primary key,
  clan_id           uuid not null references public.clans(id) on delete cascade,
  user_id           uuid references auth.users(id) on delete set null,
  visibility        text not null,
  public_show_tree  boolean not null,
  share_show_living boolean not null,
  share_sections    text[] not null,
  at                timestamptz not null default now()
);
alter table public.clan_public_consent_log enable row level security;
revoke all on table public.clan_public_consent_log from public, anon, authenticated;

create function public.log_clan_public_consent()
  returns trigger
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
begin
  if (tg_op = 'INSERT' and new.visibility = 'public')
     or (tg_op = 'UPDATE' and (
          (new.visibility = 'public' and old.visibility <> 'public')
          or (new.visibility = 'public' and new.public_show_tree and not old.public_show_tree)
          or (new.share_show_living and not old.share_show_living)
          or not (new.share_sections <@ old.share_sections)))
  then
    insert into public.clan_public_consent_log
      (clan_id, user_id, visibility, public_show_tree, share_show_living, share_sections)
    values (new.id, auth.uid(), new.visibility, new.public_show_tree, new.share_show_living, new.share_sections);
  end if;
  return new;
end;
$$;
revoke all on function public.log_clan_public_consent() from public, anon, authenticated;

create trigger clan_public_consent_log
  after insert or update on public.clans
  for each row execute function public.log_clan_public_consent();
