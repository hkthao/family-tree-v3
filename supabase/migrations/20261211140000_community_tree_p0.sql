-- Cây cộng đồng — P0 (docs/plan-cay-cong-dong.md).
--
-- KHỐI HOÀN TOÀN ĐỘC LẬP với hệ thống cũ: chỉ bảng / hàm tiền tố `community_`, KHÔNG dùng clans / persons /
-- families, KHÔNG sửa RLS / hàm / trigger hiện có. Chỉ ĐỌC `profiles.is_platform_admin` qua is_platform_admin().
-- Gỡ bỏ cả khối: xem phần DROP ở cuối file (đang để dạng chú thích).
--
-- Quy tắc truy cập: bật RLS và KHÔNG tạo policy nào → client không đọc / ghi thẳng được bảng. Mọi thao tác đi qua
-- hàm security definer bên dưới (một chỗ duy nhất kiểm: allowlist, đã đồng ý luật, hạn mức, ràng buộc toàn vẹn, nhật ký).
--
-- Gốc chung KHÔNG lưu thành một dòng: "Các nhánh chưa nối" là phần hiển thị; người chưa có cha mẹ nào hiện dưới nút đó.

-- ------------------------------------------------------------------ bảng

create table public.community_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  allowed boolean not null default false,      -- danh sách cho phép (P0: chỉ tài khoản thử)
  rules_accepted_at timestamptz,               -- đã bấm đồng ý bộ luật
  tier text not null default 'new' check (tier in ('new', 'member', 'trusted', 'moderator')),
  created_at timestamptz not null default now()
);

create table public.community_persons (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(btrim(full_name)) between 1 and 120),
  gender text not null check (gender in ('M', 'F')),
  birth_year integer check (birth_year between 1 and 2100),
  death_year integer check (death_year between 1 and 2100),
  is_living boolean not null default false,    -- P0: hàm thêm người từ chối is_living = true
  birth_place text check (birth_place is null or char_length(birth_place) <= 160),
  source text check (source is null or char_length(source) <= 500),
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id),
  constraint community_persons_years_ok check (
    birth_year is null or death_year is null or death_year >= birth_year
  )
);
create index community_persons_name_idx on public.community_persons (lower(full_name) text_pattern_ops)
  where deleted_at is null;
create index community_persons_created_idx on public.community_persons (created_at desc)
  where deleted_at is null;

-- Một người có tối đa 2 cha mẹ: (child_id, role) là khoá chính nên mỗi vai chỉ một người.
create table public.community_parent_links (
  child_id uuid not null references public.community_persons (id),
  parent_id uuid not null references public.community_persons (id),
  role text not null check (role in ('father', 'mother')),
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  primary key (child_id, role),
  constraint community_parent_not_self check (child_id <> parent_id)
);
create index community_parent_links_parent_idx on public.community_parent_links (parent_id);

-- Vợ chồng: lưu một chiều có thứ tự (a_id < b_id) để không bị trùng hai chiều.
create table public.community_spouse_links (
  a_id uuid not null references public.community_persons (id),
  b_id uuid not null references public.community_persons (id),
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  primary key (a_id, b_id),
  constraint community_spouse_order check (a_id < b_id)
);
create index community_spouse_links_b_idx on public.community_spouse_links (b_id);

-- Nhật ký thay đổi (ghi lại mọi thao tác; chưa có giao diện hoàn tác ở P0).
create table public.community_edits (
  id bigint generated always as identity primary key,
  person_id uuid not null references public.community_persons (id),
  action text not null,                        -- 'add' | 'link' | (sau này) 'edit' | 'hide' | 'merge'
  field text,
  old_value jsonb,
  new_value jsonb,
  reason text,
  by_user uuid not null references auth.users (id),
  at timestamptz not null default now()
);
create index community_edits_person_idx on public.community_edits (person_id, at desc);

-- Hạn mức ghi theo ngày.
create table public.community_rate (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default (now() at time zone 'utc')::date,
  n integer not null default 0,
  primary key (user_id, day)
);

alter table public.community_members enable row level security;
alter table public.community_persons enable row level security;
alter table public.community_parent_links enable row level security;
alter table public.community_spouse_links enable row level security;
alter table public.community_edits enable row level security;
alter table public.community_rate enable row level security;
-- (cố ý KHÔNG có policy: chỉ hàm security definer đọc / ghi được)

-- ------------------------------------------------------------------ hàm hỗ trợ (nội bộ)

-- Người gọi có được dùng cây cộng đồng không (allowlist + đã đồng ý luật + không bị khoá).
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
  if not found or not m.allowed then
    raise exception 'community_not_allowed' using errcode = '42501';
  end if;
  if m.rules_accepted_at is null then
    raise exception 'community_rules_required' using errcode = '42501';
  end if;
end;
$$;

-- Tăng bộ đếm ghi trong ngày; vượt trần thì từ chối.
create or replace function public.community_take_quota(p_cost integer default 1)
  returns void
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
declare
  daily_cap constant integer := 100;           -- bậc 'new'; bậc cao hơn sẽ nới ở P2
  used integer;
begin
  insert into public.community_rate as r (user_id, day, n)
  values (auth.uid(), (now() at time zone 'utc')::date, p_cost)
  on conflict (user_id, day) do update set n = r.n + p_cost
  returning n into used;
  if used > daily_cap then
    raise exception 'community_quota_exceeded' using errcode = '53400';
  end if;
end;
$$;

-- ------------------------------------------------------------------ hàm cho client

-- Trạng thái của người gọi (không ném lỗi): để giao diện biết hiện gì.
create or replace function public.community_status()
  returns jsonb
  language sql
  stable
  security definer
  set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'signed_in', auth.uid() is not null,
    'allowed', coalesce((select allowed from public.community_members where user_id = auth.uid()), false),
    'rules_accepted', coalesce((select rules_accepted_at is not null from public.community_members where user_id = auth.uid()), false),
    'tier', coalesce((select tier from public.community_members where user_id = auth.uid()), 'new')
  )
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
  update public.community_members
     set rules_accepted_at = coalesce(rules_accepted_at, now())
   where user_id = auth.uid() and allowed;
  if not found then
    raise exception 'community_not_allowed' using errcode = '42501';
  end if;
end;
$$;

-- Admin hệ thống thêm / bớt người vào danh sách cho phép.
create or replace function public.community_set_allowed(p_user uuid, p_allowed boolean)
  returns void
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'community_admin_only' using errcode = '42501';
  end if;
  insert into public.community_members (user_id, allowed) values (p_user, p_allowed)
  on conflict (user_id) do update set allowed = excluded.allowed;
end;
$$;

-- Thêm một người. p_relation: 'branch' (đỉnh nhánh mới, không cần p_anchor) | 'child' | 'father' | 'mother' | 'spouse'.
--   child  : người mới là CON của p_anchor
--   father / mother : người mới là CHA / MẸ của p_anchor (vai còn trống)
--   spouse : người mới là VỢ / CHỒNG của p_anchor
create or replace function public.community_add_person(
  p_name text,
  p_gender text,
  p_relation text,
  p_anchor uuid default null,
  p_birth_year integer default null,
  p_death_year integer default null,
  p_birth_place text default null,
  p_source text default null,
  p_is_living boolean default false
)
  returns uuid
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_gender text := p_gender;
  v_new uuid;
  v_anchor public.community_persons;
  v_role text;
begin
  perform public.community_assert_member();

  if p_is_living then
    raise exception 'community_living_not_allowed' using errcode = '22023';
  end if;
  if char_length(v_name) < 1 or char_length(v_name) > 120 or v_name like '%://%' then
    raise exception 'community_bad_name' using errcode = '22023';
  end if;
  if p_relation not in ('branch', 'child', 'father', 'mother', 'spouse') then
    raise exception 'community_bad_relation' using errcode = '22023';
  end if;
  if p_relation = 'father' then v_gender := 'M'; end if;
  if p_relation = 'mother' then v_gender := 'F'; end if;
  if v_gender not in ('M', 'F') then
    raise exception 'community_bad_gender' using errcode = '22023';
  end if;
  if p_birth_year is not null and p_death_year is not null and p_death_year < p_birth_year then
    raise exception 'community_bad_years' using errcode = '22023';
  end if;

  if p_relation <> 'branch' then
    select * into v_anchor from public.community_persons where id = p_anchor and deleted_at is null;
    if not found then
      raise exception 'community_anchor_missing' using errcode = '22023';
    end if;
  end if;

  -- Ràng buộc theo quan hệ (kiểm ở server, không tin giao diện).
  if p_relation = 'child' then
    v_role := case when v_anchor.gender = 'M' then 'father' else 'mother' end;
    if v_anchor.birth_year is not null and p_birth_year is not null and v_anchor.birth_year >= p_birth_year then
      raise exception 'community_parent_younger' using errcode = '22023';
    end if;
  elsif p_relation in ('father', 'mother') then
    v_role := p_relation;
    if exists (select 1 from public.community_parent_links where child_id = v_anchor.id and role = v_role) then
      raise exception 'community_parent_slot_taken' using errcode = '23505';
    end if;
    if v_anchor.birth_year is not null and p_birth_year is not null and p_birth_year >= v_anchor.birth_year then
      raise exception 'community_parent_younger' using errcode = '22023';
    end if;
  end if;

  perform public.community_take_quota(1);

  insert into public.community_persons
    (full_name, gender, birth_year, death_year, is_living, birth_place, source, created_by)
  values
    (v_name, v_gender, p_birth_year, p_death_year, false, nullif(btrim(p_birth_place), ''), nullif(btrim(p_source), ''), auth.uid())
  returning id into v_new;

  if p_relation = 'child' then
    insert into public.community_parent_links (child_id, parent_id, role, created_by)
    values (v_new, v_anchor.id, v_role, auth.uid());
  elsif p_relation in ('father', 'mother') then
    insert into public.community_parent_links (child_id, parent_id, role, created_by)
    values (v_anchor.id, v_new, v_role, auth.uid());
  elsif p_relation = 'spouse' then
    insert into public.community_spouse_links (a_id, b_id, created_by)
    values (least(v_anchor.id, v_new), greatest(v_anchor.id, v_new), auth.uid());
  end if;

  insert into public.community_edits (person_id, action, field, new_value, by_user)
  values (v_new, 'add', p_relation,
          jsonb_build_object('name', v_name, 'anchor', p_anchor), auth.uid());

  return v_new;
end;
$$;

-- Cửa sổ quanh một người: tổ tiên p_up đời + con cháu p_down đời + vợ chồng + cha / mẹ còn lại của các con.
-- Trả về đủ để vẽ (và cờ cho nút "+N"): children_count / parent_count của từng người là SỐ THẬT trong dữ liệu,
-- giao diện so với số thấy trong cửa sổ để biết còn nhánh chưa tải.
create or replace function public.community_window(
  p_center uuid,
  p_up integer default 3,
  p_down integer default 3,
  p_limit integer default 300
)
  returns jsonb
  language plpgsql
  stable
  security definer
  set search_path = public, pg_temp
as $$
declare
  v_up integer := greatest(0, least(coalesce(p_up, 3), 8));
  v_down integer := greatest(0, least(coalesce(p_down, 3), 8));
  v_limit integer := greatest(10, least(coalesce(p_limit, 300), 600));
  v_ids uuid[];
  v_truncated boolean := false;
begin
  perform public.community_assert_member();

  if not exists (select 1 from public.community_persons where id = p_center and deleted_at is null) then
    raise exception 'community_person_missing' using errcode = '22023';
  end if;

  with recursive
  anc(id, d) as (
    select p_center, 0
    union
    select l.parent_id, anc.d + 1
      from anc
      join public.community_parent_links l on l.child_id = anc.id
     where anc.d < v_up
  ),
  dsc(id, d) as (
    select p_center, 0
    union
    select l.child_id, dsc.d + 1
      from dsc
      join public.community_parent_links l on l.parent_id = dsc.id
     where dsc.d < v_down
  ),
  base as (
    select id, min(d) as d from (select * from anc union all select * from dsc) x group by id
  ),
  -- cha / mẹ còn lại của các nhánh con cháu, và vợ chồng của những người đã có
  extra as (
    select l.parent_id as id, b.d + 1 as d
      from base b
      join public.community_parent_links l on l.child_id = b.id
    where b.id in (select id from dsc)
    union
    select case when s.a_id = b.id then s.b_id else s.a_id end, b.d + 1
      from base b
      join public.community_spouse_links s on s.a_id = b.id or s.b_id = b.id
  ),
  allc as (
    select id, min(d) as d from (select * from base union all select * from extra) y group by id
  ),
  ranked as (
    select a.id, a.d
      from allc a
      join public.community_persons p on p.id = a.id and p.deleted_at is null
     order by a.d, p.created_at
     limit v_limit + 1
  )
  select coalesce(array_agg(id), '{}') into v_ids from (select id from ranked limit v_limit) z;

  v_truncated := (select count(*) from (
    with recursive a(id, d) as (select p_center, 0 union select l.parent_id, a.d + 1 from a join public.community_parent_links l on l.child_id = a.id where a.d < v_up),
    b(id, d) as (select p_center, 0 union select l.child_id, b.d + 1 from b join public.community_parent_links l on l.parent_id = b.id where b.d < v_down)
    select id from a union select id from b
  ) c) > v_limit;

  return jsonb_build_object(
    'center', p_center,
    'truncated', v_truncated,
    'persons', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id,
        'full_name', p.full_name,
        'gender', p.gender,
        'birth_year', p.birth_year,
        'death_year', p.death_year,
        'is_living', p.is_living,
        'birth_place', p.birth_place,
        'source', p.source,
        'created_by', p.created_by,
        'children_count', (select count(*) from public.community_parent_links l
                             join public.community_persons c on c.id = l.child_id and c.deleted_at is null
                            where l.parent_id = p.id),
        'parent_count', (select count(*) from public.community_parent_links l where l.child_id = p.id)
      ))
      from public.community_persons p where p.id = any (v_ids)
    ), '[]'::jsonb),
    'parents', coalesce((
      select jsonb_agg(jsonb_build_object('child_id', l.child_id, 'parent_id', l.parent_id, 'role', l.role))
        from public.community_parent_links l
       where l.child_id = any (v_ids) and l.parent_id = any (v_ids)
    ), '[]'::jsonb),
    'spouses', coalesce((
      select jsonb_agg(jsonb_build_object('a_id', s.a_id, 'b_id', s.b_id))
        from public.community_spouse_links s
       where s.a_id = any (v_ids) and s.b_id = any (v_ids)
    ), '[]'::jsonb)
  );
end;
$$;

-- Danh sách "Các nhánh chưa nối": người chưa có cha mẹ và không phải vợ / chồng của người đã có cha mẹ.
-- p_gender: 'M' | 'F' | null (tất cả). p_sort: 'moi' (mới thêm trước, mặc định) | 'ten' (theo tên).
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
  v_q text := nullif(btrim(coalesce(p_query, '')), '');
  v_limit integer := greatest(1, least(coalesce(p_limit, 30), 100));
  v_offset integer := greatest(0, coalesce(p_offset, 0));
  v_gender text := case when p_gender in ('M', 'F') then p_gender end;
begin
  perform public.community_assert_member();
  return jsonb_build_object(
    'total', (select count(*) from public.community_persons p
               where p.deleted_at is null
                 and not exists (select 1 from public.community_parent_links l where l.child_id = p.id)
                 and not exists (select 1 from public.community_spouse_links s
                                  join public.community_parent_links l2
                                    on l2.child_id = case when s.a_id = p.id then s.b_id else s.a_id end
                                 where s.a_id = p.id or s.b_id = p.id)
                 and (v_gender is null or p.gender = v_gender)
                 and (v_q is null or lower(p.full_name) like lower(v_q) || '%')),
    'items', coalesce((
      select jsonb_agg(row_to_json(t)) from (
        select p.id, p.full_name, p.gender, p.birth_year, p.death_year, p.birth_place, p.source, p.created_at,
               (select count(*) from public.community_parent_links l
                  join public.community_persons c on c.id = l.child_id and c.deleted_at is null
                 where l.parent_id = p.id) as children_count
          from public.community_persons p
         where p.deleted_at is null
           and not exists (select 1 from public.community_parent_links l where l.child_id = p.id)
           and not exists (select 1 from public.community_spouse_links s
                            join public.community_parent_links l2
                              on l2.child_id = case when s.a_id = p.id then s.b_id else s.a_id end
                           where s.a_id = p.id or s.b_id = p.id)
           and (v_gender is null or p.gender = v_gender)
           and (v_q is null or lower(p.full_name) like lower(v_q) || '%')
         order by case when p_sort = 'ten' then lower(p.full_name) end, p.created_at desc
         limit v_limit offset v_offset
      ) t
    ), '[]'::jsonb)
  );
end;
$$;

-- Tìm người (Danh bạ): theo tên (tiền tố, không phân biệt hoa thường), lọc giới tính, sắp xếp, phân trang phía server.
-- p_sort: 'ten' (theo tên, mặc định) | 'moi' (mới thêm trước).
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
  v_limit integer := greatest(1, least(coalesce(p_limit, 30), 100));
  v_offset integer := greatest(0, coalesce(p_offset, 0));
  v_gender text := case when p_gender in ('M', 'F') then p_gender end;
begin
  perform public.community_assert_member();
  return jsonb_build_object(
    'total', (select count(*) from public.community_persons p
               where p.deleted_at is null
                 and (v_gender is null or p.gender = v_gender)
                 and (v_q is null or lower(p.full_name) like lower(v_q) || '%')),
    'items', coalesce((
      select jsonb_agg(row_to_json(t)) from (
        select p.id, p.full_name, p.gender, p.birth_year, p.death_year, p.birth_place, p.source, p.created_at,
               (select count(*) from public.community_parent_links l
                  join public.community_persons c on c.id = l.child_id and c.deleted_at is null
                 where l.parent_id = p.id) as children_count
          from public.community_persons p
         where p.deleted_at is null
           and (v_gender is null or p.gender = v_gender)
           and (v_q is null or lower(p.full_name) like lower(v_q) || '%')
         order by case when p_sort = 'moi' then null else lower(p.full_name) end,
                  case when p_sort = 'moi' then p.created_at end desc, p.created_at
         limit v_limit offset v_offset
      ) t
    ), '[]'::jsonb)
  );
end;
$$;

-- ------------------------------------------------------------------ quyền gọi hàm

revoke all on function public.community_assert_member() from public, anon, authenticated;
revoke all on function public.community_take_quota(integer) from public, anon, authenticated;
revoke all on function public.community_status() from public, anon;
revoke all on function public.community_accept_rules() from public, anon;
revoke all on function public.community_set_allowed(uuid, boolean) from public, anon;
revoke all on function public.community_add_person(text, text, text, uuid, integer, integer, text, text, boolean) from public, anon;
revoke all on function public.community_window(uuid, integer, integer, integer) from public, anon;
revoke all on function public.community_branch_heads(text, integer, integer, text, text) from public, anon;
revoke all on function public.community_search(text, integer, integer, text, text) from public, anon;

grant execute on function public.community_status() to authenticated;
grant execute on function public.community_accept_rules() to authenticated;
grant execute on function public.community_set_allowed(uuid, boolean) to authenticated;
grant execute on function public.community_add_person(text, text, text, uuid, integer, integer, text, text, boolean) to authenticated;
grant execute on function public.community_window(uuid, integer, integer, integer) to authenticated;
grant execute on function public.community_branch_heads(text, integer, integer, text, text) to authenticated;
grant execute on function public.community_search(text, integer, integer, text, text) to authenticated;

-- ------------------------------------------------------------------ GỠ BỎ (chỉ chạy khi muốn xoá cả khối; sao lưu trước)
-- drop function if exists public.community_search(text, integer, integer, text, text);
-- drop function if exists public.community_branch_heads(text, integer, integer, text, text);
-- drop function if exists public.community_window(uuid, integer, integer, integer);
-- drop function if exists public.community_add_person(text, text, text, uuid, integer, integer, text, text, boolean);
-- drop function if exists public.community_set_allowed(uuid, boolean);
-- drop function if exists public.community_accept_rules();
-- drop function if exists public.community_status();
-- drop function if exists public.community_take_quota(integer);
-- drop function if exists public.community_assert_member();
-- drop table if exists public.community_rate, public.community_edits, public.community_spouse_links,
--   public.community_parent_links, public.community_persons, public.community_members;
