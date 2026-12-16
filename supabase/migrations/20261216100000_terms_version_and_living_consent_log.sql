-- 1) Đồng ý điều khoản: chỉ công nhận đồng ý lúc đăng ký cho ĐÚNG phiên bản người dùng đã thấy.
--    Trước đây metadata `terms_accepted_at` (không kèm phiên bản) khiến tài khoản đăng ký bằng email được tự ghi
--    "đã đồng ý" cho mọi phiên bản mới mà chưa hề thấy — không dùng làm bằng chứng được (NĐ 356/2025, Điều 6).
-- 2) Lưu vết ai xác nhận công khai người còn sống lên Đại gia phả, lúc nào (Điều 6 khoản 2).
--
-- Rollback: chạy lại terms_my_status trong 20261212110000_terms_consents.sql;
--           drop trigger community_living_consent_log on public.community_clan_import_settings;
--           drop function public.community_log_living_consent(); drop table public.community_living_consent_log;

create or replace function public.terms_my_status(p_version text)
  returns boolean
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_meta jsonb;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;
  if exists (select 1 from public.terms_consents where user_id = v_uid and version = p_version) then
    return true;
  end if;
  select raw_user_meta_data into v_meta from auth.users where id = v_uid;
  if coalesce(v_meta->>'terms_accepted_at', '') <> '' and v_meta->>'terms_version' = p_version then
    insert into public.terms_consents(user_id, version, accepted_at, source)
    values (v_uid, p_version, (v_meta->>'terms_accepted_at')::timestamptz, 'signup')
    on conflict (user_id, version) do nothing;
    return true;
  end if;
  return false;
end;
$$;

create table public.community_living_consent_log (
  id             bigint generated always as identity primary key,
  clan_id        uuid not null references public.clans(id) on delete cascade,
  user_id        uuid references auth.users(id) on delete set null,
  include_living boolean not null,
  at             timestamptz not null default now()
);
alter table public.community_living_consent_log enable row level security;
revoke all on table public.community_living_consent_log from public, anon, authenticated;

create function public.community_log_living_consent()
  returns trigger
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
begin
  -- Bật (mỗi lần xác nhận lại) hoặc tắt sau khi đã bật.
  if new.include_living or (tg_op = 'UPDATE' and old.include_living) then
    insert into public.community_living_consent_log(clan_id, user_id, include_living)
    values (new.clan_id, auth.uid(), new.include_living);
  end if;
  return new;
end;
$$;
revoke all on function public.community_log_living_consent() from public, anon, authenticated;

create trigger community_living_consent_log
  after insert or update on public.community_clan_import_settings
  for each row execute function public.community_log_living_consent();
