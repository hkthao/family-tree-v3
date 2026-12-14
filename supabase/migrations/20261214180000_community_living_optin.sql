-- Rollback trong một giao dịch: trước tiên thu hồi quyền công khai của các bản sao còn sống.
--   update public.community_persons
--      set full_name = coalesce(public.community_origin_short_name(full_name), 'Người còn sống'),
--          birth_year = null, birth_place = null, death_year = null,
--          origin_living_public = false,
--          hidden_at = coalesce(hidden_at, now()),
--          hidden_reason = case when hidden_at is null then 'origin' else hidden_reason end
--    where origin_person_id is not null and is_living;
-- Khôi phục các hàm CREATE OR REPLACE từ bản chụp production trước migration,
-- cùng quyền EXECUTE cũ. Drop community_import_clan(uuid, boolean, boolean, boolean, boolean, boolean),
-- community_clan_import_preferences(uuid), các helper bên dưới, bảng
-- community_clan_import_settings, constraint community_origin_living_no_death
-- và cột community_persons.origin_living_public. Cuối cùng reload schema PostgREST.

create table public.community_clan_import_settings (
  clan_id uuid primary key references public.clans(id) on delete cascade,
  include_living boolean not null default false,
  abbreviate_name boolean not null default true,
  hide_birth_year boolean not null default true,
  hide_birth_place boolean not null default true
);

alter table public.community_clan_import_settings enable row level security;
revoke all on table public.community_clan_import_settings from public, anon, authenticated;

alter table public.community_persons
  add column origin_living_public boolean not null default false,
  add constraint community_origin_living_no_death
    check (origin_person_id is null or not is_living or death_year is null);

-- Giá trị công khai duy nhất của tên viết tắt. Giữ nguyên dấu tiếng Việt.
create function public.community_origin_short_name(p_name text)
returns text
language sql immutable strict
set search_path = public, pg_temp
as $$
  select left(string_agg(case when n = 1 then word else left(word, 1) || '.' end, ' ' order by n), 120)
    from regexp_split_to_table(p_name, '[[:space:]]+') with ordinality as words(word, n)
   where word <> ''
$$;

-- Cả lần nhập đầu và đồng bộ đều lấy cột hiển thị từ cùng một phép chiếu.
create function public.community_origin_fields(
  p public.persons, p_abbreviate boolean, p_hide_year boolean, p_hide_place boolean
)
returns table (full_name text, birth_year integer, death_year integer, birth_place text)
language sql immutable strict
set search_path = public, pg_temp
as $$
  select case when p.is_living and p_abbreviate then public.community_origin_short_name(p.full_name)
              else left(btrim(p.full_name), 120) end,
         case when not p.is_living or not p_hide_year then public.community_year_of(p.birth_date) end,
         case when not p.is_living and public.community_year_of(p.death_date) >= coalesce(public.community_year_of(p.birth_date), 0)
              then public.community_year_of(p.death_date) end,
         case when not p.is_living or not p_hide_place then nullif(left(btrim(p.birth_place), 160), '') end
$$;

create function public.community_clan_import_preferences(p_clan uuid)
returns jsonb
language plpgsql stable security definer
set search_path = public, pg_temp
as $$
begin
  -- Chủ dòng họ hoặc admin hệ thống.
  if auth.uid() is null or (not public.is_platform_admin() and not exists (
    select 1 from public.clans where id = p_clan and owner_id = auth.uid()
  )) then
    raise exception 'community_clan_owner_only' using errcode = '42501';
  end if;

  return (
    select jsonb_build_object(
      'include_living', coalesce(s.include_living, false),
      'abbreviate_name', coalesce(s.abbreviate_name, true),
      'hide_birth_year', coalesce(s.hide_birth_year, true),
      'hide_birth_place', coalesce(s.hide_birth_place, true),
      'has_imported_people', exists (
        select 1 from public.community_persons p
         where p.origin_clan_id = c.id and p.origin_person_id is not null and p.deleted_at is null
      )
    )
    from (values (p_clan)) c(id)
    left join public.community_clan_import_settings s on s.clan_id = c.id
  );
end;
$$;

CREATE OR REPLACE FUNCTION public.community_sync_origin(p_clan uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
 SET statement_timeout TO '120s'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_updated integer;
  v_retired integer;
  v_hidden integer;
begin
  if v_uid is not null and not public.is_platform_admin() then
    if p_clan is null or not exists (select 1 from public.clans where id = p_clan and owner_id = v_uid) then
      raise exception 'community_clan_owner_only' using errcode = '42501';
    end if;
  end if;

  -- Tuần tự hoá với import và thay đổi chế độ công khai của mỗi dòng họ.
  perform 1 from public.clans cl
   where (p_clan is not null and cl.id = p_clan)
      or (p_clan is null and exists (select 1 from public.community_persons c where c.origin_clan_id = cl.id))
   order by cl.id for no key update;

  if v_uid is not null and not public.is_platform_admin()
     and not exists (select 1 from public.clans where id = p_clan and owner_id = v_uid) then
    raise exception 'community_clan_owner_only' using errcode = '42501';
  end if;

  with origins as (
    select c.id, p.id is null as retired,
           coalesce(p.is_living, c.is_living) as living,
           coalesce(cl.visibility = 'public' and cl.public_show_tree, false) as clan_public,
           coalesce(cl.visibility = 'public' and cl.public_show_tree and s.include_living
                    and p.is_living and p.full_name ~ '[^[:space:]]', false) as living_public,
           f.full_name, f.birth_year, f.death_year, f.birth_place,
           left('Danh bạ dòng họ ' || cl.name, 500) as clan_source
      from public.community_persons c
      left join public.clans cl on cl.id = c.origin_clan_id
      left join public.community_clan_import_settings s on s.clan_id = cl.id
      left join public.persons p on p.id = c.origin_person_id and p.clan_id = cl.id and p.deleted_at is null
      left join lateral public.community_origin_fields(
        p,
        not coalesce(cl.visibility = 'public' and cl.public_show_tree and s.include_living
                     and not s.abbreviate_name, false),
        not coalesce(cl.visibility = 'public' and cl.public_show_tree and s.include_living
                     and not s.hide_birth_year, false),
        not coalesce(cl.visibility = 'public' and cl.public_show_tree and s.include_living
                     and not s.hide_birth_place, false)
      ) f on case when p.is_living then p.full_name ~ '[^[:space:]]' else btrim(p.full_name) <> '' end
     where c.origin_person_id is not null
       and (p_clan is null or c.origin_clan_id = p_clan)
  ), desired as (
    select c.id, o.living, o.living_public,
           case when o.living then coalesce(o.full_name, public.community_origin_short_name(c.full_name), 'Người còn sống')
                when o.clan_public then coalesce(o.full_name, c.full_name) else c.full_name end as full_name,
           case when o.living then case when o.living_public then o.birth_year end
                when o.clan_public and o.full_name is not null then o.birth_year else c.birth_year end as birth_year,
           case when o.living then null
                when o.clan_public and o.full_name is not null then o.death_year else c.death_year end as death_year,
           case when o.living then case when o.living_public then o.birth_place end
                when o.clan_public and o.full_name is not null then o.birth_place else c.birth_place end as birth_place,
           case when o.living then coalesce(o.clan_source, 'Danh bạ dòng họ') else c.source end as source,
           case when o.retired then coalesce(c.origin_retired_at, now()) when o.living then null
                else c.origin_retired_at end as retired_at,
           not o.clan_public or (o.living and not o.living_public) as hide,
           c.hidden_at is null as was_visible,
           c.origin_retired_at is null and o.retired as newly_retired
      from origins o join public.community_persons c on c.id = o.id
  ), upd as (
    update public.community_persons c
       set full_name = d.full_name, birth_year = d.birth_year, death_year = d.death_year,
           birth_place = d.birth_place, source = d.source, is_living = d.living,
           origin_living_public = d.living_public, origin_retired_at = d.retired_at,
           hidden_at = case when d.hide then coalesce(c.hidden_at, now())
                            when c.hidden_reason = 'origin' then null else c.hidden_at end,
           hidden_reason = case when d.hide and c.hidden_at is null then 'origin'
                                when not d.hide and c.hidden_reason = 'origin' then null else c.hidden_reason end,
           hidden_by = case when (d.hide and c.hidden_at is null) or
                                 (not d.hide and c.hidden_reason = 'origin') then null else c.hidden_by end,
           origin_synced_at = now(), updated_at = now()
      from desired d
     where c.id = d.id
       and ((c.full_name, c.birth_year, c.death_year, c.birth_place, c.source, c.is_living,
             c.origin_living_public, c.origin_retired_at) is distinct from
            (d.full_name, d.birth_year, d.death_year, d.birth_place, d.source, d.living,
             d.living_public, d.retired_at)
         or (d.hide and c.hidden_at is null)
         or (not d.hide and c.hidden_reason = 'origin'))
    returning d.newly_retired, d.hide and d.was_visible as newly_hidden,
              c.deleted_at is null as active
  )
  select count(*) filter (where active and not newly_retired and not newly_hidden),
         count(*) filter (where active and newly_retired),
         count(*) filter (where active and newly_hidden)
    into v_updated, v_retired, v_hidden from upd;

  return jsonb_build_object('updated', v_updated, 'retired', v_retired, 'hidden', v_hidden);
end;
$function$;

-- NULL dùng lựa chọn đã lưu. Khi chưa có lựa chọn, chỉ nhập người đã mất.
drop function public.community_import_clan(uuid);
CREATE OR REPLACE FUNCTION public.community_import_clan(
  p_clan uuid,
  p_include_living boolean DEFAULT NULL,
  p_abbreviate_name boolean DEFAULT true,
  p_hide_birth_year boolean DEFAULT true,
  p_hide_birth_place boolean DEFAULT true,
  p_living_consent boolean DEFAULT false
)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
 SET statement_timeout TO '60s'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_clan record;
  v_settings public.community_clan_import_settings;
  v_include_living boolean;
  v_persons integer;
  v_parents integer;
  v_spouses integer;
  v_skipped_living integer;
  v_skipped_other integer;
begin
  perform public.community_assert_writer();

  select id, name, owner_id, visibility, public_show_tree into v_clan from public.clans where id = p_clan for no key update;
  if not found then
    raise exception 'community_clan_missing' using errcode = '22023';
  end if;
  -- Chủ dòng họ hoặc admin hệ thống.
  if v_clan.owner_id is distinct from v_uid and not public.is_platform_admin() then
    raise exception 'community_clan_owner_only' using errcode = '42501';
  end if;
  if v_clan.visibility is distinct from 'public' or not coalesce(v_clan.public_show_tree, false) then
    raise exception 'community_clan_not_public' using errcode = '22023';
  end if;

  if p_include_living is not null then
    if p_include_living and p_living_consent is distinct from true then
      raise exception 'community_living_consent_required' using errcode = '22023';
    end if;
    insert into public.community_clan_import_settings
      (clan_id, include_living, abbreviate_name, hide_birth_year, hide_birth_place)
    values (p_clan, p_include_living, coalesce(p_abbreviate_name, true),
            coalesce(p_hide_birth_year, true), coalesce(p_hide_birth_place, true))
    on conflict (clan_id) do update set
      include_living = excluded.include_living, abbreviate_name = excluded.abbreviate_name,
      hide_birth_year = excluded.hide_birth_year, hide_birth_place = excluded.hide_birth_place;
  end if;

  select * into v_settings from public.community_clan_import_settings where clan_id = p_clan;
  v_include_living := coalesce(v_settings.include_living, false);

  select count(*) filter (where is_living and not v_include_living),
         count(*) filter (where (not is_living and (gender not in ('M', 'F') or btrim(full_name) = ''))
                           or (v_include_living and is_living
                               and (gender not in ('M', 'F') or full_name !~ '[^[:space:]]')))
    into v_skipped_living, v_skipped_other
    from public.persons where clan_id = p_clan and deleted_at is null;

  with ins as (
    insert into public.community_persons
      (full_name, gender, birth_year, death_year, is_living, birth_place, source, created_by,
       locked_at, locked_by, origin_clan_id, origin_person_id, origin_synced_at, origin_living_public)
    select f.full_name, p.gender, f.birth_year, f.death_year, p.is_living, f.birth_place,
           left('Danh bạ dòng họ ' || v_clan.name, 500), v_uid,
           now(), v_uid, p_clan, p.id, now(), p.is_living
      from public.persons p
      cross join lateral public.community_origin_fields(
        p, coalesce(v_settings.abbreviate_name, true),
        coalesce(v_settings.hide_birth_year, true), coalesce(v_settings.hide_birth_place, true)
      ) f
     where p.clan_id = p_clan and p.deleted_at is null and (not p.is_living or v_include_living)
       and p.gender in ('M', 'F')
       and (case when p.is_living then p.full_name ~ '[^[:space:]]' else btrim(p.full_name) <> '' end)
       and not exists (select 1 from public.community_persons c where c.origin_person_id = p.id)
    returning 1
  )
  select count(*) into v_persons from ins;

  if p_include_living is not null then
    perform public.community_sync_origin(p_clan);
  end if;

  with ins as (
    insert into public.community_parent_links (child_id, parent_id, role, created_by)
    select cc.id, cp.id, r.role, v_uid
      from public.persons p
      join public.families f on f.id = p.birth_family_id and f.deleted_at is null
      join public.community_persons cc on cc.origin_person_id = p.id
      cross join lateral (values ('father', f.husband_id), ('mother', f.wife_id)) as r(role, parent_origin)
      join public.community_persons cp on cp.origin_person_id = r.parent_origin
     where p.clan_id = p_clan and p.deleted_at is null and cc.id <> cp.id
       and (v_include_living or (not cc.is_living and not cp.is_living))
    on conflict do nothing
    returning 1
  )
  select count(*) into v_parents from ins;

  with ins as (
    insert into public.community_spouse_links (a_id, b_id, created_by)
    select least(ch.id, cw.id), greatest(ch.id, cw.id), v_uid
      from public.families f
      join public.community_persons ch on ch.origin_person_id = f.husband_id
      join public.community_persons cw on cw.origin_person_id = f.wife_id
     where f.clan_id = p_clan and f.deleted_at is null and ch.id <> cw.id
       and (v_include_living or (not ch.is_living and not cw.is_living))
    on conflict do nothing
    returning 1
  )
  select count(*) into v_spouses from ins;

  return jsonb_build_object(
    'imported', v_persons, 'parent_links', v_parents, 'spouse_links', v_spouses,
    'skipped_living', v_skipped_living, 'skipped_other', v_skipped_other);
end;
$function$;

revoke all on function public.community_origin_short_name(text) from public, anon, authenticated;
revoke all on function public.community_origin_fields(public.persons, boolean, boolean, boolean) from public, anon, authenticated;
revoke all on function public.community_clan_import_preferences(uuid) from public, anon;
revoke all on function public.community_import_clan(uuid, boolean, boolean, boolean, boolean, boolean) from public, anon;
revoke all on function public.community_sync_origin(uuid) from public, anon;
grant execute on function public.community_clan_import_preferences(uuid) to authenticated;
grant execute on function public.community_import_clan(uuid, boolean, boolean, boolean, boolean, boolean) to authenticated;
grant execute on function public.community_sync_origin(uuid) to authenticated;

CREATE OR REPLACE FUNCTION public.community_mask_of(p community_persons)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select case
    when p.is_living and p.origin_person_id is not null and not p.origin_living_public then 'hidden'
    when public.community_is_moderator() then null
    when p.hidden_at is not null
         and not coalesce(p.hidden_reason = 'owner' and (p.created_by = auth.uid() or coalesce(p.claimed_by = auth.uid(), false)), false)
      then 'hidden'
    when p.is_living and not p.origin_living_public and not coalesce(p.created_by = auth.uid() or p.claimed_by = auth.uid(), false) then 'living'
    else null
  end
$function$;

CREATE OR REPLACE FUNCTION public.community_visible(p community_persons, p_uid uuid, p_mod boolean)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
AS $function$
  select not (p.is_living and p.origin_person_id is not null and not p.origin_living_public)
      and (p_mod or (
        (p.hidden_at is null
          or coalesce(p.hidden_reason = 'owner' and (p.created_by = p_uid or coalesce(p.claimed_by = p_uid, false)), false))
        and (not p.is_living or p.origin_living_public or coalesce(p.created_by = p_uid or p.claimed_by = p_uid, false))
      ))
$function$;

CREATE OR REPLACE FUNCTION public.community_window(p_center uuid, p_up integer DEFAULT 3, p_down integer DEFAULT 3, p_limit integer DEFAULT 300)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_up integer := greatest(0, least(coalesce(p_up, 3), 8));
  v_down integer := greatest(0, least(coalesce(p_down, 3), 8));
  v_limit integer := greatest(10, least(coalesce(p_limit, 300), 600));
  v_ids uuid[];
  v_truncated boolean := false;
begin
  perform public.community_assert_viewer(1);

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
            'claimed', t.claimed_by is not null, 'origin_clan', t.origin_clan_id, 'origin_person', case when not t.is_living then t.origin_person_id end, 'origin_retired', t.origin_retired_at is not null,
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
$function$;

CREATE OR REPLACE FUNCTION public.community_person_roles()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  perform public.community_assert_viewer(2);
  return coalesce((
    select jsonb_object_agg(p.id, p.role)
    from public.community_persons p
    where p.role is not null and p.deleted_at is null
      and (auth.uid() is not null or ((not p.is_living or p.origin_living_public) and p.hidden_at is null))
      and public.community_mask_of(p) is null
  ), '{}'::jsonb);
end;
$function$;

-- Các trường hồ sơ của bản sao đang sống chỉ được đồng bộ từ danh bạ.

CREATE OR REPLACE FUNCTION public.community_edit_person(p_id uuid, p_patch jsonb, p_reason text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
  if v.origin_person_id is not null and (v.is_living or p_patch ? 'is_living') then
    raise exception 'community_origin_managed' using errcode = '42501';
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
$function$;

CREATE OR REPLACE FUNCTION public.community_revert_edit(p_edit bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
  if v.origin_person_id is not null and (v.is_living or e.field = 'is_living') then
    raise exception 'community_origin_managed' using errcode = '42501';
  end if;
  v_tier := public.community_effective_tier(auth.uid());
  if v_tier not in ('member', 'trusted', 'moderator') then
    raise exception 'community_edit_tier' using errcode = '42501';
  end if;
  if (e.by_user <> auth.uid() or e.field = 'role') and v_tier not in ('trusted', 'moderator') then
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
    role = case when e.field = 'role' then e.old_value #>> '{}' else role end,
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
$function$;

CREATE OR REPLACE FUNCTION public.community_merge(p_keep uuid, p_dup uuid, p_reason text DEFAULT NULL::text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  k public.community_persons;
  d public.community_persons;
  v_tier text;
  v_snap jsonb;
  v_id bigint;
  r record;
  v_other uuid;
begin
  perform public.community_assert_writer();
  v_tier := public.community_effective_tier(auth.uid());
  if v_tier not in ('trusted', 'moderator') then
    raise exception 'community_edit_tier' using errcode = '42501';
  end if;
  if p_keep = p_dup then raise exception 'community_bad_action' using errcode = '22023'; end if;

  -- khoá theo thứ tự id để tránh khoá chéo
  perform 1 from public.community_persons where id in (p_keep, p_dup) order by id for update;
  select * into k from public.community_persons where id = p_keep and deleted_at is null and merged_into is null;
  select * into d from public.community_persons where id = p_dup and deleted_at is null and merged_into is null;
  if k.id is null or d.id is null or public.community_mask_of(k) is not null or public.community_mask_of(d) is not null then
    raise exception 'community_person_missing' using errcode = '22023';
  end if;
  if (k.is_living and k.origin_person_id is not null) or (d.is_living and d.origin_person_id is not null) then
    raise exception 'community_origin_managed' using errcode = '42501';
  end if;
  if k.gender <> d.gender then raise exception 'community_merge_mismatch' using errcode = '22023'; end if;
  if k.is_living <> d.is_living then raise exception 'community_merge_mismatch' using errcode = '22023'; end if;
  if d.locked_at is not null and k.locked_at is null and v_tier <> 'moderator' then
    raise exception 'community_merge_direction' using errcode = '22023';
  end if;
  if public.community_is_ancestor(k.id, d.id) or public.community_is_ancestor(d.id, k.id) then
    raise exception 'community_merge_related' using errcode = '22023';
  end if;

  perform public.community_take_quota(1);

  v_snap := jsonb_build_object(
    'keep', to_jsonb(k), 'dup', to_jsonb(d),
    'dup_parent_links', coalesce((select jsonb_agg(to_jsonb(l)) from public.community_parent_links l
                                   where l.child_id = d.id or l.parent_id = d.id), '[]'::jsonb),
    'keep_parent_links', coalesce((select jsonb_agg(to_jsonb(l)) from public.community_parent_links l
                                    where l.child_id = k.id), '[]'::jsonb),
    'dup_spouse_links', coalesce((select jsonb_agg(to_jsonb(s)) from public.community_spouse_links s
                                   where s.a_id = d.id or s.b_id = d.id), '[]'::jsonb),
    'keep_spouse_links', coalesce((select jsonb_agg(to_jsonb(s)) from public.community_spouse_links s
                                    where s.a_id = k.id or s.b_id = k.id), '[]'::jsonb),
    'comments', coalesce((select jsonb_agg(c.id) from public.community_comments c where c.person_id = d.id), '[]'::jsonb)
  );

  -- liên kết cha mẹ của bản bị gộp: chuyển sang bản giữ nếu vai còn trống, ngược lại bỏ
  for r in select * from public.community_parent_links where child_id = d.id loop
    if exists (select 1 from public.community_parent_links where child_id = k.id and role = r.role) then
      delete from public.community_parent_links where child_id = d.id and role = r.role;
    else
      update public.community_parent_links set child_id = k.id where child_id = d.id and role = r.role;
    end if;
  end loop;
  -- bản bị gộp là cha / mẹ của ai thì nay thành con của bản giữ
  update public.community_parent_links set parent_id = k.id where parent_id = d.id;
  -- vợ / chồng
  for r in select * from public.community_spouse_links where a_id = d.id or b_id = d.id loop
    v_other := case when r.a_id = d.id then r.b_id else r.a_id end;
    delete from public.community_spouse_links where a_id = r.a_id and b_id = r.b_id;
    if v_other <> k.id and not exists (select 1 from public.community_spouse_links
                                        where a_id = least(k.id, v_other) and b_id = greatest(k.id, v_other)) then
      insert into public.community_spouse_links (a_id, b_id, created_by)
      values (least(k.id, v_other), greatest(k.id, v_other), r.created_by);
    end if;
  end loop;
  update public.community_comments set person_id = k.id where person_id = d.id;
  -- điền chỗ trống của bản giữ bằng dữ liệu bản bị gộp
  update public.community_persons set
    birth_year = coalesce(birth_year, d.birth_year),
    death_year = coalesce(death_year, d.death_year),
    birth_place = coalesce(birth_place, d.birth_place),
    source = coalesce(source, d.source),
    updated_at = now()
   where id = k.id;
  update public.community_persons
     set deleted_at = now(), deleted_by = auth.uid(), merged_into = k.id, updated_at = now()
   where id = d.id;

  insert into public.community_merges (keep_id, dup_id, by_user, reason, snapshot)
  values (k.id, d.id, auth.uid(), nullif(left(btrim(coalesce(p_reason, '')), 300), ''), v_snap)
  returning id into v_id;
  insert into public.community_edits (person_id, action, field, new_value, reason, by_user)
  values (k.id, 'merge', null, jsonb_build_object('merge_id', v_id, 'dup_name', d.full_name),
          nullif(left(btrim(coalesce(p_reason, '')), 300), ''), auth.uid());
  perform public.community_notify(d.created_by, 'merged', k.id, null);
  return v_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.community_unmerge(p_merge bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  m public.community_merges;
  v_tier text;
  s jsonb;
  x jsonb;
  k_id uuid;
  d_id uuid;
begin
  perform public.community_assert_writer();
  v_tier := public.community_effective_tier(auth.uid());
  select * into m from public.community_merges where id = p_merge and undone_at is null for update;
  if not found then raise exception 'community_edit_missing' using errcode = '22023'; end if;
  if v_tier not in ('trusted', 'moderator') and m.by_user <> auth.uid() then
    raise exception 'community_edit_tier' using errcode = '42501';
  end if;
  s := m.snapshot; k_id := m.keep_id; d_id := m.dup_id;
  perform 1 from public.community_persons where id in (k_id, d_id) order by id for update;
  if exists (select 1 from public.community_persons
              where id in (k_id, d_id) and is_living and origin_person_id is not null) then
    raise exception 'community_origin_managed' using errcode = '42501';
  end if;
  if not exists (select 1 from public.community_persons where id = k_id and deleted_at is null)
     or not exists (select 1 from public.community_persons where id = d_id and merged_into = k_id) then
    raise exception 'community_unmerge_conflict' using errcode = '40001';
  end if;

  perform public.community_take_quota(1);

  update public.community_persons set deleted_at = null, deleted_by = null, merged_into = null, updated_at = now() where id = d_id;

  -- cha mẹ của bản bị gộp: nếu bản giữ ban đầu KHÔNG có vai đó thì liên kết đã được chuyển → chuyển lại; ngược lại đã bị bỏ → chèn lại
  for x in select * from jsonb_array_elements(s->'dup_parent_links') loop
    if (x->>'child_id')::uuid = d_id then
      if exists (select 1 from jsonb_array_elements(s->'keep_parent_links') y where y->>'role' = x->>'role') then
        insert into public.community_parent_links (child_id, parent_id, role, created_by, created_at)
        values (d_id, (x->>'parent_id')::uuid, x->>'role', (x->>'created_by')::uuid, (x->>'created_at')::timestamptz)
        on conflict do nothing;
      else
        update public.community_parent_links set child_id = d_id
         where child_id = k_id and role = x->>'role' and parent_id = (x->>'parent_id')::uuid;
      end if;
    else   -- bản bị gộp từng là cha / mẹ của người này
      update public.community_parent_links set parent_id = d_id
       where child_id = (x->>'child_id')::uuid and role = x->>'role' and parent_id = k_id;
    end if;
  end loop;
  -- vợ / chồng: bỏ các liên kết (keep, other) do gộp sinh ra rồi chèn lại bản gốc của bản bị gộp
  for x in select * from jsonb_array_elements(s->'dup_spouse_links') loop
    declare v_other uuid := case when (x->>'a_id')::uuid = d_id then (x->>'b_id')::uuid else (x->>'a_id')::uuid end;
    begin
      if v_other <> k_id
         and not exists (select 1 from jsonb_array_elements(s->'keep_spouse_links') y
                          where (y->>'a_id')::uuid = least(k_id, v_other) and (y->>'b_id')::uuid = greatest(k_id, v_other)) then
        delete from public.community_spouse_links where a_id = least(k_id, v_other) and b_id = greatest(k_id, v_other);
      end if;
      insert into public.community_spouse_links (a_id, b_id, created_by)
      values (least(d_id, v_other), greatest(d_id, v_other), (x->>'created_by')::uuid)
      on conflict do nothing;
    end;
  end loop;
  update public.community_comments set person_id = d_id
   where id in (select (jsonb_array_elements_text(s->'comments'))::bigint);
  -- trả các trường đã điền từ bản bị gộp (chỉ khi bản giữ chưa bị sửa lại)
  update public.community_persons p set
    birth_year = case when p.birth_year is not distinct from (s->'dup'->>'birth_year')::int
                       and (s->'keep'->>'birth_year') is null then null else p.birth_year end,
    death_year = case when p.death_year is not distinct from (s->'dup'->>'death_year')::int
                       and (s->'keep'->>'death_year') is null then null else p.death_year end,
    birth_place = case when p.birth_place is not distinct from (s->'dup'->>'birth_place')
                        and (s->'keep'->>'birth_place') is null then null else p.birth_place end,
    source = case when p.source is not distinct from (s->'dup'->>'source')
                   and (s->'keep'->>'source') is null then null else p.source end,
    updated_at = now()
   where p.id = k_id;

  update public.community_merges set undone_at = now(), undone_by = auth.uid() where id = p_merge;
  insert into public.community_edits (person_id, action, field, new_value, by_user)
  values (k_id, 'unmerge', null, jsonb_build_object('merge_id', p_merge, 'dup_name', s->'dup'->>'full_name'), auth.uid());
end;
$function$;

CREATE OR REPLACE FUNCTION public.community_claim_code_create(p_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v public.community_persons;
  v_code text;
begin
  perform public.community_assert_writer();
  select * into v from public.community_persons where id = p_id and deleted_at is null;
  if not found or public.community_mask_of(v) is not null or not v.is_living or v.origin_person_id is not null then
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
$function$;

CREATE OR REPLACE FUNCTION public.community_mod_resolve(p_person uuid, p_action text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
     where id = p_person and hidden_reason is distinct from 'origin';
  end if;

  update public.community_reports
     set status = case when p_action = 'hide' then 'actioned' else 'dismissed' end,
         handled_by = auth.uid(), handled_at = now()
   where person_id = p_person and status = 'open';

  insert into public.community_edits (person_id, action, field, by_user)
  values (p_person, 'mod_' || p_action, null, auth.uid());
end;
$function$;

CREATE OR REPLACE FUNCTION public.community_report_person(p_person uuid, p_reason text, p_note text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
  select * into v_person from public.community_persons where id = p_person and deleted_at is null for update;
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

  if v_person.hidden_at is null or v_person.hidden_reason = 'origin' then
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
$function$;

-- Lịch sử và nhật ký có thể chứa giá trị trước khi người đó được xác định
-- còn sống hoặc trước khi chủ dòng họ bật thêm tuỳ chọn che.

CREATE OR REPLACE FUNCTION public.community_person_history(p_id uuid, p_limit integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v public.community_persons;
  v_limit integer := greatest(1, least(coalesce(p_limit, 30), 100));
begin
  perform public.community_assert_viewer(1);
  select * into v from public.community_persons where id = p_id and deleted_at is null;
  if not found or public.community_mask_of(v) is not null or (v.is_living and v.origin_person_id is not null) then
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
      from (
        select edit.* from public.community_edits edit
         where edit.person_id = p_id
           and not exists (
             select 1 from public.community_persons other
              where other.is_living and other.origin_person_id is not null
                and other.id = case
                  when edit.action = 'link' then (edit.new_value->>'other')::uuid
                  when edit.action in ('merge', 'unmerge') then (
                    select m.dup_id from public.community_merges m where m.id = (edit.new_value->>'merge_id')::bigint
                  )
                end
           )
         order by edit.at desc, edit.id desc limit v_limit
      ) e
  ), '[]'::jsonb);
end;
$function$;

CREATE OR REPLACE FUNCTION public.community_feed(p_limit integer DEFAULT 30, p_offset integer DEFAULT 0, p_actor uuid DEFAULT NULL::uuid, p_branch uuid DEFAULT NULL::uuid, p_query text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
        select e.person_id, e.by_user as actor, 'edit' as kind
          from public.community_edits e
         where e.action in ('add', 'edit', 'revert', 'lock', 'claim')
           and (v_actor is null or e.by_user = v_actor)
           and (v_branch is null or e.person_id = any (v_branch))
           and (v_found is null or e.person_id = any (v_found))
        union all
        select c.person_id, c.author, 'comment' as kind
          from public.community_comments c
         where c.deleted_at is null and c.hidden_at is null
           and (v_actor is null or c.author = v_actor)
           and (v_branch is null or c.person_id = any (v_branch))
           and (v_found is null or c.person_id = any (v_found))
      ) ev
      join public.community_persons p on p.id = ev.person_id and p.deleted_at is null
      join public.community_members m on m.user_id = ev.actor
     where public.community_visible(p, v_uid, v_mod)
       and (ev.kind = 'comment' or not (p.is_living and p.origin_person_id is not null))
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
         and (pg.kind = 'comment' or not (p.is_living and p.origin_person_id is not null))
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
$function$;

CREATE OR REPLACE FUNCTION public.community_import_file(p_persons jsonb, p_parents jsonb DEFAULT '[]'::jsonb, p_spouses jsonb DEFAULT '[]'::jsonb, p_source text DEFAULT NULL::text, p_dry_run boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
 SET statement_timeout TO '60s'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_source text := btrim(coalesce(p_source, ''));
  v_count integer;
  v_dups integer;
  v_left integer;
  v_ids jsonb;
  v_parents integer;
  v_spouses integer;
begin
  perform public.community_assert_writer();

  if jsonb_typeof(p_persons) is distinct from 'array'
     or jsonb_typeof(coalesce(p_parents, '[]')) <> 'array' or jsonb_typeof(coalesce(p_spouses, '[]')) <> 'array' then
    raise exception 'community_import_bad' using errcode = '22023';
  end if;
  v_count := jsonb_array_length(p_persons);
  if v_count < 1 or v_count > 500
     or jsonb_array_length(coalesce(p_parents, '[]')) > 1000 or jsonb_array_length(coalesce(p_spouses, '[]')) > 1000 then
    raise exception 'community_import_size' using errcode = '22023';
  end if;

  if exists (
    select 1
      from jsonb_to_recordset(p_persons) as x(key text, name text, gender text, birth_year int, death_year int, birth_place text)
     where coalesce(x.key, '') = ''
        or char_length(btrim(coalesce(x.name, ''))) not between 1 and 120 or x.name like '%://%'
        or x.gender is null or x.gender not in ('M', 'F')
        or (x.birth_year is not null and x.birth_year not between 1 and 2100)
        or (x.death_year is not null and x.death_year not between 1 and 2100)
        or x.death_year < x.birth_year
        or char_length(coalesce(x.birth_place, '')) > 160
  ) or (select count(distinct e->>'key') from jsonb_array_elements(p_persons) e) <> v_count then
    raise exception 'community_import_bad' using errcode = '22023';
  end if;

  select count(*) into v_dups
    from jsonb_to_recordset(p_persons) as x(name text, gender text, birth_year int)
   where exists (select 1 from public.community_persons c
                  where c.deleted_at is null and public.community_visible(c, v_uid, public.community_is_moderator())
                    and lower(c.full_name) = lower(btrim(x.name))
                    and c.gender = x.gender and c.birth_year is not distinct from x.birth_year);

  v_left := greatest(0,
    public.community_daily_cap(public.community_effective_tier(v_uid))
    - coalesce((select n from public.community_rate where user_id = v_uid and day = (now() at time zone 'utc')::date), 0));

  if p_dry_run then
    return jsonb_build_object('count', v_count, 'possible_duplicates', v_dups, 'quota_left', v_left);
  end if;

  if char_length(v_source) < 1 or char_length(v_source) > 500 then
    raise exception 'community_import_source' using errcode = '22023';
  end if;
  perform public.community_take_quota(v_count);

  -- khoá trong file → id mới
  select jsonb_object_agg(e->>'key', gen_random_uuid()) into v_ids from jsonb_array_elements(p_persons) e;

  insert into public.community_persons
    (id, full_name, gender, birth_year, death_year, is_living, birth_place, source, created_by)
  select (v_ids->>x.key)::uuid, btrim(x.name), x.gender, x.birth_year, x.death_year, false,
         nullif(btrim(coalesce(x.birth_place, '')), ''), v_source, v_uid
    from jsonb_to_recordset(p_persons) as x(key text, name text, gender text, birth_year int, death_year int, birth_place text);

  -- Quan hệ chỉ giữa những người trong file; cha phải là nam, mẹ là nữ, cha mẹ sinh trước con (không thoả thì bỏ cạnh đó).
  insert into public.community_parent_links (child_id, parent_id, role, created_by)
  select c.id, pa.id, x.role, v_uid
    from jsonb_to_recordset(coalesce(p_parents, '[]')) as x(child text, parent text, role text)
    join public.community_persons c on c.id = (v_ids->>x.child)::uuid
    join public.community_persons pa on pa.id = (v_ids->>x.parent)::uuid
   where x.role in ('father', 'mother') and c.id <> pa.id
     and pa.gender = case x.role when 'father' then 'M' else 'F' end
     and (pa.birth_year is null or c.birth_year is null or pa.birth_year < c.birth_year)
  on conflict do nothing;
  get diagnostics v_parents = row_count;

  -- Không cho vòng cha - con (A là tổ tiên của chính A).
  if exists (
    with recursive up(start, id, path, loop) as (
      select l.child_id, l.parent_id, array[l.child_id], false
        from public.community_parent_links l
       where l.child_id in (select value::uuid from jsonb_each_text(v_ids))
      union all
      select u.start, l.parent_id, u.path || u.id, l.parent_id = any(u.path || u.id)
        from up u join public.community_parent_links l on l.child_id = u.id
       where not u.loop
    )
    select 1 from up where loop or id = start
  ) then
    raise exception 'community_import_cycle' using errcode = '22023';
  end if;

  insert into public.community_spouse_links (a_id, b_id, created_by)
  select distinct least((v_ids->>x.a)::uuid, (v_ids->>x.b)::uuid), greatest((v_ids->>x.a)::uuid, (v_ids->>x.b)::uuid), v_uid
    from jsonb_to_recordset(coalesce(p_spouses, '[]')) as x(a text, b text)
   where v_ids ? x.a and v_ids ? x.b and x.a <> x.b
  on conflict do nothing;
  get diagnostics v_spouses = row_count;

  insert into public.community_edits (person_id, action, field, new_value, by_user)
  select (v_ids->>(e->>'key'))::uuid, 'add', 'import', jsonb_build_object('name', btrim(e->>'name')), v_uid
    from jsonb_array_elements(p_persons) e;

  return jsonb_build_object(
    'imported', v_count, 'parent_links', v_parents, 'spouse_links', v_spouses, 'possible_duplicates', v_dups);
end;
$function$;

CREATE OR REPLACE FUNCTION public.community_eras(p_per integer DEFAULT 12)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_per integer := greatest(1, least(coalesce(p_per, 12), 200));
begin
  perform public.community_assert_viewer(3);

  return coalesce((
    with heads as (
      select p.*, public.community_mask_of(p) as mk
        from public.community_persons p
       where p.deleted_at is null
         and not exists (select 1 from public.community_parent_links l where l.child_id = p.id)
         -- vợ / chồng của người đã có cha mẹ không phải đầu nhánh
         and not exists (
           select 1 from public.community_spouse_links s
             join public.community_parent_links l2
               on l2.child_id = case when s.a_id = p.id then s.b_id else s.a_id end
            where s.a_id = p.id or s.b_id = p.id)
         -- tổ tiên của người gốc không phải nhánh độc lập
         and p.id not in (
           with recursive up(id) as (
             select m.value::uuid from public.community_meta m where m.key = 'root_person'
             union
             select l.parent_id from public.community_parent_links l join up on l.child_id = up.id)
           select id from up)
         and p.id <> coalesce((select m.value::uuid from public.community_meta m where m.key = 'root_person'), p.id)
         and p.id not in (select s.b_id from public.community_spouse_links s where s.a_id = (select m.value::uuid from public.community_meta m where m.key = 'root_person')
                          union select s.a_id from public.community_spouse_links s where s.b_id = (select m.value::uuid from public.community_meta m where m.key = 'root_person'))
         -- người thuộc dòng dõi thật của gốc (có cha mẹ nối tới gốc) đã bị loại vì có cha mẹ; còn lại là đầu nhánh độc lập
    ),
    -- Mốc thời gian của mỗi dòng họ nguồn, lấy thông tin CHI TIẾT NHẤT đang có: năm trong tên "(1009–1225)", rồi năm sinh sớm
    -- nhất trong thế kỷ khởi đầu, cuối cùng mới tới thế kỷ ghi trong tên "(thế kỷ XVII–XIX)".
    cl as (
      select c.id, c.name, c.historical_category::text as category,
             case when c.name ~ '\(\s*[0-9]+' then
                    (substring(c.name from '\(\s*([0-9]+)'))::int * case when c.name ilike '%TCN%' then -1 else 1 end end as name_start,
             case when c.name ~ '\(\s*[0-9]+[^0-9)]*[–-]\s*[0-9]+' then
                    (substring(c.name from '\(\s*[0-9]+[^0-9)]*[–-]\s*([0-9]+)'))::int * case when c.name ilike '%TCN%' then -1 else 1 end end as end_year,
             substring(c.name from 'thế kỷ ([IVX]+)') as roman,
             array_position(array['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','XIII','XIV','XV','XVI','XVII','XVIII','XIX','XX'],
                            substring(c.name from 'thế kỷ ([IVX]+)')) as century
        from public.clans c
       where c.id in (select h.origin_clan_id from heads h)
    ),
    dated as (
      select cl.*,
             (select min(x.birth_year) from public.community_persons x
               where cl.name_start is null and cl.century is not null and x.origin_clan_id = cl.id and x.deleted_at is null
                 and not x.is_living and public.community_mask_of(x) is null
                 and x.birth_year between (cl.century - 1) * 100 + 1 and cl.century * 100) as first_birth
        from cl
    ),
    ranked as (
      select h.*, c.name as clan_name, c.category, c.end_year,
             case when c.name_start is null and c.first_birth is null then c.roman end as century_label,
             coalesce(h.origin_clan_id::text,
                      case when h.ext_key like 'hb.%' then 'hb' end,
                      'members') as gkey,
             case when h.origin_clan_id is not null then coalesce(c.name_start, c.first_birth, (c.century - 1) * 100 + 1)
                  when h.ext_key like 'hb.%' then -2879
                  else null end as start_year,
             row_number() over (partition by coalesce(h.origin_clan_id::text, case when h.ext_key like 'hb.%' then 'hb' end, 'members')
                                -- nhánh đông con đứng trước, để phần hiện sẵn không toàn người chưa có con cháu
                                order by (select count(*) from public.community_parent_links l where l.parent_id = h.id) desc,
                                         case when h.mk is null then h.birth_year end nulls last, h.created_at, h.id) as rn,
             count(*) over (partition by coalesce(h.origin_clan_id::text, case when h.ext_key like 'hb.%' then 'hb' end, 'members')) as total
        from heads h left join dated c on c.id = h.origin_clan_id
    )
    select jsonb_agg(era order by (era->>'start_year')::int, era->>'name')
    from (
      select jsonb_build_object(
               'key', r.gkey,
               'clan_id', r.origin_clan_id,
               'category', max(r.category),
               'end_year', max(r.end_year),
               'century', max(r.century_label),
               'name', case when r.gkey = 'hb' then 'Họ Hồng Bàng (truyền thuyết)'
                            when r.gkey = 'members' then 'Nhánh của thành viên'
                            else coalesce(max(r.clan_name), 'Dòng họ') end,
               'start_year', case when r.gkey = 'members' then 9999 else coalesce(max(r.start_year), 9998) end,
               'total', max(r.total),
               'heads', jsonb_agg(
                  case when r.mk is not null then
                    jsonb_build_object('id', r.id, 'full_name', case r.mk when 'living' then 'Người còn sống' else 'Nội dung đã ẩn' end,
                                       'gender', r.gender, 'birth_year', null, 'death_year', null, 'is_living', r.mk = 'living',
                                       'hidden', true, 'children_count', 0)
                  else
                    jsonb_build_object('id', r.id, 'full_name', r.full_name, 'gender', r.gender,
                                       'birth_year', r.birth_year, 'death_year', r.death_year, 'is_living', r.is_living,
                                       'hidden', r.hidden_at is not null,
                                       'children_count', (select count(*) from public.community_parent_links l where l.parent_id = r.id))
                  end order by r.rn)) as era
        from ranked r
       where r.rn <= v_per
       group by r.gkey, r.origin_clan_id
    ) e
  ), '[]'::jsonb);
end;
$function$;

CREATE OR REPLACE FUNCTION public.community_suggest_duplicates(p_person uuid, p_limit integer DEFAULT 8)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v public.community_persons;
  v_uid uuid := auth.uid();
  v_mod boolean := public.community_is_moderator();
  v_norm text;
  v_father text;
  v_mother text;
  v_spouses text[];
begin
  perform public.community_assert_member();
  select * into v from public.community_persons where id = p_person and deleted_at is null;
  if not found or not public.community_visible(v, v_uid, v_mod)
     or (v.is_living and v.origin_person_id is not null) then
    return '[]'::jsonb;
  end if;
  v_norm := public.community_norm(v.full_name);
  select public.community_norm(f.full_name) into v_father from public.community_parent_links l
    join public.community_persons f on f.id = l.parent_id where l.child_id = v.id and l.role = 'father' and public.community_visible(f, v_uid, v_mod);
  select public.community_norm(m.full_name) into v_mother from public.community_parent_links l
    join public.community_persons m on m.id = l.parent_id where l.child_id = v.id and l.role = 'mother' and public.community_visible(m, v_uid, v_mod);
  select coalesce(array_agg(public.community_norm(o.full_name)), '{}') into v_spouses
    from public.community_spouse_links s
    join public.community_persons o on o.id = case when s.a_id = v.id then s.b_id else s.a_id end
   where (s.a_id = v.id or s.b_id = v.id) and public.community_visible(o, v_uid, v_mod);

  return coalesce((
    select jsonb_agg(row_to_json(t) order by t.score desc, t.full_name) from (
      select c.id, c.full_name, c.gender, c.birth_year, c.death_year, c.birth_place, c.source, c.locked_at is not null as locked,
             (50
              + case when v.birth_year is null or c.birth_year is null then 0
                     when v.birth_year = c.birth_year then 30
                     when abs(v.birth_year - c.birth_year) <= 3 then 20
                     when abs(v.birth_year - c.birth_year) <= 8 then 5 else -40 end
              + case when v.birth_place is not null and c.birth_place is not null
                          and public.community_norm(v.birth_place) = public.community_norm(c.birth_place) then 10 else 0 end
              + case when v_father is not null and exists (
                      select 1 from public.community_parent_links l join public.community_persons f on f.id = l.parent_id
                       where l.child_id = c.id and l.role = 'father' and public.community_visible(f, v_uid, v_mod) and public.community_norm(f.full_name) = v_father) then 20 else 0 end
              + case when v_mother is not null and exists (
                      select 1 from public.community_parent_links l join public.community_persons m on m.id = l.parent_id
                       where l.child_id = c.id and l.role = 'mother' and public.community_visible(m, v_uid, v_mod) and public.community_norm(m.full_name) = v_mother) then 20 else 0 end
              + case when cardinality(v_spouses) > 0 and exists (
                      select 1 from public.community_spouse_links s
                        join public.community_persons o on o.id = case when s.a_id = c.id then s.b_id else s.a_id end
                       where (s.a_id = c.id or s.b_id = c.id) and public.community_visible(o, v_uid, v_mod) and public.community_norm(o.full_name) = any (v_spouses)) then 10 else 0 end
             ) as score
        from public.community_persons c
       where c.deleted_at is null and c.id <> v.id
         and public.community_norm(c.full_name) = v_norm and c.gender = v.gender
         and not (c.is_living and c.origin_person_id is not null)
         and public.community_visible(c, v_uid, v_mod)
         -- không gợi ý tổ tiên / hậu duệ của chính người này (gộp sẽ tạo vòng)
         and not public.community_is_ancestor(c.id, v.id) and not public.community_is_ancestor(v.id, c.id)
       limit 40
    ) t where t.score >= 40
  ), '[]'::jsonb);
end;
$function$;

notify pgrst, 'reload schema';
