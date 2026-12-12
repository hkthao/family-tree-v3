-- Đại gia phả: giới hạn tần suất cho KHÁCH (chưa đăng nhập) gọi các hàm xem, chống cào dữ liệu.
--
-- Mỗi lần khách gọi một hàm xem, hàm community_guest_take() cộng "điểm" vào hai xô theo phút:
--   * xô theo địa chỉ IP (chỉ lưu BĂM của IP trộn với ngày, không lưu IP thật, tự đổi mỗi ngày) — tối đa 120 điểm / phút;
--   * xô chung toàn hệ thống — tối đa 12000 điểm / phút (van an toàn bảo vệ DB khi bị tấn công phân tán; chỉ ảnh hưởng KHÁCH).
-- Tìm kiếm / danh sách đầu nhánh / bảng hoạt động tốn 3 điểm, các hàm xem khác 1 điểm. Vượt thì báo community_rate_limited.
-- Người đã đăng nhập KHÔNG bị giới hạn ở đây. Địa chỉ IP lấy từ header proxy (cf-connecting-ip, x-real-ip, hoặc phần tử đầu của
-- x-forwarded-for): cần kiểm trên máy chủ thật header nào đáng tin; nginx / proxy nên giới hạn thêm ở tầng ngoài.
-- Bảng UNLOGGED (không ghi WAL), tự dọn dòng cũ.
--
-- Rollback: chạy lại phần DO của 20261212200000 (trả về community_assert_viewer() không tham số) rồi
--   drop function if exists public.community_guest_take(integer); drop table if exists public.community_guest_rate;

create unlogged table if not exists public.community_guest_rate (
  bucket text not null,
  minute timestamptz not null,
  n integer not null default 0,
  primary key (bucket, minute)
);
alter table public.community_guest_rate enable row level security;  -- không policy: chỉ hàm security definer

create or replace function public.community_guest_take(p_cost integer default 1)
  returns void
  language plpgsql
  volatile
  security definer
  set search_path = public, pg_temp
as $$
declare
  v_h json;
  v_ip text;
  v_min timestamptz := date_trunc('minute', now());
  v_n integer;
  v_cost integer := least(greatest(coalesce(p_cost, 1), 1), 5);
begin
  begin
    v_h := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json;
  exception when others then
    v_h := '{}'::json;
  end;
  v_ip := coalesce(
    nullif(btrim(v_h->>'cf-connecting-ip'), ''),
    nullif(btrim(v_h->>'x-real-ip'), ''),
    nullif(btrim(split_part(coalesce(v_h->>'x-forwarded-for', ''), ',', 1)), ''),
    'unknown');

  insert into public.community_guest_rate (bucket, minute, n)
  values ('ip:' || md5(v_ip || current_date::text), v_min, v_cost)
  on conflict (bucket, minute) do update set n = public.community_guest_rate.n + v_cost
  returning n into v_n;
  if v_n > 120 then
    raise exception 'community_rate_limited' using errcode = '54000';
  end if;

  insert into public.community_guest_rate (bucket, minute, n)
  values ('all', v_min, v_cost)
  on conflict (bucket, minute) do update set n = public.community_guest_rate.n + v_cost
  returning n into v_n;
  if v_n > 12000 then
    raise exception 'community_rate_limited' using errcode = '54000';
  end if;

  -- dọn dòng cũ (khoảng 1% số lần gọi)
  if random() < 0.01 then
    delete from public.community_guest_rate where minute < now() - interval '1 hour';
  end if;
end;
$$;
revoke all on function public.community_guest_take(integer) from public, anon, authenticated;

-- community_assert_viewer(cost): khách bị tính điểm, người đăng nhập thì không.
drop function if exists public.community_assert_viewer();
create or replace function public.community_assert_viewer(p_cost integer default 1)
  returns void
  language plpgsql
  volatile
  security definer
  set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    perform public.community_guest_take(p_cost);
  end if;
end;
$$;
-- KHÔNG cấp cho anon / authenticated: chỉ các hàm xem (security definer, chạy bằng quyền chủ hàm) mới gọi nó. Nếu khách gọi
-- thẳng được với cost lớn thì làm đầy xô chung và khoá mọi khách khác.
revoke all on function public.community_assert_viewer(integer) from public, anon, authenticated;

-- Các hàm xem phải VOLATILE (để ghi được bộ đếm) và gọi community_assert_viewer(cost).
do $$
declare
  r record;
  v_def text;
begin
  for r in
    select p.oid, p.proname, pg_get_function_identity_arguments(p.oid) as args
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proname in (
         'community_window', 'community_branch_heads', 'community_search',
         'community_comments', 'community_person_history', 'community_feed', 'community_contributor'
       )
  loop
    v_def := pg_get_functiondef(r.oid);
    v_def := replace(v_def, 'community_assert_viewer()',
      case when r.proname in ('community_search', 'community_branch_heads', 'community_feed')
           then 'community_assert_viewer(3)' else 'community_assert_viewer(1)' end);
    v_def := regexp_replace(v_def, E'\n STABLE( SECURITY DEFINER)', E'\n VOLATILE\\1');
    execute v_def;
    execute format('revoke all on function public.%I(%s) from public', r.proname, r.args);
    execute format('grant execute on function public.%I(%s) to anon, authenticated', r.proname, r.args);
  end loop;
end $$;

notify pgrst, 'reload schema';
