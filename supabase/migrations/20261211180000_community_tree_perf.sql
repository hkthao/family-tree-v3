-- Cây cộng đồng — HIỆU NĂNG (docs/plan-cay-cong-dong.md §7a). Cần P0–P3 trước. Vẫn CHỈ đụng đối tượng `community_*`.
--
-- Đo trên ~106.000 người (dữ liệu giả, DB local): Danh bạ không từ khoá 17,7 giây; Các nhánh chưa nối 9 giây; bảng hoạt động 2,7–4,9 giây;
-- tìm tiền tố phổ biến 1,7 giây. Cửa sổ cây (community_window) chỉ 1–3 ms nên giữ nguyên.
--
-- NGUYÊN NHÂN: (1) community_mask_of(p) là hàm security definer nên KHÔNG inline được; gọi trên từng dòng, mỗi lần lại tra quyền Điều hành
-- (đọc profiles / community_members) → hàng trăm nghìn lần tra. (2) ORDER BY bằng CASE không dùng được chỉ mục. (3) Bảng hoạt động tính bậc
-- (đếm cả bảng người) cho TỪNG dòng trước khi cắt trang, và sắp xếp lại toàn bộ nhật ký mỗi lần.
--
-- CÁCH SỬA: (1) tính "người xem có phải Điều hành không" MỘT lần ở đầu hàm, rồi dùng hàm thuần `community_visible(p, uid, mod)` — chỉ là biểu thức
-- trên tham số, không truy vấn gì, nên PostgreSQL inline vào truy vấn. (2) hai nhánh truy vấn riêng cho từng kiểu sắp xếp + chỉ mục khớp.
-- (3) bảng hoạt động: cắt trang TRƯỚC, tính nhãn / bậc chỉ cho các dòng của trang.

-- ------------------------------------------------------------------ chỉ mục

create index if not exists community_persons_lname_idx
  on public.community_persons (lower(full_name), created_at) where deleted_at is null;
create index if not exists community_persons_created_live_idx
  on public.community_persons (created_at desc) where deleted_at is null;
-- đếm đóng góp (bậc / trạng thái) theo người: index-only scan thay vì quét bảng
create index if not exists community_persons_cb_good_idx
  on public.community_persons (created_by) where deleted_at is null and hidden_at is null;
create index if not exists community_persons_cb_bad_idx
  on public.community_persons (created_by) where deleted_at is null and hidden_at is not null;
create index if not exists community_edits_feed_idx
  on public.community_edits (at desc, id desc) where action in ('add', 'edit', 'revert', 'lock', 'claim');
create index if not exists community_edits_user_idx on public.community_edits (by_user, at desc);
create index if not exists community_comments_feed_idx
  on public.community_comments (created_at desc, id desc) where deleted_at is null and hidden_at is null;

-- ------------------------------------------------------------------ hàm thuần inline được

-- Người xem p_uid có thấy ĐẦY ĐỦ người p không? (cùng quy tắc với community_mask_of(p) is null, nhưng không truy vấn gì để inline được.)
create or replace function public.community_visible(p public.community_persons, p_uid uuid, p_mod boolean)
  returns boolean
  language sql
  immutable
  parallel safe
as $$
  select p_mod
      or (
        (p.hidden_at is null
          or coalesce(p.hidden_reason = 'owner' and (p.created_by = p_uid or coalesce(p.claimed_by = p_uid, false)), false))
        and (not p.is_living or p.created_by = p_uid or coalesce(p.claimed_by = p_uid, false))
      )
$$;

-- ------------------------------------------------------------------ tìm người (Danh bạ)

create or replace function public.community_search(
  p_query text default null,
  p_limit integer default 30,
  p_offset integer default 0,
  p_gender text default null,
  p_sort text default 'ten'
)
  returns jsonb
  language plpgsql
  stable
  security definer
  set search_path = public, pg_temp
as $$
declare
  v_q text := nullif(btrim(coalesce(p_query, '')), '');
  v_pat text := case when nullif(btrim(coalesce(p_query, '')), '') is null then null
                     else lower(btrim(p_query)) || '%' end;
  v_limit integer := greatest(1, least(coalesce(p_limit, 30), 100));
  v_offset integer := greatest(0, coalesce(p_offset, 0));
  v_gender text := case when p_gender in ('M', 'F') then p_gender end;
  v_uid uuid := auth.uid();
  v_mod boolean := public.community_is_moderator();
  v_total bigint;
  v_items jsonb;
begin
  perform public.community_assert_member();

  select count(*) into v_total
    from public.community_persons p
   where p.deleted_at is null
     and public.community_visible(p, v_uid, v_mod)
     and (v_gender is null or p.gender = v_gender)
     and (v_pat is null or lower(p.full_name) like v_pat);

  -- Có từ khoá: lấy các dòng khớp (theo chỉ mục tiền tố) ra TRƯỚC rồi mới sắp xếp. Nếu để PostgreSQL tự chọn, nó đi theo chỉ mục thứ tự
  -- tên / thời gian rồi lọc từng dòng; từ khoá hiếm hoặc không khớp thì phải quét cả bảng (đo: 0,8 giây cho 0 kết quả trên 1,1 triệu người).
  if v_pat is not null then
    with m as materialized (
      select p.id, p.full_name, p.gender, p.birth_year, p.death_year, p.birth_place, p.source, p.created_at,
             p.hidden_at, p.is_living
        from public.community_persons p
       where p.deleted_at is null
         and public.community_visible(p, v_uid, v_mod)
         and (v_gender is null or p.gender = v_gender)
         and lower(p.full_name) like v_pat
    )
    select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb) into v_items from (
      select m.id, m.full_name, m.gender, m.birth_year, m.death_year, m.birth_place, m.source, m.created_at,
             (m.hidden_at is not null) as hidden, m.is_living,
             (select count(*) from public.community_parent_links l
                join public.community_persons c on c.id = l.child_id and c.deleted_at is null
               where l.parent_id = m.id) as children_count
        from m
       order by case when p_sort = 'moi' then null else lower(m.full_name) end,
                case when p_sort = 'moi' then m.created_at end desc, m.created_at
       limit v_limit offset v_offset
    ) t;
  elsif p_sort = 'moi' then
    select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb) into v_items from (
      select p.id, p.full_name, p.gender, p.birth_year, p.death_year, p.birth_place, p.source, p.created_at,
             (p.hidden_at is not null) as hidden, p.is_living,
             (select count(*) from public.community_parent_links l
                join public.community_persons c on c.id = l.child_id and c.deleted_at is null
               where l.parent_id = p.id) as children_count
        from public.community_persons p
       where p.deleted_at is null
         and public.community_visible(p, v_uid, v_mod)
         and (v_gender is null or p.gender = v_gender)
       order by p.created_at desc
       limit v_limit offset v_offset
    ) t;
  else
    select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb) into v_items from (
      select p.id, p.full_name, p.gender, p.birth_year, p.death_year, p.birth_place, p.source, p.created_at,
             (p.hidden_at is not null) as hidden, p.is_living,
             (select count(*) from public.community_parent_links l
                join public.community_persons c on c.id = l.child_id and c.deleted_at is null
               where l.parent_id = p.id) as children_count
        from public.community_persons p
       where p.deleted_at is null
         and public.community_visible(p, v_uid, v_mod)
         and (v_gender is null or p.gender = v_gender)
       order by lower(p.full_name), p.created_at
       limit v_limit offset v_offset
    ) t;
  end if;

  return jsonb_build_object('total', v_total, 'items', v_items);
end;
$$;

-- ------------------------------------------------------------------ các nhánh chưa nối

create or replace function public.community_branch_heads(
  p_query text default null,
  p_limit integer default 30,
  p_offset integer default 0,
  p_gender text default null,
  p_sort text default 'moi'
)
  returns jsonb
  language plpgsql
  stable
  security definer
  set search_path = public, pg_temp
as $$
declare
  v_pat text := case when nullif(btrim(coalesce(p_query, '')), '') is null then null
                     else lower(btrim(p_query)) || '%' end;
  v_limit integer := greatest(1, least(coalesce(p_limit, 30), 100));
  v_offset integer := greatest(0, coalesce(p_offset, 0));
  v_gender text := case when p_gender in ('M', 'F') then p_gender end;
  v_uid uuid := auth.uid();
  v_mod boolean := public.community_is_moderator();
  v_total bigint;
  v_items jsonb;
begin
  perform public.community_assert_member();

  -- Đỉnh nhánh: không có cha mẹ, và không phải vợ / chồng của người đã có cha mẹ (hai NOT EXISTS theo từng chiều để dùng chỉ mục).
  -- Một câu lệnh duy nhất (CTE) cho cả tổng lẫn trang, vì hàm là STABLE nên không được tạo bảng tạm.
  with h as materialized (
    select p.id
      from public.community_persons p
     where p.deleted_at is null
       and public.community_visible(p, v_uid, v_mod)
       and (v_gender is null or p.gender = v_gender)
       and (v_pat is null or lower(p.full_name) like v_pat)
       and not exists (select 1 from public.community_parent_links l where l.child_id = p.id)
       and not exists (select 1 from public.community_spouse_links s
                        join public.community_parent_links l2 on l2.child_id = s.b_id where s.a_id = p.id)
       and not exists (select 1 from public.community_spouse_links s
                        join public.community_parent_links l2 on l2.child_id = s.a_id where s.b_id = p.id)
  )
  select (select count(*) from h),
         (select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb) from (
            select p.id, p.full_name, p.gender, p.birth_year, p.death_year, p.birth_place, p.source, p.created_at,
                   (p.hidden_at is not null) as hidden, p.is_living,
                   (select count(*) from public.community_parent_links l
                      join public.community_persons c on c.id = l.child_id and c.deleted_at is null
                     where l.parent_id = p.id) as children_count
              from h
              join public.community_persons p on p.id = h.id
             order by case when p_sort = 'ten' then lower(p.full_name) end, p.created_at desc
             limit v_limit offset v_offset
          ) t)
    into v_total, v_items;

  return jsonb_build_object('total', v_total, 'items', v_items);
end;
$$;

-- ------------------------------------------------------------------ bảng hoạt động

create or replace function public.community_feed(
  p_limit integer default 30,
  p_offset integer default 0,
  p_actor uuid default null,
  p_branch uuid default null
)
  returns jsonb
  language plpgsql
  stable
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
begin
  perform public.community_assert_member();
  if p_actor is not null then
    select user_id into v_actor from public.community_members where public_id = p_actor;
    if v_actor is null then return jsonb_build_object('items', '[]'::jsonb); end if;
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

  return jsonb_build_object('items', coalesce((
    -- 1) cắt trang trên (thời gian, id) với chỉ mục; 2) CHỈ SAU ĐÓ mới tính nhãn / bậc / số cảm ơn cho các dòng của trang.
    with page as (
      select * from (
        select e.at as ts, 'edit'::text as kind, e.id as sid, e.action, e.field, e.old_value, e.new_value,
               e.person_id, e.by_user as actor, null::text as body
          from public.community_edits e
         where e.action in ('add', 'edit', 'revert', 'lock', 'claim')
           and (v_actor is null or e.by_user = v_actor)
           and (v_branch is null or e.person_id = any (v_branch))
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

-- ------------------------------------------------------------------ quyền gọi hàm

revoke all on function public.community_visible(public.community_persons, uuid, boolean) from public, anon, authenticated;

-- ------------------------------------------------------------------ GỠ BỎ (chỉ chạy khi muốn bỏ; sao lưu trước)
-- drop index if exists public.community_persons_lname_idx, public.community_persons_created_live_idx,
--   public.community_edits_feed_idx, public.community_edits_user_idx, public.community_comments_feed_idx;
-- drop function if exists public.community_visible(public.community_persons, uuid, boolean);
-- (các hàm search / branch_heads / feed: áp lại bản P2 / P3 để về trạng thái trước)
