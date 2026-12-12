-- Cây cộng đồng — P1: báo cáo, tự ẩn, hàng chờ xử lý, giới hạn tài khoản (docs/plan-cay-cong-dong.md §8, §9, §10).
--
-- Vẫn CHỈ đụng đối tượng `community_*` (xem src/test/lib/communityIsolation.test.ts). Cần migration P0 trước.
--
-- Quy tắc ẩn tự động (đã chốt): mỗi báo cáo có TRỌNG SỐ theo bậc người báo — bậc "new" = 3, từ "member" trở lên = 5;
-- cộng các báo cáo đang mở của một người, đủ 15 điểm (≈ 5 người mới hoặc 3 thành viên) thì TỰ ẨN chờ xử lý.
-- Báo cáo lý do "người còn sống" ẩn NGAY từ báo cáo đầu. Ẩn không xoá: người bị ẩn vẫn giữ trong cây (để các nhánh
-- không đứt) nhưng hiện là "Nội dung đã ẩn"; Điều hành thấy đủ và khôi phục được.

-- ------------------------------------------------------------------ bảng / cột

alter table public.community_persons
  add column if not exists hidden_at timestamptz,
  add column if not exists hidden_reason text,            -- 'auto' | 'living' | 'moderator'
  add column if not exists hidden_by uuid references auth.users (id);

alter table public.community_members
  add column if not exists restricted_until timestamptz,  -- còn hạn thì chỉ ĐỌC được, không ghi
  add column if not exists restricted_reason text;

create table public.community_reports (
  id bigint generated always as identity primary key,
  person_id uuid not null references public.community_persons (id),
  reporter uuid not null references auth.users (id),
  reason text not null check (reason in ('false_info', 'living', 'abuse', 'spam', 'duplicate')),
  note text check (note is null or char_length(note) <= 500),
  weight integer not null check (weight > 0),
  status text not null default 'open' check (status in ('open', 'dismissed', 'actioned')),
  created_at timestamptz not null default now(),
  handled_by uuid references auth.users (id),
  handled_at timestamptz
);
-- Mỗi người chỉ có MỘT báo cáo đang mở về cùng một người (chống báo cáo lặp để tự nâng điểm).
create unique index community_reports_one_open_idx
  on public.community_reports (person_id, reporter) where status = 'open';
create index community_reports_open_idx on public.community_reports (person_id) where status = 'open';
create index community_reports_reporter_day_idx on public.community_reports (reporter, created_at desc);

alter table public.community_reports enable row level security;
-- (không có policy: chỉ hàm security definer truy cập)

-- ------------------------------------------------------------------ hàm hỗ trợ (nội bộ)

-- Điều hành: admin hệ thống, hoặc thành viên bậc 'moderator'.
create or replace function public.community_is_moderator()
  returns boolean
  language sql
  stable
  security definer
  set search_path = public, pg_temp
as $$
  select auth.uid() is not null
     and not public.is_caller_suspended()
     and (
       public.is_platform_admin()
       or exists (select 1 from public.community_members m
                   where m.user_id = auth.uid() and m.allowed and m.tier = 'moderator')
     )
$$;

-- Như community_assert_member() nhưng dành cho thao tác GHI: người đang bị giới hạn chỉ được đọc.
create or replace function public.community_assert_writer()
  returns void
  language plpgsql
  stable
  security definer
  set search_path = public, pg_temp
as $$
begin
  perform public.community_assert_member();
  if exists (select 1 from public.community_members
              where user_id = auth.uid() and restricted_until is not null and restricted_until > now()) then
    raise exception 'community_restricted' using errcode = '42501';
  end if;
end;
$$;

-- ------------------------------------------------------------------ sửa hàm P0 (cùng chữ ký)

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
    'tier', coalesce((select tier from public.community_members where user_id = auth.uid()), 'new'),
    'moderator', public.community_is_moderator(),
    'restricted_until', (select case when restricted_until > now() then restricted_until end
                           from public.community_members where user_id = auth.uid())
  )
$$;

-- Thêm người: thao tác GHI → bị giới hạn thì từ chối. (Giữ nguyên phần còn lại của P0.)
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
  perform public.community_assert_writer();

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

-- Cửa sổ quanh một người: người bị ẩn vẫn nằm trong cây (giữ liên kết) nhưng nội dung bị che với người thường.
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
  v_mod boolean := public.community_is_moderator();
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
  select coalesce(array_agg(id order by d), '{}'), (count(*) > v_limit)
    into v_ids, v_truncated
    from (select id, d from ranked limit v_limit + 1) z;
  v_ids := v_ids[1:v_limit];

  return jsonb_build_object(
    'center', p_center,
    'truncated', v_truncated,
    'persons', coalesce((
      select jsonb_agg(
        case when p.hidden_at is not null and not v_mod then
          jsonb_build_object(
            'id', p.id, 'full_name', 'Nội dung đã ẩn', 'gender', p.gender,
            'birth_year', null, 'death_year', null, 'is_living', false,
            'birth_place', null, 'source', null, 'created_by', null, 'hidden', true,
            'children_count', (select count(*) from public.community_parent_links l
                                 join public.community_persons c on c.id = l.child_id and c.deleted_at is null
                                where l.parent_id = p.id),
            'parent_count', (select count(*) from public.community_parent_links l where l.child_id = p.id))
        else
          jsonb_build_object(
            'id', p.id, 'full_name', p.full_name, 'gender', p.gender,
            'birth_year', p.birth_year, 'death_year', p.death_year, 'is_living', p.is_living,
            'birth_place', p.birth_place, 'source', p.source, 'created_by', p.created_by,
            'hidden', p.hidden_at is not null,
            'children_count', (select count(*) from public.community_parent_links l
                                 join public.community_persons c on c.id = l.child_id and c.deleted_at is null
                                where l.parent_id = p.id),
            'parent_count', (select count(*) from public.community_parent_links l where l.child_id = p.id))
        end)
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

-- Danh bạ / nhánh: người bị ẩn KHÔNG hiện cho người thường (Điều hành vẫn thấy).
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
  v_mod boolean := public.community_is_moderator();
begin
  perform public.community_assert_member();
  return jsonb_build_object(
    'total', (select count(*) from public.community_persons p
               where p.deleted_at is null and (v_mod or p.hidden_at is null)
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
               (p.hidden_at is not null) as hidden,
               (select count(*) from public.community_parent_links l
                  join public.community_persons c on c.id = l.child_id and c.deleted_at is null
                 where l.parent_id = p.id) as children_count
          from public.community_persons p
         where p.deleted_at is null and (v_mod or p.hidden_at is null)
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
  v_mod boolean := public.community_is_moderator();
begin
  perform public.community_assert_member();
  return jsonb_build_object(
    'total', (select count(*) from public.community_persons p
               where p.deleted_at is null and (v_mod or p.hidden_at is null)
                 and (v_gender is null or p.gender = v_gender)
                 and (v_q is null or lower(p.full_name) like lower(v_q) || '%')),
    'items', coalesce((
      select jsonb_agg(row_to_json(t)) from (
        select p.id, p.full_name, p.gender, p.birth_year, p.death_year, p.birth_place, p.source, p.created_at,
               (p.hidden_at is not null) as hidden,
               (select count(*) from public.community_parent_links l
                  join public.community_persons c on c.id = l.child_id and c.deleted_at is null
                 where l.parent_id = p.id) as children_count
          from public.community_persons p
         where p.deleted_at is null and (v_mod or p.hidden_at is null)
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

-- ------------------------------------------------------------------ hàm P1 cho client

-- Báo cáo một người. Trả { hidden: bool } — true nếu báo cáo này làm người đó bị ẩn.
create or replace function public.community_report_person(
  p_person uuid,
  p_reason text,
  p_note text default null
)
  returns jsonb
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
declare
  v_tier text;
  v_member_since timestamptz;
  v_weight integer;
  v_score integer;
  v_person public.community_persons;
  v_hide boolean := false;
  v_hide_reason text;
  daily_cap constant integer := 30;
  min_age constant interval := interval '24 hours';
begin
  perform public.community_assert_writer();

  if p_reason not in ('false_info', 'living', 'abuse', 'spam', 'duplicate') then
    raise exception 'community_bad_reason' using errcode = '22023';
  end if;
  select * into v_person from public.community_persons where id = p_person and deleted_at is null;
  if not found then
    raise exception 'community_person_missing' using errcode = '22023';
  end if;

  select tier, created_at into v_tier, v_member_since from public.community_members where user_id = auth.uid();
  -- Tài khoản quá mới không được báo cáo (chống lập tài khoản hàng loạt để ép ẩn nội dung).
  if v_member_since > now() - min_age and not public.community_is_moderator() then
    raise exception 'community_account_too_new' using errcode = '42501';
  end if;
  if (select count(*) from public.community_reports
       where reporter = auth.uid() and created_at > now() - interval '24 hours') >= daily_cap then
    raise exception 'community_quota_exceeded' using errcode = '53400';
  end if;
  if exists (select 1 from public.community_reports
              where person_id = p_person and reporter = auth.uid() and status = 'open') then
    raise exception 'community_already_reported' using errcode = '23505';
  end if;

  v_weight := case when v_tier = 'new' then 3 else 5 end;
  insert into public.community_reports (person_id, reporter, reason, note, weight)
  values (p_person, auth.uid(), p_reason, nullif(left(btrim(coalesce(p_note, '')), 500), ''), v_weight);

  if v_person.hidden_at is null then
    select coalesce(sum(weight), 0) into v_score
      from public.community_reports where person_id = p_person and status = 'open';
    if p_reason = 'living' then
      v_hide := true; v_hide_reason := 'living';
    elsif v_score >= 15 then
      v_hide := true; v_hide_reason := 'auto';
    end if;
    if v_hide then
      update public.community_persons
         set hidden_at = now(), hidden_reason = v_hide_reason, updated_at = now()
       where id = p_person;
      insert into public.community_edits (person_id, action, field, new_value, by_user)
      values (p_person, 'hide', v_hide_reason, jsonb_build_object('score', v_score), auth.uid());
    end if;
  end if;

  return jsonb_build_object('hidden', v_hide);
end;
$$;

-- Hàng chờ của Điều hành: người có báo cáo đang mở (hoặc đang bị ẩn), nặng nhất lên trước.
create or replace function public.community_mod_queue(
  p_limit integer default 30,
  p_offset integer default 0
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
begin
  if not public.community_is_moderator() then
    raise exception 'community_moderator_only' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'total', (select count(distinct person_id) from public.community_reports where status = 'open'),
    'items', coalesce((
      select jsonb_agg(row_to_json(t)) from (
        select p.id, p.full_name, p.gender, p.birth_year, p.death_year, p.birth_place, p.source, p.created_at,
               (p.hidden_at is not null) as hidden, p.hidden_reason, p.created_by,
               count(r.id) as report_count,
               sum(r.weight) as score,
               bool_or(r.reason = 'living') as has_living,
               array_agg(distinct r.reason) as reasons,
               max(r.created_at) as last_report_at
          from public.community_reports r
          join public.community_persons p on p.id = r.person_id and p.deleted_at is null
         where r.status = 'open'
         group by p.id
         order by bool_or(r.reason = 'living') desc, sum(r.weight) desc, max(r.created_at) desc
         limit v_limit offset v_offset
      ) t
    ), '[]'::jsonb)
  );
end;
$$;

-- Chi tiết các báo cáo đang mở của một người (cho Điều hành). Không trả danh tính người báo cáo.
create or replace function public.community_mod_reports(p_person uuid)
  returns jsonb
  language plpgsql
  stable
  security definer
  set search_path = public, pg_temp
as $$
begin
  if not public.community_is_moderator() then
    raise exception 'community_moderator_only' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('reason', reason, 'note', note, 'weight', weight, 'at', created_at)
                     order by created_at desc)
      from public.community_reports where person_id = p_person and status = 'open'
  ), '[]'::jsonb);
end;
$$;

-- Xử lý: 'hide' (ẩn + chốt báo cáo), 'restore' (hiện lại + bỏ báo cáo), 'dismiss' (bỏ báo cáo, giữ nguyên trạng thái).
create or replace function public.community_mod_resolve(p_person uuid, p_action text)
  returns void
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
begin
  if not public.community_is_moderator() then
    raise exception 'community_moderator_only' using errcode = '42501';
  end if;
  if p_action not in ('hide', 'restore', 'dismiss') then
    raise exception 'community_bad_action' using errcode = '22023';
  end if;
  if not exists (select 1 from public.community_persons where id = p_person and deleted_at is null) then
    raise exception 'community_person_missing' using errcode = '22023';
  end if;

  if p_action = 'hide' then
    update public.community_persons
       set hidden_at = coalesce(hidden_at, now()), hidden_reason = 'moderator', hidden_by = auth.uid(), updated_at = now()
     where id = p_person;
  elsif p_action = 'restore' then
    update public.community_persons
       set hidden_at = null, hidden_reason = null, hidden_by = null, updated_at = now()
     where id = p_person;
  end if;

  update public.community_reports
     set status = case when p_action = 'hide' then 'actioned' else 'dismissed' end,
         handled_by = auth.uid(), handled_at = now()
   where person_id = p_person and status = 'open';

  insert into public.community_edits (person_id, action, field, by_user)
  values (p_person, 'mod_' || p_action, null, auth.uid());
end;
$$;

-- Giới hạn một tài khoản (chỉ đọc, không ghi) trong p_days ngày; 0 = gỡ giới hạn. Không tự giới hạn chính mình / Điều hành khác.
create or replace function public.community_mod_restrict(p_user uuid, p_days integer, p_reason text default null)
  returns void
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
begin
  if not public.community_is_moderator() then
    raise exception 'community_moderator_only' using errcode = '42501';
  end if;
  if p_user = auth.uid() then
    raise exception 'community_bad_action' using errcode = '22023';
  end if;
  if exists (select 1 from public.community_members where user_id = p_user and tier = 'moderator') then
    raise exception 'community_bad_action' using errcode = '22023';
  end if;
  update public.community_members
     set restricted_until = case when coalesce(p_days, 0) <= 0 then null
                                 else now() + make_interval(days => least(p_days, 365)) end,
         restricted_reason = case when coalesce(p_days, 0) <= 0 then null else left(p_reason, 200) end
   where user_id = p_user;
  if not found then
    raise exception 'community_person_missing' using errcode = '22023';
  end if;
end;
$$;

-- ------------------------------------------------------------------ quyền gọi hàm

revoke all on function public.community_is_moderator() from public, anon, authenticated;
revoke all on function public.community_assert_writer() from public, anon, authenticated;
revoke all on function public.community_report_person(uuid, text, text) from public, anon;
revoke all on function public.community_mod_queue(integer, integer) from public, anon;
revoke all on function public.community_mod_reports(uuid) from public, anon;
revoke all on function public.community_mod_resolve(uuid, text) from public, anon;
revoke all on function public.community_mod_restrict(uuid, integer, text) from public, anon;

grant execute on function public.community_report_person(uuid, text, text) to authenticated;
grant execute on function public.community_mod_queue(integer, integer) to authenticated;
grant execute on function public.community_mod_reports(uuid) to authenticated;
grant execute on function public.community_mod_resolve(uuid, text) to authenticated;
grant execute on function public.community_mod_restrict(uuid, integer, text) to authenticated;

-- ------------------------------------------------------------------ GỠ BỎ (chỉ chạy khi muốn bỏ P1; sao lưu trước)
-- drop function if exists public.community_mod_restrict(uuid, integer, text);
-- drop function if exists public.community_mod_resolve(uuid, text);
-- drop function if exists public.community_mod_reports(uuid);
-- drop function if exists public.community_mod_queue(integer, integer);
-- drop function if exists public.community_report_person(uuid, text, text);
-- drop function if exists public.community_assert_writer();
-- drop function if exists public.community_is_moderator();
-- drop table if exists public.community_reports;
-- alter table public.community_persons drop column if exists hidden_at, drop column if exists hidden_reason, drop column if exists hidden_by;
-- alter table public.community_members drop column if exists restricted_until, drop column if exists restricted_reason;
-- (các hàm status / add_person / window / search / branch_heads: áp lại bản P0 để về trạng thái trước)
