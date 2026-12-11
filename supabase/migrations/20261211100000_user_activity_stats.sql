-- Thống kê người dùng hoạt động cho trang quản trị "Hệ thống": giúp đánh giá tỉ lệ người dùng thật sự dùng app.
--  * "Hoạt động" = lần truy cập gần nhất (làm mới phiên đăng nhập, ~mỗi giờ khi mở app) hoặc lần đăng nhập gần nhất, tính theo mốc 24 giờ / 7 / 30 ngày.
--  * "Đăng nhập" = chỉ tính lần đăng nhập (last_sign_in_at): thấp hơn "hoạt động" vì người dùng thường được giữ phiên.
--  * Phiên bị xoá khi đăng xuất nên không dựng lại được lịch sử từng ngày; chỉ trả số người có hoạt động từ mốc đó trở lại.
-- Chỉ quản trị nền tảng gọi được; không trả danh tính, chỉ số đếm.
create or replace function public.get_user_activity_stats()
returns jsonb
language plpgsql
security definer
set search_path = public, auth, pg_catalog, pg_temp
as $$
declare
  result jsonb;
begin
  if not public.is_platform_admin() then
    raise exception 'only platform admin may call' using errcode = '42501';
  end if;

  with sess as (
    select user_id, max(coalesce(refreshed_at, updated_at, created_at)) as last_session
      from auth.sessions
     group by user_id
  ),
  u as (
    select au.id,
           au.created_at,
           au.last_sign_in_at,
           greatest(au.last_sign_in_at, s.last_session) as last_active,
           coalesce(p.is_suspended, false) as suspended,
           exists (select 1 from public.clan_members m where m.user_id = au.id) as in_clan
      from auth.users au
      left join sess s on s.user_id = au.id
      left join public.profiles p on p.id = au.id
     where au.deleted_at is null
  )
  select jsonb_build_object(
    'users_total',          count(*),
    'never_signed_in',      count(*) filter (where last_active is null),
    'active_24h',           count(*) filter (where last_active > now() - interval '24 hours'),
    'active_7d',            count(*) filter (where last_active > now() - interval '7 days'),
    'active_30d',           count(*) filter (where last_active > now() - interval '30 days'),
    'signed_in_7d',         count(*) filter (where last_sign_in_at > now() - interval '7 days'),
    'signed_in_30d',        count(*) filter (where last_sign_in_at > now() - interval '30 days'),
    'dormant_30d',          count(*) filter (where last_active is not null and last_active <= now() - interval '30 days'),
    'members_total',        count(*) filter (where in_clan),
    'members_active_30d',   count(*) filter (where in_clan and last_active > now() - interval '30 days'),
    'new_30d',              count(*) filter (where created_at > now() - interval '30 days'),
    'new_30d_returned',     count(*) filter (where created_at > now() - interval '30 days' and last_active > created_at + interval '1 day'),
    'suspended',            count(*) filter (where suspended),
    'generated_at',         now()
  )
  into result
  from u;

  result := result || jsonb_build_object(
    'member_visits_7d',  coalesce((select sum(visits) from public.clan_visit_daily where source = 'member' and day > current_date - 7), 0),
    'member_visits_30d', coalesce((select sum(visits) from public.clan_visit_daily where source = 'member' and day > current_date - 30), 0),
    'share_visits_7d',   coalesce((select sum(visits) from public.clan_visit_daily where source = 'share' and day > current_date - 7), 0),
    'share_visits_30d',  coalesce((select sum(visits) from public.clan_visit_daily where source = 'share' and day > current_date - 30), 0)
  );
  return result;
end;
$$;

revoke all on function public.get_user_activity_stats() from public, anon;
grant execute on function public.get_user_activity_stats() to authenticated;
