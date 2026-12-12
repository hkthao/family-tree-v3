-- Nhật ký đồng ý Điều khoản sử dụng + Chính sách quyền riêng tư (Nghị định 13/2023).
--
-- Chỉ THÊM dòng, không sửa/xoá: mỗi lần đồng ý một phiên bản là một dòng.
-- RLS bật, KHÔNG có policy → client không đọc/ghi trực tiếp, chỉ qua 2 RPC.
-- Tài khoản đăng ký bằng email đã ghi `terms_accepted_at` trong user_metadata:
-- lần hỏi đầu tiên tự chuyển thành một dòng (source 'signup'), khỏi hỏi lại.
--
-- Rollback:
--   drop function if exists public.terms_my_status(text);
--   drop function if exists public.terms_accept(text, text);
--   drop table if exists public.terms_consents;

create table if not exists public.terms_consents (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  version     text not null check (length(version) between 1 and 40),
  accepted_at timestamptz not null default now(),
  source      text not null default 'prompt' check (source in ('signup', 'prompt')),
  unique (user_id, version)
);
alter table public.terms_consents enable row level security;

-- Đã đồng ý đúng phiên bản này chưa? (tự công nhận đồng ý lúc đăng ký bằng email)
create or replace function public.terms_my_status(p_version text)
  returns boolean
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_meta text;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;
  if exists (select 1 from public.terms_consents where user_id = v_uid and version = p_version) then
    return true;
  end if;
  select raw_user_meta_data->>'terms_accepted_at' into v_meta from auth.users where id = v_uid;
  if v_meta is not null and v_meta <> '' then
    insert into public.terms_consents(user_id, version, accepted_at, source)
    values (v_uid, p_version, coalesce(nullif(v_meta, '')::timestamptz, now()), 'signup')
    on conflict (user_id, version) do nothing;
    return true;
  end if;
  return false;
end;
$$;

create or replace function public.terms_accept(p_version text, p_source text default 'prompt')
  returns void
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;
  insert into public.terms_consents(user_id, version, source)
  values (auth.uid(), p_version, case when p_source = 'signup' then 'signup' else 'prompt' end)
  on conflict (user_id, version) do nothing;
end;
$$;

revoke all on function public.terms_my_status(text) from public, anon;
revoke all on function public.terms_accept(text, text) from public, anon;
grant execute on function public.terms_my_status(text) to authenticated;
grant execute on function public.terms_accept(text, text) to authenticated;
