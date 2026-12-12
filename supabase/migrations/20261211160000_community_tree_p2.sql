-- Cây cộng đồng — P2: bậc tín nhiệm, sửa có lịch sử + hoàn tác, khoá dữ kiện, người còn sống + nhận hồ sơ
-- (docs/plan-cay-cong-dong.md §4, §5, §9). Cần P0 + P1 trước. Vẫn CHỈ đụng đối tượng `community_*`.
--
-- BẬC (tính trực tiếp từ hoạt động, không lưu — luôn đúng):
--   moderator : admin hệ thống hoặc được chỉ định (community_members.tier = 'moderator')
--   trusted   : ≥ 100 đóng góp hiện hữu, ≥ 30 ngày, tỉ lệ bị ẩn ≤ 5%
--   member    : ≥ 10  đóng góp hiện hữu, ≥ 7  ngày, tỉ lệ bị ẩn ≤ 20%
--   new       : còn lại
-- Hạn mức ghi / ngày: new 20 · member 100 · trusted 300 · moderator 1000.
--
-- QUYỀN SỬA: người tạo / người đã nhận hồ sơ sửa được (trừ khi đã khoá); người khác phải từ bậc member và ghi lý do;
-- bản ghi đã KHOÁ chỉ trusted trở lên sửa. Hoàn tác: member trở lên hoàn tác sửa của chính mình, trusted trở lên hoàn tác của người khác.
--
-- NGƯỜI CÒN SỐNG: chỉ bậc member trở lên thêm được; chỉ người tạo, người đã nhận hồ sơ và Điều hành thấy đủ, người khác thấy nút
-- "Người còn sống" (giữ cấu trúc nhánh) và người đó không có trong Danh bạ. Người tạo cấp MÃ NHẬN HỒ SƠ (dùng một lần, 7 ngày);
-- chính người đó nhập mã để nhận — mỗi tài khoản nhận tối đa một hồ sơ.

-- ------------------------------------------------------------------ bảng / cột

alter table public.community_persons
  add column if not exists locked_at timestamptz,
  add column if not exists locked_by uuid references auth.users (id),
  add column if not exists claimed_by uuid references auth.users (id),
  add column if not exists claimed_at timestamptz;

create index if not exists community_persons_created_by_idx on public.community_persons (created_by);
create unique index if not exists community_persons_one_claim_idx
  on public.community_persons (claimed_by) where claimed_by is not null;

alter table public.community_edits
  add column if not exists reverts bigint references public.community_edits (id);
create index if not exists community_edits_reverts_idx on public.community_edits (reverts) where reverts is not null;

create table public.community_claim_codes (
  code_hash text primary key,                      -- sha256 của mã đã chuẩn hoá; không lưu mã gốc
  person_id uuid not null references public.community_persons (id),
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz,
  used_by uuid references auth.users (id)
);
create index community_claim_codes_person_idx on public.community_claim_codes (person_id);

create table public.community_claim_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  at timestamptz not null default now()
);
create index community_claim_attempts_idx on public.community_claim_attempts (user_id, at desc);

alter table public.community_claim_codes enable row level security;
alter table public.community_claim_attempts enable row level security;

-- ------------------------------------------------------------------ bậc và hạn mức

create or replace function public.community_effective_tier(p_user uuid)
  returns text
  language plpgsql
  stable
  security definer
  set search_path = public, pg_temp
as $$
declare
  m public.community_members;
  v_good integer;
  v_bad integer;
begin
  if p_user = auth.uid() and public.is_platform_admin() then
    return 'moderator';
  end if;
  select * into m from public.community_members where user_id = p_user;
  if not found then return 'new'; end if;
  if m.tier = 'moderator' then return 'moderator'; end if;
  select count(*) filter (where hidden_at is null),
         count(*) filter (where hidden_at is not null and hidden_reason in ('auto', 'living', 'moderator'))
    into v_good, v_bad
    from public.community_persons where created_by = p_user and deleted_at is null;
  if v_good >= 100 and now() - m.created_at >= interval '30 days' and v_bad * 20 <= v_good + v_bad then
    return 'trusted';
  end if;
  if v_good >= 10 and now() - m.created_at >= interval '7 days' and v_bad * 5 <= v_good + v_bad then
    return 'member';
  end if;
  return 'new';
end;
$$;

create or replace function public.community_daily_cap(p_tier text)
  returns integer
  language sql
  immutable
as $$
  select case p_tier when 'moderator' then 1000 when 'trusted' then 300 when 'member' then 100 else 20 end
$$;

create or replace function public.community_take_quota(p_cost integer default 1)
  returns void
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
declare
  used integer;
  v_cap integer := public.community_daily_cap(public.community_effective_tier(auth.uid()));
begin
  insert into public.community_rate as r (user_id, day, n)
  values (auth.uid(), (now() at time zone 'utc')::date, p_cost)
  on conflict (user_id, day) do update set n = r.n + p_cost
  returning n into used;
  if used > v_cap then
    raise exception 'community_quota_exceeded' using errcode = '53400';
  end if;
end;
$$;

-- Một người có được nhìn thấy đầy đủ không? Trả null = thấy; 'hidden' | 'living' = bị che (kèm lý do).
create or replace function public.community_mask_of(p public.community_persons)
  returns text
  language sql
  stable
  security definer
  set search_path = public, pg_temp
as $$
  select case
    when public.community_is_moderator() then null
    when p.hidden_at is not null
         and not coalesce(p.hidden_reason = 'owner' and (p.created_by = auth.uid() or coalesce(p.claimed_by = auth.uid(), false)), false)
      then 'hidden'
    when p.is_living and not (p.created_by = auth.uid() or coalesce(p.claimed_by = auth.uid(), false)) then 'living'
    else null
  end
$$;

-- ------------------------------------------------------------------ sửa hàm P0 / P1

create or replace function public.community_status()
  returns jsonb
  language plpgsql
  stable
  security definer
  set search_path = public, pg_temp
as $$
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
    'allowed', coalesce((select allowed from public.community_members where user_id = auth.uid()), false),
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
    'has_claim', exists (select 1 from public.community_persons where claimed_by = auth.uid())
  );
end;
$$;

-- Báo cáo: trọng số theo bậc hiệu lực (new = 3, còn lại = 5).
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
  v_tier text := public.community_effective_tier(auth.uid());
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
  if not found or public.community_mask_of(v_person) = 'living' then
    raise exception 'community_person_missing' using errcode = '22023';
  end if;

  select created_at into v_member_since from public.community_members where user_id = auth.uid();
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

-- Thêm người: giờ nhận cả người còn sống (từ bậc member), người neo phải nhìn thấy được.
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
  v_tier text;
begin
  perform public.community_assert_writer();
  v_tier := public.community_effective_tier(auth.uid());

  if p_is_living and v_tier not in ('member', 'trusted', 'moderator') then
    raise exception 'community_living_not_allowed' using errcode = '22023';
  end if;
  if p_is_living and p_death_year is not null then
    raise exception 'community_bad_years' using errcode = '22023';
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
    if not found or public.community_mask_of(v_anchor) is not null then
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
    (v_name, v_gender, p_birth_year, p_death_year, coalesce(p_is_living, false),
     nullif(btrim(p_birth_place), ''), nullif(btrim(p_source), ''), auth.uid())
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

-- Cửa sổ: che người bị ẩn / người còn sống theo community_mask_of.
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
        case when t.mk is not null then
          jsonb_build_object(
            'id', t.id,
            'full_name', case t.mk when 'living' then 'Người còn sống' else 'Nội dung đã ẩn' end,
            'gender', t.gender, 'birth_year', null, 'death_year', null, 'is_living', t.mk = 'living',
            'birth_place', null, 'source', null, 'created_by', null,
            'hidden', true, 'masked', t.mk,
            'locked', false, 'mine', false,
            'children_count', t.cc, 'parent_count', t.pc)
        else
          jsonb_build_object(
            'id', t.id, 'full_name', t.full_name, 'gender', t.gender,
            'birth_year', t.birth_year, 'death_year', t.death_year, 'is_living', t.is_living,
            'birth_place', t.birth_place, 'source', t.source, 'created_by', t.created_by,
            'hidden', t.hidden_at is not null, 'masked', null,
            'locked', t.locked_at is not null,
            'mine', (t.created_by = auth.uid() or coalesce(t.claimed_by = auth.uid(), false)),
            'claimed', t.claimed_by is not null,
            'children_count', t.cc, 'parent_count', t.pc)
        end)
      from (
        select p.*, public.community_mask_of(p) as mk,
               (select count(*) from public.community_parent_links l
                  join public.community_persons c on c.id = l.child_id and c.deleted_at is null
                 where l.parent_id = p.id) as cc,
               (select count(*) from public.community_parent_links l where l.child_id = p.id) as pc
          from public.community_persons p where p.id = any (v_ids)
      ) t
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
               where p.deleted_at is null
                 and (v_mod or public.community_mask_of(p) is null)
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
               (p.hidden_at is not null) as hidden, p.is_living,
               (select count(*) from public.community_parent_links l
                  join public.community_persons c on c.id = l.child_id and c.deleted_at is null
                 where l.parent_id = p.id) as children_count
          from public.community_persons p
         where p.deleted_at is null
           and (v_mod or public.community_mask_of(p) is null)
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
               where p.deleted_at is null
                 and (v_mod or public.community_mask_of(p) is null)
                 and (v_gender is null or p.gender = v_gender)
                 and (v_q is null or lower(p.full_name) like lower(v_q) || '%')),
    'items', coalesce((
      select jsonb_agg(row_to_json(t)) from (
        select p.id, p.full_name, p.gender, p.birth_year, p.death_year, p.birth_place, p.source, p.created_at,
               (p.hidden_at is not null) as hidden, p.is_living,
               (select count(*) from public.community_parent_links l
                  join public.community_persons c on c.id = l.child_id and c.deleted_at is null
                 where l.parent_id = p.id) as children_count
          from public.community_persons p
         where p.deleted_at is null
           and (v_mod or public.community_mask_of(p) is null)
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

-- ------------------------------------------------------------------ hàm P2 cho client

-- Sửa một hoặc nhiều trường. p_patch: { full_name, gender, birth_year, death_year, birth_place, source, is_living }.
create or replace function public.community_edit_person(p_id uuid, p_patch jsonb, p_reason text default null)
  returns void
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
declare
  v public.community_persons;
  v_tier text;
  v_mine boolean;
  v_mod boolean := public.community_is_moderator();
  k text;
  v_name text;
  v_gender text;
  v_birth integer;
  v_death integer;
  v_living boolean;
  v_newval jsonb;
  v_reason text := nullif(left(btrim(coalesce(p_reason, '')), 300), '');
begin
  perform public.community_assert_writer();
  if p_patch is null or jsonb_typeof(p_patch) <> 'object' or p_patch = '{}'::jsonb then
    raise exception 'community_bad_field' using errcode = '22023';
  end if;
  for k in select jsonb_object_keys(p_patch) loop
    if k not in ('full_name', 'gender', 'birth_year', 'death_year', 'birth_place', 'source', 'is_living') then
      raise exception 'community_bad_field' using errcode = '22023';
    end if;
  end loop;

  select * into v from public.community_persons where id = p_id and deleted_at is null for update;
  if not found or public.community_mask_of(v) is not null then
    raise exception 'community_person_missing' using errcode = '22023';
  end if;
  v_tier := public.community_effective_tier(auth.uid());
  v_mine := v.created_by = auth.uid() or coalesce(v.claimed_by = auth.uid(), false);

  if v.locked_at is not null and v_tier not in ('trusted', 'moderator') then
    raise exception 'community_locked' using errcode = '42501';
  end if;
  if not v_mine and not v_mod then
    if v_tier not in ('member', 'trusted') then
      raise exception 'community_edit_tier' using errcode = '42501';
    end if;
    if v_reason is null or char_length(v_reason) < 3 then
      raise exception 'community_reason_required' using errcode = '22023';
    end if;
  end if;

  v_name := case when p_patch ? 'full_name' then btrim(coalesce(p_patch->>'full_name', '')) else v.full_name end;
  v_gender := case when p_patch ? 'gender' then p_patch->>'gender' else v.gender end;
  v_birth := case when p_patch ? 'birth_year' then (p_patch->>'birth_year')::integer else v.birth_year end;
  v_death := case when p_patch ? 'death_year' then (p_patch->>'death_year')::integer else v.death_year end;
  v_living := case when p_patch ? 'is_living' then (p_patch->>'is_living')::boolean else v.is_living end;

  if char_length(v_name) < 1 or char_length(v_name) > 120 or v_name like '%://%' then
    raise exception 'community_bad_name' using errcode = '22023';
  end if;
  if v_gender not in ('M', 'F') then
    raise exception 'community_bad_gender' using errcode = '22023';
  end if;
  if v_birth is not null and (v_birth < 1 or v_birth > 2100) or v_death is not null and (v_death < 1 or v_death > 2100) then
    raise exception 'community_bad_years' using errcode = '22023';
  end if;
  if v_birth is not null and v_death is not null and v_death < v_birth then
    raise exception 'community_bad_years' using errcode = '22023';
  end if;
  if v_living and v_death is not null then
    raise exception 'community_bad_years' using errcode = '22023';
  end if;
  -- còn sống → đã mất: ai sửa được cũng được; đã mất → còn sống: chỉ Điều hành.
  if v_living and not v.is_living and not v_mod then
    raise exception 'community_living_not_allowed' using errcode = '22023';
  end if;
  if v_gender <> v.gender and (exists (select 1 from public.community_parent_links where parent_id = p_id)) then
    raise exception 'community_gender_locked' using errcode = '22023';
  end if;
  if p_patch ? 'birth_year' and v_birth is not null then
    if exists (select 1 from public.community_parent_links l
                 join public.community_persons pp on pp.id = l.parent_id
                where l.child_id = p_id and pp.birth_year is not null and pp.birth_year >= v_birth)
       or exists (select 1 from public.community_parent_links l
                    join public.community_persons cc on cc.id = l.child_id
                   where l.parent_id = p_id and cc.birth_year is not null and cc.birth_year <= v_birth) then
      raise exception 'community_parent_younger' using errcode = '22023';
    end if;
  end if;

  perform public.community_take_quota(1);

  for k in select jsonb_object_keys(p_patch) loop
    v_newval := coalesce(
      case when k in ('full_name', 'birth_place', 'source')
           then to_jsonb(nullif(btrim(coalesce(p_patch->>k, '')), ''))
           else p_patch -> k end,
      'null'::jsonb);
    if coalesce(to_jsonb(v) -> k, 'null'::jsonb) is distinct from v_newval then
      insert into public.community_edits (person_id, action, field, old_value, new_value, reason, by_user)
      values (p_id, 'edit', k, coalesce(to_jsonb(v) -> k, 'null'::jsonb), v_newval, v_reason, auth.uid());
    end if;
  end loop;

  update public.community_persons
     set full_name = v_name,
         gender = v_gender,
         birth_year = v_birth,
         death_year = v_death,
         is_living = v_living,
         birth_place = case when p_patch ? 'birth_place' then nullif(btrim(coalesce(p_patch->>'birth_place', '')), '') else birth_place end,
         source = case when p_patch ? 'source' then nullif(btrim(coalesce(p_patch->>'source', '')), '') else source end,
         updated_at = now()
   where id = p_id;
end;
$$;

-- Lịch sử thay đổi của một người (không lộ danh tính: chỉ "mine" và bậc của người sửa).
create or replace function public.community_person_history(p_id uuid, p_limit integer default 30)
  returns jsonb
  language plpgsql
  stable
  security definer
  set search_path = public, pg_temp
as $$
declare
  v public.community_persons;
  v_limit integer := greatest(1, least(coalesce(p_limit, 30), 100));
begin
  perform public.community_assert_member();
  select * into v from public.community_persons where id = p_id and deleted_at is null;
  if not found or public.community_mask_of(v) is not null then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', e.id, 'action', e.action, 'field', e.field,
             'old', e.old_value, 'new', e.new_value, 'reason', e.reason, 'at', e.at,
             'mine', e.by_user = auth.uid(),
             'by_tier', public.community_effective_tier(e.by_user),
             'reverts', e.reverts,
             'reverted', exists (select 1 from public.community_edits r where r.reverts = e.id)
           ) order by e.at desc, e.id desc)
      from (select * from public.community_edits where person_id = p_id order by at desc, id desc limit v_limit) e
  ), '[]'::jsonb);
end;
$$;

-- Hoàn tác một lần sửa: chỉ khi giá trị hiện tại vẫn là giá trị mà lần sửa đó đã đặt (không đè lên sửa mới hơn).
create or replace function public.community_revert_edit(p_edit bigint)
  returns void
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
declare
  e public.community_edits;
  v public.community_persons;
  v_tier text;
begin
  perform public.community_assert_writer();
  select * into e from public.community_edits where id = p_edit and action = 'edit' and field is not null;
  if not found then
    raise exception 'community_edit_missing' using errcode = '22023';
  end if;
  select * into v from public.community_persons where id = e.person_id and deleted_at is null for update;
  if not found or public.community_mask_of(v) is not null then
    raise exception 'community_person_missing' using errcode = '22023';
  end if;
  v_tier := public.community_effective_tier(auth.uid());
  if v_tier not in ('member', 'trusted', 'moderator') then
    raise exception 'community_edit_tier' using errcode = '42501';
  end if;
  if e.by_user <> auth.uid() and v_tier not in ('trusted', 'moderator') then
    raise exception 'community_edit_tier' using errcode = '42501';
  end if;
  if v.locked_at is not null and v_tier not in ('trusted', 'moderator') then
    raise exception 'community_locked' using errcode = '42501';
  end if;
  if exists (select 1 from public.community_edits where reverts = p_edit) then
    raise exception 'community_already_reverted' using errcode = '23505';
  end if;
  if (to_jsonb(v) -> e.field) is distinct from e.new_value then
    raise exception 'community_revert_conflict' using errcode = '40001';
  end if;

  perform public.community_take_quota(1);

  update public.community_persons set
    full_name = case when e.field = 'full_name' then e.old_value #>> '{}' else full_name end,
    gender = case when e.field = 'gender' then e.old_value #>> '{}' else gender end,
    birth_year = case when e.field = 'birth_year' then (e.old_value #>> '{}')::integer else birth_year end,
    death_year = case when e.field = 'death_year' then (e.old_value #>> '{}')::integer else death_year end,
    birth_place = case when e.field = 'birth_place' then e.old_value #>> '{}' else birth_place end,
    source = case when e.field = 'source' then e.old_value #>> '{}' else source end,
    is_living = case when e.field = 'is_living' then (e.old_value #>> '{}')::boolean else is_living end,
    updated_at = now()
  where id = e.person_id;

  insert into public.community_edits (person_id, action, field, old_value, new_value, by_user, reverts)
  values (e.person_id, 'revert', e.field, e.new_value, e.old_value, auth.uid(), p_edit);
end;
$$;

-- Khoá / mở khoá dữ kiện (chỉ trusted trở lên; muốn khoá phải có nguồn).
create or replace function public.community_set_lock(p_id uuid, p_locked boolean)
  returns void
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
declare
  v public.community_persons;
  v_tier text;
begin
  perform public.community_assert_writer();
  v_tier := public.community_effective_tier(auth.uid());
  if v_tier not in ('trusted', 'moderator') then
    raise exception 'community_edit_tier' using errcode = '42501';
  end if;
  select * into v from public.community_persons where id = p_id and deleted_at is null for update;
  if not found or public.community_mask_of(v) is not null then
    raise exception 'community_person_missing' using errcode = '22023';
  end if;
  if p_locked and coalesce(btrim(v.source), '') = '' then
    raise exception 'community_lock_needs_source' using errcode = '22023';
  end if;
  update public.community_persons
     set locked_at = case when p_locked then now() end,
         locked_by = case when p_locked then auth.uid() end,
         updated_at = now()
   where id = p_id;
  insert into public.community_edits (person_id, action, by_user)
  values (p_id, case when p_locked then 'lock' else 'unlock' end, auth.uid());
end;
$$;

-- Người tạo / người đã nhận hồ sơ tự ẩn (hoặc hiện lại) hồ sơ của mình. Điều hành đã ẩn thì chủ không tự hiện lại được.
create or replace function public.community_owner_hide(p_id uuid, p_hide boolean)
  returns void
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
declare
  v public.community_persons;
begin
  perform public.community_assert_writer();
  select * into v from public.community_persons where id = p_id and deleted_at is null for update;
  if not found or (v.created_by <> auth.uid() and v.claimed_by is distinct from auth.uid()) then
    raise exception 'community_person_missing' using errcode = '22023';
  end if;
  if p_hide then
    update public.community_persons
       set hidden_at = coalesce(hidden_at, now()),
           hidden_reason = coalesce(hidden_reason, 'owner'),
           hidden_by = coalesce(hidden_by, auth.uid()), updated_at = now()
     where id = p_id;
  else
    if v.hidden_reason is distinct from 'owner' and v.hidden_at is not null then
      raise exception 'community_locked' using errcode = '42501';
    end if;
    update public.community_persons
       set hidden_at = null, hidden_reason = null, hidden_by = null, updated_at = now()
     where id = p_id;
  end if;
  insert into public.community_edits (person_id, action, field, by_user)
  values (p_id, case when p_hide then 'hide' else 'unhide' end, 'owner', auth.uid());
end;
$$;

-- Cấp MÃ nhận hồ sơ cho một người còn sống (người tạo hoặc Điều hành). Mã hiện MỘT lần, lưu dạng băm, dùng một lần, 7 ngày.
create or replace function public.community_claim_code_create(p_id uuid)
  returns text
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
declare
  v public.community_persons;
  v_code text;
begin
  perform public.community_assert_writer();
  select * into v from public.community_persons where id = p_id and deleted_at is null;
  if not found or public.community_mask_of(v) is not null or not v.is_living then
    raise exception 'community_person_missing' using errcode = '22023';
  end if;
  if v.created_by <> auth.uid() and not public.community_is_moderator() then
    raise exception 'community_edit_tier' using errcode = '42501';
  end if;
  if v.claimed_by is not null then
    raise exception 'community_already_claimed' using errcode = '23505';
  end if;
  perform public.community_take_quota(1);
  -- hết hiệu lực các mã cũ chưa dùng của người này
  update public.community_claim_codes set expires_at = now()
   where person_id = p_id and used_at is null and expires_at > now();
  v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  insert into public.community_claim_codes (code_hash, person_id, created_by, expires_at)
  values (encode(sha256(convert_to(v_code, 'UTF8')), 'hex'), p_id, auth.uid(), now() + interval '7 days');
  return substr(v_code, 1, 5) || '-' || substr(v_code, 6, 5);
end;
$$;

-- Nhập mã để nhận hồ sơ của chính mình. Sai quá 10 lần / 24 giờ thì khoá thử tiếp.
create or replace function public.community_claim_redeem(p_code text)
  returns uuid
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
declare
  v_norm text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  c public.community_claim_codes;
begin
  perform public.community_assert_writer();
  if (select count(*) from public.community_claim_attempts
       where user_id = auth.uid() and at > now() - interval '24 hours') >= 10 then
    raise exception 'community_quota_exceeded' using errcode = '53400';
  end if;
  if exists (select 1 from public.community_persons where claimed_by = auth.uid()) then
    raise exception 'community_already_claimed' using errcode = '23505';
  end if;

  select * into c from public.community_claim_codes
   where code_hash = encode(sha256(convert_to(v_norm, 'UTF8')), 'hex')
     and used_at is null and expires_at > now()
   for update;
  if not found then
    insert into public.community_claim_attempts (user_id) values (auth.uid());
    raise exception 'community_bad_code' using errcode = '22023';
  end if;
  if exists (select 1 from public.community_persons where id = c.person_id and claimed_by is not null) then
    raise exception 'community_already_claimed' using errcode = '23505';
  end if;

  update public.community_claim_codes set used_at = now(), used_by = auth.uid() where code_hash = c.code_hash;
  update public.community_persons
     set claimed_by = auth.uid(), claimed_at = now(), updated_at = now()
   where id = c.person_id;
  insert into public.community_edits (person_id, action, by_user)
  values (c.person_id, 'claim', auth.uid());
  return c.person_id;
end;
$$;

-- ------------------------------------------------------------------ quyền gọi hàm

revoke all on function public.community_effective_tier(uuid) from public, anon;
revoke all on function public.community_daily_cap(text) from public, anon;
revoke all on function public.community_mask_of(public.community_persons) from public, anon;
revoke all on function public.community_edit_person(uuid, jsonb, text) from public, anon;
revoke all on function public.community_person_history(uuid, integer) from public, anon;
revoke all on function public.community_revert_edit(bigint) from public, anon;
revoke all on function public.community_set_lock(uuid, boolean) from public, anon;
revoke all on function public.community_owner_hide(uuid, boolean) from public, anon;
revoke all on function public.community_claim_code_create(uuid) from public, anon;
revoke all on function public.community_claim_redeem(text) from public, anon;

grant execute on function public.community_edit_person(uuid, jsonb, text) to authenticated;
grant execute on function public.community_person_history(uuid, integer) to authenticated;
grant execute on function public.community_revert_edit(bigint) to authenticated;
grant execute on function public.community_set_lock(uuid, boolean) to authenticated;
grant execute on function public.community_owner_hide(uuid, boolean) to authenticated;
grant execute on function public.community_claim_code_create(uuid) to authenticated;
grant execute on function public.community_claim_redeem(text) to authenticated;
-- mask_of / daily_cap là hàm nội bộ cho các hàm khác (security definer) — giữ ở trạng thái mặc định của owner, không cấp cho client.
revoke all on function public.community_mask_of(public.community_persons) from authenticated;
revoke all on function public.community_daily_cap(text) from authenticated;
revoke all on function public.community_effective_tier(uuid) from authenticated;

-- ------------------------------------------------------------------ GỠ BỎ (chỉ chạy khi muốn bỏ P2; sao lưu trước)
-- drop function if exists public.community_claim_redeem(text);
-- drop function if exists public.community_claim_code_create(uuid);
-- drop function if exists public.community_owner_hide(uuid, boolean);
-- drop function if exists public.community_set_lock(uuid, boolean);
-- drop function if exists public.community_revert_edit(bigint);
-- drop function if exists public.community_person_history(uuid, integer);
-- drop function if exists public.community_edit_person(uuid, jsonb, text);
-- drop function if exists public.community_mask_of(public.community_persons);
-- drop function if exists public.community_daily_cap(text);
-- drop function if exists public.community_effective_tier(uuid);
-- drop table if exists public.community_claim_attempts, public.community_claim_codes;
-- alter table public.community_edits drop column if exists reverts;
-- alter table public.community_persons drop column if exists locked_at, drop column if exists locked_by,
--   drop column if exists claimed_by, drop column if exists claimed_at;
-- (các hàm status / report / add_person / window / search / branch_heads / take_quota: áp lại bản P1 / P0 để về trạng thái trước)
