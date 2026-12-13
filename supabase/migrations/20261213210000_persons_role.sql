-- Rollback: bỏ view persons_public_safe, tạo lại view và cấp quyền SELECT cho authenticated
-- theo 20260626120000_public_section_flags.sql và định nghĩa view trong 20261029110000_avatar_frame.sql,
-- khôi phục restore_audit_entry và merge_persons từ hai migration gốc ghi dưới đây, rồi bỏ cột role.
alter table public.persons add column role text
  check (role in ('vua_khai_quoc', 'vua', 'hoang_hau', 'thua_tuong', 'danh_tuong', 'danh_nhan'));

-- Giữ nguyên các cột và quyền hiện có, che vai trò của người còn sống trên view công khai.
create or replace view public.persons_public_safe
  with (security_invoker = false) as
 SELECT id,
    clan_id,
    full_name,
    full_name_unaccent,
    gender,
    generation,
    branch_id,
    is_living,
    is_root,
        CASE
            WHEN is_living THEN NULL::date
            ELSE birth_date
        END AS birth_date,
        CASE
            WHEN is_living THEN NULL::text
            ELSE birth_date_precision
        END AS birth_date_precision,
        CASE
            WHEN is_living THEN NULL::date
            ELSE death_date
        END AS death_date,
        CASE
            WHEN is_living THEN NULL::text
            ELSE death_date_precision
        END AS death_date_precision,
        CASE
            WHEN is_living THEN NULL::text
            ELSE birth_place
        END AS birth_place,
        CASE
            WHEN is_living THEN NULL::text
            ELSE burial_place
        END AS burial_place,
        CASE
            WHEN is_living THEN NULL::text
            ELSE photo_path
        END AS photo_path,
        CASE
            WHEN is_living THEN NULL::text
            ELSE bio
        END AS bio,
        CASE
            WHEN is_living THEN NULL::text
            ELSE courtesy_name
        END AS courtesy_name,
        CASE
            WHEN is_living THEN NULL::text
            ELSE posthumous_name
        END AS posthumous_name,
        CASE
            WHEN is_living THEN NULL::text
            ELSE nickname
        END AS nickname,
        CASE
            WHEN is_living THEN NULL::integer
            ELSE birth_lunar_year
        END AS birth_lunar_year,
        CASE
            WHEN is_living THEN NULL::integer
            ELSE birth_lunar_month
        END AS birth_lunar_month,
        CASE
            WHEN is_living THEN NULL::integer
            ELSE birth_lunar_day
        END AS birth_lunar_day,
        CASE
            WHEN is_living THEN NULL::integer
            ELSE death_lunar_year
        END AS death_lunar_year,
        CASE
            WHEN is_living THEN NULL::integer
            ELSE death_lunar_month
        END AS death_lunar_month,
        CASE
            WHEN is_living THEN NULL::integer
            ELSE death_lunar_day
        END AS death_lunar_day,
        CASE
            WHEN is_living THEN NULL::integer
            ELSE death_anniv_lunar_month
        END AS death_anniv_lunar_month,
        CASE
            WHEN is_living THEN NULL::integer
            ELSE death_anniv_lunar_day
        END AS death_anniv_lunar_day,
    death_anniv_lunar_is_leap,
        CASE
            WHEN is_living THEN NULL::integer
            ELSE lifespan_years
        END AS lifespan_years,
    birth_family_id,
    birth_order,
    avatar_frame,
    case when p.is_living then null else p.role end as role
   FROM public.persons p
  WHERE deleted_at IS NULL AND (EXISTS ( SELECT 1
           FROM public.clans c
          WHERE c.id = p.clan_id AND (c.visibility = 'public'::text AND c.public_show_tree OR is_clan_member(c.id) OR is_platform_admin())));

-- 20260530154310_audit_restore.sql
create or replace function public.restore_audit_entry(audit_id uuid)
  returns void
  language plpgsql
  security definer
  set search_path = public, pg_temp
  as $$
  declare
    e public.audit_log%rowtype;
  begin
    select * into e from public.audit_log where id = audit_id;
    if not found then
      raise exception 'Audit entry not found' using errcode = 'P0002';
    end if;
    if not public.can_edit_clan(e.clan_id) then
      raise exception 'Not allowed to restore in this clan'
        using errcode = '42501';
    end if;

    -- persons -----------------------------------------------------------
    if e.entity_type = 'person' then
      if e.action = 'delete' then
        update public.persons
           set deleted_at = null
         where id = e.entity_id and clan_id = e.clan_id;
      elsif e.action = 'insert' then
        update public.persons
           set deleted_at = now()
         where id = e.entity_id and clan_id = e.clan_id;
      elsif e.action = 'update' and e.before is not null then
        update public.persons set
          full_name              = e.before->>'full_name',
          gender                 = e.before->>'gender',
          is_living              = (e.before->>'is_living')::boolean,
          is_root                = (e.before->>'is_root')::boolean,
          role                   = case when e.before ? 'role' then e.before->>'role' else role end,
          birth_date             = nullif(e.before->>'birth_date','')::date,
          birth_date_precision   = nullif(e.before->>'birth_date_precision',''),
          death_date             = nullif(e.before->>'death_date','')::date,
          death_date_precision   = nullif(e.before->>'death_date_precision',''),
          birth_place            = e.before->>'birth_place',
          burial_place           = e.before->>'burial_place',
          bio                    = e.before->>'bio',
          courtesy_name          = e.before->>'courtesy_name',
          posthumous_name        = e.before->>'posthumous_name',
          nickname               = e.before->>'nickname',
          branch_id              = nullif(e.before->>'branch_id','')::uuid,
          birth_family_id        = nullif(e.before->>'birth_family_id','')::uuid
        where id = e.entity_id and clan_id = e.clan_id;
      end if;

    -- families ----------------------------------------------------------
    elsif e.entity_type = 'family' then
      if e.action = 'delete' then
        update public.families
           set deleted_at = null
         where id = e.entity_id and clan_id = e.clan_id;
      elsif e.action = 'insert' then
        update public.families
           set deleted_at = now()
         where id = e.entity_id and clan_id = e.clan_id;
      elsif e.action = 'update' and e.before is not null then
        update public.families set
          husband_id = nullif(e.before->>'husband_id','')::uuid,
          wife_id    = nullif(e.before->>'wife_id','')::uuid,
          union_type = e.before->>'union_type',
          notes      = e.before->>'notes'
        where id = e.entity_id and clan_id = e.clan_id;
      end if;

    -- branches ----------------------------------------------------------
    elsif e.entity_type = 'branch' then
      if e.action = 'delete' then
        update public.branches
           set deleted_at = null
         where id = e.entity_id and clan_id = e.clan_id;
      elsif e.action = 'insert' then
        update public.branches
           set deleted_at = now()
         where id = e.entity_id and clan_id = e.clan_id;
      elsif e.action = 'update' and e.before is not null then
        update public.branches set
          name            = e.before->>'name',
          ancestral_house = e.before->>'ancestral_house',
          notes           = e.before->>'notes'
        where id = e.entity_id and clan_id = e.clan_id;
      end if;

    else
      raise exception 'Unknown entity_type: %', e.entity_type;
    end if;
  end;
  $$;

-- 20260531115116_merge_persons.sql
create or replace function public.merge_persons(
  p_winner uuid,
  p_loser uuid
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_winner public.persons%rowtype;
  v_loser public.persons%rowtype;
  v_families_updated int := 0;
  v_subs_updated int := 0;
  v_events_updated int := 0;
  v_children_updated int := 0;
begin
  if p_winner = p_loser then
    raise exception 'cannot merge a person with themselves';
  end if;

  select * into v_winner from public.persons where id = p_winner;
  if v_winner.id is null then
    raise exception 'winner not found';
  end if;
  select * into v_loser from public.persons where id = p_loser;
  if v_loser.id is null then
    raise exception 'loser not found';
  end if;

  if v_winner.clan_id <> v_loser.clan_id then
    raise exception 'persons belong to different clans';
  end if;

  if not public.can_edit_clan(v_winner.clan_id) then
    raise exception 'forbidden';
  end if;

  if v_loser.deleted_at is not null then
    raise exception 'loser is already deleted';
  end if;

  -- 1) Fill any null fields on the winner from the loser
  update public.persons set
    birth_date = coalesce(v_winner.birth_date, v_loser.birth_date),
    birth_date_precision = coalesce(v_winner.birth_date_precision, v_loser.birth_date_precision),
    death_date = coalesce(v_winner.death_date, v_loser.death_date),
    death_date_precision = coalesce(v_winner.death_date_precision, v_loser.death_date_precision),
    birth_place = coalesce(v_winner.birth_place, v_loser.birth_place),
    burial_place = coalesce(v_winner.burial_place, v_loser.burial_place),
    bio = coalesce(v_winner.bio, v_loser.bio),
    courtesy_name = coalesce(v_winner.courtesy_name, v_loser.courtesy_name),
    nickname = coalesce(v_winner.nickname, v_loser.nickname),
    posthumous_name = coalesce(v_winner.posthumous_name, v_loser.posthumous_name),
    photo_path = coalesce(v_winner.photo_path, v_loser.photo_path),
    birth_lunar_year = coalesce(v_winner.birth_lunar_year, v_loser.birth_lunar_year),
    birth_lunar_month = coalesce(v_winner.birth_lunar_month, v_loser.birth_lunar_month),
    birth_lunar_day = coalesce(v_winner.birth_lunar_day, v_loser.birth_lunar_day),
    death_lunar_year = coalesce(v_winner.death_lunar_year, v_loser.death_lunar_year),
    death_lunar_month = coalesce(v_winner.death_lunar_month, v_loser.death_lunar_month),
    death_lunar_day = coalesce(v_winner.death_lunar_day, v_loser.death_lunar_day),
    death_anniv_lunar_month = coalesce(v_winner.death_anniv_lunar_month, v_loser.death_anniv_lunar_month),
    death_anniv_lunar_day = coalesce(v_winner.death_anniv_lunar_day, v_loser.death_anniv_lunar_day),
    branch_id = coalesce(v_winner.branch_id, v_loser.branch_id),
    birth_family_id = coalesce(v_winner.birth_family_id, v_loser.birth_family_id),
    role = coalesce(v_winner.role, v_loser.role),
    is_root = v_winner.is_root or v_loser.is_root
  where id = p_winner;

  -- 2) Re-point family spouse pointers. If a family has the loser as
  --    husband and the winner as wife (or vice versa), the UPDATE
  --    would put winner on both sides — soft-delete those degenerate
  --    families instead.
  delete from public.families
    where (husband_id = p_loser and wife_id = p_winner)
       or (husband_id = p_winner and wife_id = p_loser);

  update public.families set husband_id = p_winner where husband_id = p_loser;
  get diagnostics v_families_updated = row_count;
  update public.families set wife_id = p_winner where wife_id = p_loser;
  v_families_updated := v_families_updated + (case when found then 1 else 0 end);

  -- 3) Children whose birth_family_id pointed to a family that hosted
  --    the loser will already follow because the family row was
  --    re-pointed in step 2. Nothing extra needed here.

  -- 4) Re-point subscriptions. If a user had a sub targeting both
  --    persons (rare), drop the loser one to satisfy the partial
  --    unique index.
  delete from public.event_subscriptions
    where scope = 'person'
      and target_id = p_loser
      and exists (
        select 1 from public.event_subscriptions w
        where w.user_id = event_subscriptions.user_id
          and w.scope = 'person'
          and w.target_id = p_winner
      );
  update public.event_subscriptions
    set target_id = p_winner
    where scope = 'person' and target_id = p_loser;
  get diagnostics v_subs_updated = row_count;

  -- 5) Re-point custom events
  update public.events set related_person_id = p_winner
    where related_person_id = p_loser;
  get diagnostics v_events_updated = row_count;

  -- 6) Soft-delete loser via BEFORE-DELETE trigger
  delete from public.persons where id = p_loser;

  return jsonb_build_object(
    'winner', p_winner,
    'loser', p_loser,
    'familiesUpdated', v_families_updated,
    'subsUpdated', v_subs_updated,
    'eventsUpdated', v_events_updated,
    'childrenUpdated', v_children_updated
  );
end;
$$;

notify pgrst, 'reload schema';
