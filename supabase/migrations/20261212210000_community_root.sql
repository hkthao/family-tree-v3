-- Cây cộng đồng: cặp GỐC của cây (Lạc Long Quân + Âu Cơ) do quản trị chọn một người trong cặp làm "người gốc".
-- Cây mặc định vẽ từ người này; các nhánh độc lập (chưa nối được bằng quan hệ thật) treo dưới cặp gốc bằng nét đứt.
-- Chưa đặt thì giao diện quay về nút "Gốc chung" ảo như trước.
--
-- Rollback:
--   drop function if exists public.community_root();
--   drop function if exists public.community_set_root(uuid);
--   drop table if exists public.community_meta;

create table if not exists public.community_meta (
  key   text primary key,
  value text not null
);
alter table public.community_meta enable row level security;  -- không policy: chỉ qua hàm security definer

create or replace function public.community_root()
  returns uuid
  language sql
  stable
  security definer
  set search_path = public, pg_temp
as $$
  select p.id
    from public.community_meta m
    join public.community_persons p on p.id = m.value::uuid and p.deleted_at is null
   where m.key = 'root_person'
$$;

create or replace function public.community_set_root(p_person uuid)
  returns void
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'community_admin_only' using errcode = '42501';
  end if;
  if p_person is null then
    delete from public.community_meta where key = 'root_person';
  else
    insert into public.community_meta(key, value) values ('root_person', p_person::text)
    on conflict (key) do update set value = excluded.value;
  end if;
end;
$$;

revoke all on function public.community_root() from public;
revoke all on function public.community_set_root(uuid) from public, anon;
grant execute on function public.community_root() to anon, authenticated;
grant execute on function public.community_set_root(uuid) to authenticated;
notify pgrst, 'reload schema';
