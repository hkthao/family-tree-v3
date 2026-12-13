-- Mở Đại gia phả cho mọi tài khoản đăng nhập (bỏ giai đoạn thử kín).
-- Trước đây: chỉ tài khoản có community_members.allowed = true mới đồng ý luật và đóng góp được.
-- Nay: bấm đồng ý luật là có dòng thành viên (allowed = true). allowed = false vẫn giữ nghĩa CHẶN (community_set_allowed).
-- Chống lạm dụng giữ nguyên: đồng ý luật, hạn mức theo bậc (tài khoản mới 20/ngày), giới hạn/khoá, báo cáo và tự ẩn.
-- QUAY LẠI thử kín: chạy lại community_accept_rules() và community_status() bản trước.

-- Chưa có dòng thành viên nghĩa là CHƯA ĐỒNG Ý LUẬT, không còn là "chưa được mở quyền".
create or replace function public.community_assert_member()
  returns void
  language plpgsql
  stable
  security definer
  set search_path = public, pg_temp
as $$
declare
  m public.community_members;
begin
  if auth.uid() is null then
    raise exception 'community_login_required' using errcode = '28000';
  end if;
  if public.is_caller_suspended() then
    raise exception 'community_suspended' using errcode = '42501';
  end if;
  select * into m from public.community_members where user_id = auth.uid();
  if found and not m.allowed then
    raise exception 'community_not_allowed' using errcode = '42501';
  end if;
  if not found or m.rules_accepted_at is null then
    raise exception 'community_rules_required' using errcode = '42501';
  end if;
end;
$$;

create or replace function public.community_accept_rules()
  returns void
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'community_login_required' using errcode = '28000';
  end if;
  if public.is_caller_suspended() then
    raise exception 'community_suspended' using errcode = '42501';
  end if;
  insert into public.community_members (user_id, allowed, rules_accepted_at)
  values (auth.uid(), true, now())
  on conflict (user_id) do update
     set rules_accepted_at = coalesce(community_members.rules_accepted_at, now())
   where community_members.allowed;
  if not found then
    raise exception 'community_not_allowed' using errcode = '42501';
  end if;
end;
$$;

CREATE OR REPLACE FUNCTION public.community_status()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_tier text := case when auth.uid() is null then 'new' else public.community_effective_tier(auth.uid()) end;
  v_good integer;
  v_bad integer;
  v_used integer;
  v_since timestamptz;
begin
  if auth.uid() is not null then
    select count(*) filter (where hidden_at is null),
           count(*) filter (where hidden_at is not null and hidden_reason in ('auto', 'living', 'moderator'))
      into v_good, v_bad
      from public.community_persons where created_by = auth.uid() and deleted_at is null;
    select n into v_used from public.community_rate where user_id = auth.uid() and day = (now() at time zone 'utc')::date;
    select created_at into v_since from public.community_members where user_id = auth.uid();
  end if;
  return jsonb_build_object(
    'signed_in', auth.uid() is not null,
    -- Tài khoản đăng nhập nào cũng được dùng; dòng allowed = false là tài khoản bị Điều hành chặn.
    'allowed', auth.uid() is not null
               and coalesce((select allowed from public.community_members where user_id = auth.uid()), true),
    'rules_accepted', coalesce((select rules_accepted_at is not null from public.community_members where user_id = auth.uid()), false),
    'tier', v_tier,
    'moderator', public.community_is_moderator(),
    'restricted_until', (select case when restricted_until > now() then restricted_until end
                           from public.community_members where user_id = auth.uid()),
    'contributions', coalesce(v_good, 0),
    'hidden_contributions', coalesce(v_bad, 0),
    'days_member', case when v_since is null then 0 else floor(extract(epoch from now() - v_since) / 86400)::int end,
    'daily_cap', public.community_daily_cap(v_tier),
    'used_today', coalesce(v_used, 0),
    'has_claim', exists (select 1 from public.community_persons where claimed_by = auth.uid()),
    'display_name', (select display_name from public.community_members where user_id = auth.uid()),
    'label', case when auth.uid() is null then null else public.community_label(auth.uid()) end,
    'public_id', (select public_id from public.community_members where user_id = auth.uid()),
    'unread_notifications', (select count(*) from public.community_notifications
                              where user_id = auth.uid() and read_at is null)
  );
end;
$function$;

notify pgrst, 'reload schema';
