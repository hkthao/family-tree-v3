-- Đại gia phả: Bảng hoạt động có PHÂN TRANG như các danh sách khác → community_feed trả thêm `total` (tối đa 2000).
-- Thêm `p_query`: ô tìm của màn Bảng hoạt động, lọc theo tên người được nhắc tới. Tham số mới có mặc định và client cũ bỏ
-- qua khoá `total` nên không vỡ. Phải xoá chữ ký 4 tham số, nếu không PostgREST không chọn được giữa hai hàm.
-- Giữ đúng các chỉnh của 20261212200000 (khách được xem) và 20261212240000 (giới hạn tần suất khách, volatile).
-- Rollback: drop function public.community_feed(integer, integer, uuid, uuid, text); áp lại community_feed của
-- 20261211180000 và 20261211170000 (revoke / grant), rồi chạy lại hai khối DO của 20261212200000 và 20261212240000.

drop function if exists public.community_feed(integer, integer, uuid, uuid);

create or replace function public.community_feed(
  p_limit integer default 30,
  p_offset integer default 0,
  p_actor uuid default null,
  p_branch uuid default null,
  p_query text default null
)
  returns jsonb
  language plpgsql
  volatile  -- khách được tính điểm giới hạn tần suất (ghi bộ đếm)
  security definer
  set search_path = public, pg_temp
as $$
declare
  v_limit integer := greatest(1, least(coalesce(p_limit, 30), 100));
  v_offset integer := greatest(0, coalesce(p_offset, 0));
  v_actor uuid;
  v_uid uuid := auth.uid();
  v_mod boolean := public.community_is_moderator();
  v_branch uuid[];
  v_total integer;
  v_pat text := case when btrim(coalesce(p_query, '')) = '' then null
                     else '%' || lower(replace(replace(replace(btrim(p_query), '\', '\\'), '%', '\%'), '_', '\_')) || '%' end;
  v_found uuid[];
begin
  perform public.community_assert_viewer(3);  -- khách xem được (20261212200000 / 240000)
  if p_actor is not null then
    select user_id into v_actor from public.community_members where public_id = p_actor;
    if v_actor is null then return jsonb_build_object('total', 0, 'items', '[]'::jsonb); end if;
  end if;
  if p_branch is not null then
    with recursive branch(id, d) as (
      select p_branch, 0
      union
      select l.child_id, b.d + 1 from branch b
        join public.community_parent_links l on l.parent_id = b.id where b.d < 8
    )
    select array_agg(id) into v_branch from branch;
  end if;

  if v_pat is not null then
    select coalesce(array_agg(id), '{}') into v_found
      from public.community_persons where deleted_at is null and lower(full_name) like v_pat;
  end if;

  -- Tổng số dòng cho phân trang; chặn ở 2000 để không đếm cả lịch sử mỗi lần mở trang.
  select count(*) into v_total from (
    select 1
      from (
        select e.person_id, e.by_user as actor
          from public.community_edits e
         where e.action in ('add', 'edit', 'revert', 'lock', 'claim')
           and (v_actor is null or e.by_user = v_actor)
           and (v_branch is null or e.person_id = any (v_branch))
           and (v_found is null or e.person_id = any (v_found))
        union all
        select c.person_id, c.author
          from public.community_comments c
         where c.deleted_at is null and c.hidden_at is null
           and (v_actor is null or c.author = v_actor)
           and (v_branch is null or c.person_id = any (v_branch))
           and (v_found is null or c.person_id = any (v_found))
      ) ev
      join public.community_persons p on p.id = ev.person_id and p.deleted_at is null
      join public.community_members m on m.user_id = ev.actor
     where public.community_visible(p, v_uid, v_mod)
     limit 2000
  ) n;

  return jsonb_build_object('total', v_total, 'items', coalesce((
    -- 1) cắt trang trên (thời gian, id) với chỉ mục; 2) CHỈ SAU ĐÓ mới tính nhãn / bậc / số cảm ơn cho các dòng của trang.
    with page as (
      select * from (
        select e.at as ts, 'edit'::text as kind, e.id as sid, e.action, e.field, e.old_value, e.new_value,
               e.person_id, e.by_user as actor, null::text as body
          from public.community_edits e
         where e.action in ('add', 'edit', 'revert', 'lock', 'claim')
           and (v_actor is null or e.by_user = v_actor)
           and (v_branch is null or e.person_id = any (v_branch))
           and (v_found is null or e.person_id = any (v_found))
         order by e.at desc, e.id desc
         limit (v_offset + v_limit) * 4 + 40
      ) a
      union all
      select * from (
        select c.created_at, 'comment'::text, c.id, 'comment'::text, null::text, null::jsonb, null::jsonb, c.person_id, c.author, c.body
          from public.community_comments c
         where c.deleted_at is null and c.hidden_at is null
           and (v_actor is null or c.author = v_actor)
           and (v_branch is null or c.person_id = any (v_branch))
           and (v_found is null or c.person_id = any (v_found))
         order by c.created_at desc, c.id desc
         limit (v_offset + v_limit) * 4 + 40
      ) b
    ),
    visible as (
      select pg.*, p.full_name as person_name, p.gender as person_gender
        from page pg
        join public.community_persons p on p.id = pg.person_id and p.deleted_at is null
       where public.community_visible(p, v_uid, v_mod)
       order by pg.ts desc, pg.sid desc
       limit v_limit offset v_offset
    )
    select jsonb_agg(row_to_json(t)) from (
      select v.kind, v.sid as id, v.ts as at, v.action, v.field, v.old_value as old, v.new_value as new,
             case when v.kind = 'comment' then left(v.body, 160) end as body,
             v.person_id, v.person_name, v.person_gender,
             m.public_id as actor, public.community_label(v.actor) as label,
             public.community_effective_tier(v.actor) as tier,
             (v.actor = v_uid) as mine,
             case when v.kind = 'edit' and v.action in ('add', 'edit', 'revert')
                  then (select count(*) from public.community_thanks th where th.edit_id = v.sid) else 0 end as thanks,
             case when v.kind = 'edit'
                  then exists (select 1 from public.community_thanks th where th.edit_id = v.sid and th.from_user = v_uid)
                  else false end as thanked
        from visible v
        join public.community_members m on m.user_id = v.actor
       order by v.ts desc, v.sid desc
    ) t
  ), '[]'::jsonb));
end;
$$;

revoke all on function public.community_feed(integer, integer, uuid, uuid, text) from public;
grant execute on function public.community_feed(integer, integer, uuid, uuid, text) to anon, authenticated;

notify pgrst, 'reload schema';
