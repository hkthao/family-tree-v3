-- Cây cộng đồng: XEM không cần tài khoản; THÊM / SỬA / XOÁ / báo cáo / bình luận vẫn cần tài khoản (và các điều kiện cũ).
--
-- Cách làm: các hàm chỉ ĐỌC trước đây gọi community_assert_member() (phải nằm trong danh sách cho phép + đã đồng ý luật).
-- Nay chúng gọi community_assert_viewer() (ai cũng được, kể cả khách chưa đăng nhập). Việc che người còn sống / nội dung bị ẩn
-- vẫn do community_mask_of / community_visible lo, và với khách (auth.uid() null) thì luôn che như người lạ.
-- Mọi hàm GHI giữ nguyên community_assert_member / community_assert_writer.
--
-- Rollback (đưa các hàm đọc về bản cũ): chạy lại phần DO bên dưới với chiều thay ngược lại
--   (community_assert_viewer() -> community_assert_member()), rồi
--   revoke execute on function public.community_status() from anon; (và các hàm đọc khác như bên dưới).

create or replace function public.community_assert_viewer()
  returns void
  language plpgsql
  stable
  security definer
  set search_path = public, pg_temp
as $$
begin
  -- Khách (chưa đăng nhập) và mọi tài khoản đều được XEM. Không kiểm danh sách cho phép / luật / khoá tài khoản.
  return;
end;
$$;
revoke all on function public.community_assert_viewer() from public;
grant execute on function public.community_assert_viewer() to anon, authenticated;

do $$
declare
  r record;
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
    execute replace(pg_get_functiondef(r.oid), 'community_assert_member()', 'community_assert_viewer()');
    execute format('revoke all on function public.%I(%s) from public', r.proname, r.args);
    execute format('grant execute on function public.%I(%s) to anon, authenticated', r.proname, r.args);
  end loop;
end $$;

-- Trạng thái (khách: signed_in = false, allowed = false) cũng cho khách gọi.
revoke all on function public.community_status() from public;
grant execute on function public.community_status() to anon, authenticated;

notify pgrst, 'reload schema';
