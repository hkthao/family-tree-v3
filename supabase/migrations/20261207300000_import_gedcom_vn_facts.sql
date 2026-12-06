-- ============================================================================
-- import_gedcom_vn (v4): thêm nghề nghiệp, nơi ở, học vấn, tôn giáo… (person_facts) — payload.facts.
--
-- Như chức tước: người mới tạo thì thêm; người đã có chỉ khi mode ≠ skip và chưa có mục y hệt (cùng tag, loại, giá trị,
-- nơi, khoảng năm). `IDNO` (số định danh) không được lưu. Phần còn lại giữ nguyên bản 20261207100000.
-- ============================================================================

create or replace function public.import_gedcom_vn(
  target_clan uuid,
  payload jsonb
)
  returns jsonb
  language plpgsql
  security definer
  set search_path = public, pg_temp
  as $$
  declare
    caller uuid := auth.uid();
    persons_arr jsonb := coalesce(payload->'persons', '[]'::jsonb);
    families_arr jsonb := coalesce(payload->'families', '[]'::jsonb);
    branches_arr jsonb := coalesce(payload->'branches', '[]'::jsonb);
    new_persons int;
    current_count int;
    clan_limit int;
    r_persons_new int; r_persons_skipped int;
    r_families_new int; r_families_skipped int;
    r_branches_new int; r_branches_matched int;
    n_titles int := 0; n_cits int := 0; n_cits_unmatched int := 0; unmatched jsonb := '[]'::jsonb;
    cits jsonb := coalesce(payload->'citations', '[]'::jsonb);
    v_mode text := coalesce(nullif(payload->>'mode', ''), 'skip');
    n_p_upd int := 0; n_f_upd int := 0; n_b_upd int := 0; n_facts int := 0;
  begin
    if caller is null then
      raise exception 'Not authenticated' using errcode = '42501';
    end if;
    if not public.can_edit_clan(target_clan) then
      raise exception 'Not allowed to edit this clan' using errcode = '42501';
    end if;
    if v_mode not in ('skip', 'fill', 'update') then
      raise exception 'Invalid import mode %', v_mode using errcode = '22023';
    end if;

    -- Bỏ các trigger theo từng dòng (đếm, thế hệ, audit); tính lại một lần ở cuối (xem 20260701000000_bulk_import_fast).
    perform set_config('app.bulk_import', 'on', true);

    perform pg_advisory_xact_lock(hashtext('max_persons:' || target_clan::text)::bigint);

    create temp table _bmap (uid text primary key, id uuid not null, is_new boolean not null) on commit drop;
    create temp table _fmap (uid text primary key, id uuid not null, is_new boolean not null) on commit drop;
    create temp table _pmap (uid text primary key, id uuid not null, is_new boolean not null) on commit drop;

    -- Tập bản ghi đang có, đọc một lần; khớp bằng phép nối hash (tuyến tính, không quét bảng theo từng dòng).
    create temp table _ep on commit drop as
      select id, external_key from public.persons where clan_id = target_clan and deleted_at is null;
    create index on _ep(external_key);
    create index on _ep((id::text));
    create temp table _ef on commit drop as
      select id, external_key from public.families where clan_id = target_clan and deleted_at is null;
    create index on _ef(external_key);
    create index on _ef((id::text));
    create temp table _eb on commit drop as
      select id, lower(name) as lname from public.branches where clan_id = target_clan and deleted_at is null;
    create index on _eb(lname);
    create index on _eb((id::text));

    -- Chi: khớp id hoặc tên.
    insert into _bmap(uid, id, is_new)
    select j.uid, coalesce(e1.id, e2.id, gen_random_uuid()), (e1.id is null and e2.id is null)
    from (select distinct on (b->>'uid') b->>'uid' as uid, lower(b->>'name') as lname
            from jsonb_array_elements(branches_arr) b) j
    left join _eb e1 on e1.id::text = j.uid
    left join _eb e2 on e2.lname = j.lname
    on conflict (uid) do nothing;

    -- Người: khớp external_key hoặc id.
    insert into _pmap(uid, id, is_new)
    select j.uid, coalesce(e1.id, e2.id, gen_random_uuid()), (e1.id is null and e2.id is null)
    from (select distinct on (p->>'uid') p->>'uid' as uid from jsonb_array_elements(persons_arr) p) j
    left join _ep e1 on e1.external_key = j.uid
    left join _ep e2 on e2.id::text = j.uid
    on conflict (uid) do nothing;

    select count(*) into new_persons from _pmap where is_new;
    select count(*) into current_count from public.persons
      where clan_id = target_clan and deleted_at is null;
    select max_persons into clan_limit from public.clans where id = target_clan;
    if current_count + new_persons > coalesce(clan_limit, 500) then
      raise exception 'Import would exceed max_persons (% existing + % new > %)',
        current_count, new_persons, clan_limit using errcode = 'check_violation';
    end if;

    -- Gia đình: khớp external_key hoặc id.
    insert into _fmap(uid, id, is_new)
    select j.uid, coalesce(e1.id, e2.id, gen_random_uuid()), (e1.id is null and e2.id is null)
    from (select distinct on (f->>'uid') f->>'uid' as uid from jsonb_array_elements(families_arr) f) j
    left join _ef e1 on e1.external_key = j.uid
    left join _ef e2 on e2.id::text = j.uid
    on conflict (uid) do nothing;

    set constraints all deferred;

    insert into public.branches(id, clan_id, name, ancestral_house, notes)
    select m.id, target_clan, b->>'name',
           nullif(b->>'ancestral_house', ''), nullif(b->>'notes', '')
    from jsonb_array_elements(branches_arr) b
    join _bmap m on m.uid = b->>'uid' and m.is_new;

    insert into public.families(id, clan_id, husband_id, wife_id, spouse_order, union_type, notes, external_key)
    select m.id, target_clan,
           (select pm.id from _pmap pm where pm.uid = f->>'husband_uid'),
           (select pm.id from _pmap pm where pm.uid = f->>'wife_uid'),
           nullif(f->>'spouse_order', '')::int,
           coalesce(nullif(f->>'union_type', ''), 'marriage'),
           nullif(f->>'notes', ''),
           f->>'uid'
    from jsonb_array_elements(families_arr) f
    join _fmap m on m.uid = f->>'uid' and m.is_new;

    insert into public.persons(
      id, clan_id, external_key, full_name, gender, is_living, is_root,
      birth_date, birth_date_precision, birth_date_qualifier,
      death_date, death_date_precision, death_date_qualifier,
      birth_place, burial_place, courtesy_name, nickname, posthumous_name, bio,
      birth_lunar_year, birth_lunar_month, birth_lunar_day, birth_lunar_is_leap,
      death_lunar_year, death_lunar_month, death_lunar_day, death_lunar_is_leap,
      death_anniv_lunar_month, death_anniv_lunar_day, death_anniv_lunar_is_leap,
      birth_order, branch_id, birth_family_id, adoptive_family_id
    )
    select
      m.id, target_clan, p->>'uid',
      coalesce(nullif(p->>'full_name', ''), '—'),
      coalesce(nullif(p->>'gender', ''), 'M'),
      coalesce((p->>'is_living')::boolean, true),
      coalesce((p->>'is_root')::boolean, false),
      nullif(p->>'birth_date', '')::date, nullif(p->>'birth_date_precision', ''), nullif(p->>'birth_date_qualifier', ''),
      nullif(p->>'death_date', '')::date, nullif(p->>'death_date_precision', ''), nullif(p->>'death_date_qualifier', ''),
      nullif(p->>'birth_place', ''), nullif(p->>'burial_place', ''),
      nullif(p->>'courtesy_name', ''), nullif(p->>'nickname', ''), nullif(p->>'posthumous_name', ''),
      nullif(p->>'bio', ''),
      nullif(p->>'birth_lunar_year', '')::int, nullif(p->>'birth_lunar_month', '')::int,
      nullif(p->>'birth_lunar_day', '')::int, coalesce((p->>'birth_lunar_is_leap')::boolean, false),
      nullif(p->>'death_lunar_year', '')::int, nullif(p->>'death_lunar_month', '')::int,
      nullif(p->>'death_lunar_day', '')::int, coalesce((p->>'death_lunar_is_leap')::boolean, false),
      nullif(p->>'death_anniv_lunar_month', '')::int, nullif(p->>'death_anniv_lunar_day', '')::int,
      coalesce((p->>'death_anniv_lunar_is_leap')::boolean, false),
      nullif(p->>'birth_order', '')::int,
      (select bm.id from _bmap bm where bm.uid = p->>'branch_uid'),
      (select fm.id from _fmap fm where fm.uid = p->>'birth_family_uid'),
      (select fm.id from _fmap fm where fm.uid = p->>'adoptive_family_uid')
    from jsonb_array_elements(persons_arr) p
    join _pmap m on m.uid = p->>'uid' and m.is_new;

    -- Cập nhật bản ghi đã có (chỉ khi mode = fill / update).
    if v_mode in ('fill', 'update') then
      with nv as (
        select x.id,
        case when v_mode = 'update' and nullif(btrim(coalesce(pj.p->>'full_name', '')), '') is not null then pj.p->>'full_name' else x.full_name end as full_name,
        case when v_mode = 'update' and nullif(btrim(coalesce(pj.p->>'gender', '')), '') is not null then pj.p->>'gender' else x.gender end as gender,
        case when nullif(btrim(coalesce(pj.p->>'courtesy_name', '')), '') is not null and (v_mode = 'update' or nullif(btrim(coalesce(x.courtesy_name, '')), '') is null) then pj.p->>'courtesy_name' else x.courtesy_name end as courtesy_name,
        case when nullif(btrim(coalesce(pj.p->>'nickname', '')), '') is not null and (v_mode = 'update' or nullif(btrim(coalesce(x.nickname, '')), '') is null) then pj.p->>'nickname' else x.nickname end as nickname,
        case when nullif(btrim(coalesce(pj.p->>'posthumous_name', '')), '') is not null and (v_mode = 'update' or nullif(btrim(coalesce(x.posthumous_name, '')), '') is null) then pj.p->>'posthumous_name' else x.posthumous_name end as posthumous_name,
        case when nullif(btrim(coalesce(pj.p->>'birth_place', '')), '') is not null and (v_mode = 'update' or nullif(btrim(coalesce(x.birth_place, '')), '') is null) then pj.p->>'birth_place' else x.birth_place end as birth_place,
        case when nullif(btrim(coalesce(pj.p->>'burial_place', '')), '') is not null and (v_mode = 'update' or nullif(btrim(coalesce(x.burial_place, '')), '') is null) then pj.p->>'burial_place' else x.burial_place end as burial_place,
        case when nullif(btrim(coalesce(pj.p->>'bio', '')), '') is not null and (v_mode = 'update' or nullif(btrim(coalesce(x.bio, '')), '') is null) then pj.p->>'bio' else x.bio end as bio,
        case when (nullif(btrim(coalesce(pj.p->>'birth_date', '')), '') is not null) and (v_mode = 'update' or (x.birth_date is null)) then nullif(pj.p->>'birth_date','')::date else x.birth_date end as birth_date,
        case when (nullif(btrim(coalesce(pj.p->>'birth_date', '')), '') is not null) and (v_mode = 'update' or (x.birth_date is null)) then nullif(pj.p->>'birth_date_precision','') else x.birth_date_precision end as birth_date_precision,
        case when (nullif(btrim(coalesce(pj.p->>'birth_date', '')), '') is not null) and (v_mode = 'update' or (x.birth_date is null)) then nullif(pj.p->>'birth_date_qualifier','') else x.birth_date_qualifier end as birth_date_qualifier,
        case when (nullif(btrim(coalesce(pj.p->>'death_date', '')), '') is not null) and (v_mode = 'update' or (x.death_date is null)) then nullif(pj.p->>'death_date','')::date else x.death_date end as death_date,
        case when (nullif(btrim(coalesce(pj.p->>'death_date', '')), '') is not null) and (v_mode = 'update' or (x.death_date is null)) then nullif(pj.p->>'death_date_precision','') else x.death_date_precision end as death_date_precision,
        case when (nullif(btrim(coalesce(pj.p->>'death_date', '')), '') is not null) and (v_mode = 'update' or (x.death_date is null)) then nullif(pj.p->>'death_date_qualifier','') else x.death_date_qualifier end as death_date_qualifier,
        case when (nullif(btrim(coalesce(pj.p->>'birth_lunar_year', '')), '') is not null or nullif(btrim(coalesce(pj.p->>'birth_lunar_month', '')), '') is not null) and (v_mode = 'update' or (x.birth_lunar_year is null and x.birth_lunar_month is null and x.birth_lunar_day is null)) then nullif(pj.p->>'birth_lunar_year','')::int else x.birth_lunar_year end as birth_lunar_year,
        case when (nullif(btrim(coalesce(pj.p->>'birth_lunar_year', '')), '') is not null or nullif(btrim(coalesce(pj.p->>'birth_lunar_month', '')), '') is not null) and (v_mode = 'update' or (x.birth_lunar_year is null and x.birth_lunar_month is null and x.birth_lunar_day is null)) then nullif(pj.p->>'birth_lunar_month','')::int else x.birth_lunar_month end as birth_lunar_month,
        case when (nullif(btrim(coalesce(pj.p->>'birth_lunar_year', '')), '') is not null or nullif(btrim(coalesce(pj.p->>'birth_lunar_month', '')), '') is not null) and (v_mode = 'update' or (x.birth_lunar_year is null and x.birth_lunar_month is null and x.birth_lunar_day is null)) then nullif(pj.p->>'birth_lunar_day','')::int else x.birth_lunar_day end as birth_lunar_day,
        case when (nullif(btrim(coalesce(pj.p->>'birth_lunar_year', '')), '') is not null or nullif(btrim(coalesce(pj.p->>'birth_lunar_month', '')), '') is not null) and (v_mode = 'update' or (x.birth_lunar_year is null and x.birth_lunar_month is null and x.birth_lunar_day is null)) then coalesce((pj.p->>'birth_lunar_is_leap')::boolean, false) else x.birth_lunar_is_leap end as birth_lunar_is_leap,
        case when (nullif(btrim(coalesce(pj.p->>'death_lunar_year', '')), '') is not null or nullif(btrim(coalesce(pj.p->>'death_lunar_month', '')), '') is not null) and (v_mode = 'update' or (x.death_lunar_year is null and x.death_lunar_month is null and x.death_lunar_day is null)) then nullif(pj.p->>'death_lunar_year','')::int else x.death_lunar_year end as death_lunar_year,
        case when (nullif(btrim(coalesce(pj.p->>'death_lunar_year', '')), '') is not null or nullif(btrim(coalesce(pj.p->>'death_lunar_month', '')), '') is not null) and (v_mode = 'update' or (x.death_lunar_year is null and x.death_lunar_month is null and x.death_lunar_day is null)) then nullif(pj.p->>'death_lunar_month','')::int else x.death_lunar_month end as death_lunar_month,
        case when (nullif(btrim(coalesce(pj.p->>'death_lunar_year', '')), '') is not null or nullif(btrim(coalesce(pj.p->>'death_lunar_month', '')), '') is not null) and (v_mode = 'update' or (x.death_lunar_year is null and x.death_lunar_month is null and x.death_lunar_day is null)) then nullif(pj.p->>'death_lunar_day','')::int else x.death_lunar_day end as death_lunar_day,
        case when (nullif(btrim(coalesce(pj.p->>'death_lunar_year', '')), '') is not null or nullif(btrim(coalesce(pj.p->>'death_lunar_month', '')), '') is not null) and (v_mode = 'update' or (x.death_lunar_year is null and x.death_lunar_month is null and x.death_lunar_day is null)) then coalesce((pj.p->>'death_lunar_is_leap')::boolean, false) else x.death_lunar_is_leap end as death_lunar_is_leap,
        case when (nullif(btrim(coalesce(pj.p->>'death_anniv_lunar_month', '')), '') is not null) and (v_mode = 'update' or (x.death_anniv_lunar_month is null and x.death_anniv_lunar_day is null)) then nullif(pj.p->>'death_anniv_lunar_month','')::int else x.death_anniv_lunar_month end as death_anniv_lunar_month,
        case when (nullif(btrim(coalesce(pj.p->>'death_anniv_lunar_month', '')), '') is not null) and (v_mode = 'update' or (x.death_anniv_lunar_month is null and x.death_anniv_lunar_day is null)) then nullif(pj.p->>'death_anniv_lunar_day','')::int else x.death_anniv_lunar_day end as death_anniv_lunar_day,
        case when (nullif(btrim(coalesce(pj.p->>'death_anniv_lunar_month', '')), '') is not null) and (v_mode = 'update' or (x.death_anniv_lunar_month is null and x.death_anniv_lunar_day is null)) then coalesce((pj.p->>'death_anniv_lunar_is_leap')::boolean, false) else x.death_anniv_lunar_is_leap end as death_anniv_lunar_is_leap,
        case when nullif(btrim(coalesce(pj.p->>'birth_order', '')), '') is not null and (v_mode = 'update' or x.birth_order is null) then (pj.p->>'birth_order')::int else x.birth_order end as birth_order,
        case when bm.id is not null and (v_mode = 'update' or x.branch_id is null) then bm.id else x.branch_id end as branch_id,
        case when (pj.p->>'is_living')::boolean is false and (v_mode = 'update' or (nullif(btrim(coalesce(pj.p->>'death_date', '')), '') is not null and x.death_date is null) or ((nullif(btrim(coalesce(pj.p->>'death_lunar_year', '')), '') is not null or nullif(btrim(coalesce(pj.p->>'death_lunar_month', '')), '') is not null) and x.death_lunar_year is null and x.death_lunar_month is null)) then false else x.is_living end as is_living
        from public.persons x
        join (select m.id, p from jsonb_array_elements(persons_arr) p
                join _pmap m on m.uid = p->>'uid' and not m.is_new) pj0 on pj0.id = x.id
        cross join lateral (select pj0.p as p) pj
        left join _bmap bm on bm.uid = pj.p->>'branch_uid'
      )
      update public.persons t set
        full_name = nv.full_name,
        gender = nv.gender,
        courtesy_name = nv.courtesy_name,
        nickname = nv.nickname,
        posthumous_name = nv.posthumous_name,
        birth_place = nv.birth_place,
        burial_place = nv.burial_place,
        bio = nv.bio,
        birth_date = nv.birth_date,
        birth_date_precision = nv.birth_date_precision,
        birth_date_qualifier = nv.birth_date_qualifier,
        death_date = nv.death_date,
        death_date_precision = nv.death_date_precision,
        death_date_qualifier = nv.death_date_qualifier,
        birth_lunar_year = nv.birth_lunar_year,
        birth_lunar_month = nv.birth_lunar_month,
        birth_lunar_day = nv.birth_lunar_day,
        birth_lunar_is_leap = nv.birth_lunar_is_leap,
        death_lunar_year = nv.death_lunar_year,
        death_lunar_month = nv.death_lunar_month,
        death_lunar_day = nv.death_lunar_day,
        death_lunar_is_leap = nv.death_lunar_is_leap,
        death_anniv_lunar_month = nv.death_anniv_lunar_month,
        death_anniv_lunar_day = nv.death_anniv_lunar_day,
        death_anniv_lunar_is_leap = nv.death_anniv_lunar_is_leap,
        birth_order = nv.birth_order,
        branch_id = nv.branch_id,
        is_living = nv.is_living
      from nv
      where t.id = nv.id and (t.full_name, t.gender, t.courtesy_name, t.nickname, t.posthumous_name, t.birth_place, t.burial_place, t.bio, t.birth_date, t.birth_date_precision, t.birth_date_qualifier, t.death_date, t.death_date_precision, t.death_date_qualifier, t.birth_lunar_year, t.birth_lunar_month, t.birth_lunar_day, t.birth_lunar_is_leap, t.death_lunar_year, t.death_lunar_month, t.death_lunar_day, t.death_lunar_is_leap, t.death_anniv_lunar_month, t.death_anniv_lunar_day, t.death_anniv_lunar_is_leap, t.birth_order, t.branch_id, t.is_living) is distinct from (nv.full_name, nv.gender, nv.courtesy_name, nv.nickname, nv.posthumous_name, nv.birth_place, nv.burial_place, nv.bio, nv.birth_date, nv.birth_date_precision, nv.birth_date_qualifier, nv.death_date, nv.death_date_precision, nv.death_date_qualifier, nv.birth_lunar_year, nv.birth_lunar_month, nv.birth_lunar_day, nv.birth_lunar_is_leap, nv.death_lunar_year, nv.death_lunar_month, nv.death_lunar_day, nv.death_lunar_is_leap, nv.death_anniv_lunar_month, nv.death_anniv_lunar_day, nv.death_anniv_lunar_is_leap, nv.birth_order, nv.branch_id, nv.is_living);
      get diagnostics n_p_upd = row_count;

      update public.families t set
        spouse_order = case when nullif(f->>'spouse_order', '') is not null and (v_mode = 'update' or t.spouse_order is null)
                            then (f->>'spouse_order')::int else t.spouse_order end,
        union_type = case when nullif(f->>'union_type', '') is not null and (v_mode = 'update' or t.union_type is null)
                          then f->>'union_type' else t.union_type end,
        notes = case when nullif(btrim(coalesce(f->>'notes', '')), '') is not null and (v_mode = 'update' or nullif(btrim(coalesce(t.notes, '')), '') is null)
                     then f->>'notes' else t.notes end
      from jsonb_array_elements(families_arr) f
      join _fmap m on m.uid = f->>'uid' and not m.is_new
      where t.id = m.id
        and (t.spouse_order, t.union_type, t.notes) is distinct from (
          case when nullif(f->>'spouse_order', '') is not null and (v_mode = 'update' or t.spouse_order is null) then (f->>'spouse_order')::int else t.spouse_order end,
          case when nullif(f->>'union_type', '') is not null and (v_mode = 'update' or t.union_type is null) then f->>'union_type' else t.union_type end,
          case when nullif(btrim(coalesce(f->>'notes', '')), '') is not null and (v_mode = 'update' or nullif(btrim(coalesce(t.notes, '')), '') is null) then f->>'notes' else t.notes end);
      get diagnostics n_f_upd = row_count;

      update public.branches t set
        ancestral_house = case when nullif(btrim(coalesce(b->>'ancestral_house', '')), '') is not null and (v_mode = 'update' or nullif(btrim(coalesce(t.ancestral_house, '')), '') is null)
                               then b->>'ancestral_house' else t.ancestral_house end,
        notes = case when nullif(btrim(coalesce(b->>'notes', '')), '') is not null and (v_mode = 'update' or nullif(btrim(coalesce(t.notes, '')), '') is null)
                     then b->>'notes' else t.notes end
      from jsonb_array_elements(branches_arr) b
      join _bmap m on m.uid = b->>'uid' and not m.is_new
      where t.id = m.id
        and (t.ancestral_house, t.notes) is distinct from (
          case when nullif(btrim(coalesce(b->>'ancestral_house', '')), '') is not null and (v_mode = 'update' or nullif(btrim(coalesce(t.ancestral_house, '')), '') is null) then b->>'ancestral_house' else t.ancestral_house end,
          case when nullif(btrim(coalesce(b->>'notes', '')), '') is not null and (v_mode = 'update' or nullif(btrim(coalesce(t.notes, '')), '') is null) then b->>'notes' else t.notes end);
      get diagnostics n_b_upd = row_count;
    end if;

    -- Chức tước: người mới tạo; người đã có chỉ khi mode ≠ skip và chưa có chức tước đó.
    insert into public.person_titles(clan_id, person_id, title, from_year, to_year, sort)
    select target_clan, m.id, t->>'title', nullif(t->>'from_year', '')::int, nullif(t->>'to_year', '')::int,
           coalesce(nullif(t->>'sort', '')::int, 0)
    from jsonb_array_elements(coalesce(payload->'titles', '[]'::jsonb)) t
    join _pmap m on m.uid = t->>'person_uid' and (m.is_new or v_mode <> 'skip')
    where btrim(coalesce(t->>'title', '')) <> ''
      and not exists (select 1 from public.person_titles pt
                       where pt.person_id = m.id and pt.title = t->>'title'
                         and coalesce(pt.from_year, 0) = coalesce(nullif(t->>'from_year', '')::int, 0)
                         and coalesce(pt.to_year, 0) = coalesce(nullif(t->>'to_year', '')::int, 0));
    get diagnostics n_titles = row_count;

    -- Nghề nghiệp, nơi ở, học vấn, tôn giáo… (person_facts): người mới, hoặc đã có khi mode ≠ skip và chưa có mục y hệt.
    insert into public.person_facts(clan_id, person_id, tag, fact_type, value, place, from_year, to_year,
                                    lunar_year, lunar_month, lunar_day, lunar_is_leap, note, sort, created_by)
    select target_clan, m.id, upper(f->>'tag'), nullif(left(f->>'fact_type', 100), ''), nullif(left(f->>'value', 500), ''),
           nullif(left(f->>'place', 300), ''), nullif(f->>'from_year', '')::int, nullif(f->>'to_year', '')::int,
           nullif(f->>'lunar_year', '')::int, nullif(f->>'lunar_month', '')::int, nullif(f->>'lunar_day', '')::int,
           coalesce((f->>'lunar_is_leap')::boolean, false) and nullif(f->>'lunar_month', '') is not null,
           nullif(left(f->>'note', 2000), ''), coalesce(nullif(f->>'sort', '')::int, 0), caller
    from jsonb_array_elements(coalesce(payload->'facts', '[]'::jsonb)) f
    join _pmap m on m.uid = f->>'person_uid' and (m.is_new or v_mode <> 'skip')
    where upper(f->>'tag') in ('OCCU','RESI','EDUC','RELI','NATI','PROP','CAST','DSCR','NCHI','CHR','BAPM','CREM',
                               'EMIG','IMMI','NATU','GRAD','RETI','PROB','WILL','CENS','EVEN')
      and not exists (select 1 from public.person_facts pf
                       where pf.person_id = m.id and pf.tag = upper(f->>'tag')
                         and coalesce(pf.fact_type, '') = coalesce(nullif(left(f->>'fact_type', 100), ''), '')
                         and coalesce(pf.value, '') = coalesce(nullif(left(f->>'value', 500), ''), '')
                         and coalesce(pf.place, '') = coalesce(nullif(left(f->>'place', 300), ''), '')
                         and coalesce(pf.from_year, 0) = coalesce(nullif(f->>'from_year', '')::int, 0)
                         and coalesce(pf.to_year, 0) = coalesce(nullif(f->>'to_year', '')::int, 0)
                         and coalesce(pf.lunar_year, 0) = coalesce(nullif(f->>'lunar_year', '')::int, 0)
                         and coalesce(pf.lunar_month, 0) = coalesce(nullif(f->>'lunar_month', '')::int, 0)
                         and coalesce(pf.lunar_day, 0) = coalesce(nullif(f->>'lunar_day', '')::int, 0));
    get diagnostics n_facts = row_count;

    -- Trích dẫn: khớp nguồn có sẵn; người/gia đình mới tạo, hoặc đã có khi mode ≠ skip (không trùng; `title:N` chỉ cho người mới).
    create temp table _smap on commit drop as
      select distinct on (u.uid) u.uid, u.id from (
        select d.s->>'uid' as uid,
          (select h.id from public.historical_sources h
            where h.id::text = d.s->>'uid'
               or lower(h.code) = lower(nullif(d.s->>'code', ''))
               or lower(h.title) = lower(d.s->>'title')
            order by (h.id::text = d.s->>'uid') desc,
                     (lower(h.code) = lower(coalesce(d.s->>'code', ''))) desc limit 1) as id
        from (select distinct c->'source' as s from jsonb_array_elements(cits) c) d
      ) u where u.id is not null order by u.uid;

    insert into public.person_citations(clan_id, person_id, family_id, field, source_id, locator, quote, confidence)
    select target_clan, pm.id, fm.id, left(c->>'field', 100), sm.id,
           coalesce(c->>'locator', ''), coalesce(c->>'quote', ''),
           coalesce(nullif(c->>'confidence', ''), 'single_source')
    from jsonb_array_elements(cits) c
    join _smap sm on sm.uid = c->'source'->>'uid'
    left join _pmap pm on pm.uid = c->>'person_uid' and (pm.is_new or (v_mode <> 'skip' and c->>'field' not like 'title:%'))
    left join _fmap fm on fm.uid = c->>'family_uid' and (fm.is_new or v_mode <> 'skip')
    where num_nonnulls(pm.id, fm.id) = 1
      and not exists (select 1 from public.person_citations pc
                       where pc.clan_id = target_clan and pc.person_id is not distinct from pm.id
                         and pc.family_id is not distinct from fm.id and pc.field = left(c->>'field', 100)
                         and pc.source_id = sm.id and pc.locator = coalesce(c->>'locator', ''));
    get diagnostics n_cits = row_count;

    select count(*) into n_cits_unmatched
      from jsonb_array_elements(cits) c
     where not exists (select 1 from _smap sm where sm.uid = c->'source'->>'uid');
    select coalesce(jsonb_agg(x.t), '[]'::jsonb) into unmatched from (
      select distinct c->'source'->>'title' as t from jsonb_array_elements(cits) c
       where not exists (select 1 from _smap sm where sm.uid = c->'source'->>'uid') order by 1 limit 10) x;

    -- Trưởng chi (chỉ cho chi mới tạo).
    update public.branches b
       set head_person_id = pm.id
      from jsonb_array_elements(branches_arr) bj
      join _bmap bm on bm.uid = bj->>'uid' and bm.is_new
      join _pmap pm on pm.uid = bj->>'head_uid'
     where b.id = bm.id;

    update public.clans
       set person_count = (select count(*) from public.persons where clan_id = target_clan and deleted_at is null)
     where id = target_clan;
    perform public.recompute_generation_for_clan(target_clan);

    select count(*) filter (where is_new), count(*) filter (where not is_new) into r_persons_new, r_persons_skipped from _pmap;
    select count(*) filter (where is_new), count(*) filter (where not is_new) into r_families_new, r_families_skipped from _fmap;
    select count(*) filter (where is_new), count(*) filter (where not is_new) into r_branches_new, r_branches_matched from _bmap;

    return jsonb_build_object(
      'persons_created', r_persons_new, 'persons_skipped', r_persons_skipped,
      'families_created', r_families_new, 'families_skipped', r_families_skipped,
      'branches_created', r_branches_new, 'branches_matched', r_branches_matched,
      'persons_updated', n_p_upd, 'families_updated', n_f_upd, 'branches_updated', n_b_upd, 'mode', v_mode,
      'titles_created', n_titles, 'facts_created', n_facts, 'citations_created', n_cits,
      'citations_unmatched_source', n_cits_unmatched, 'unmatched_sources', unmatched
    );
  end;
  $$;

revoke execute on function public.import_gedcom_vn(uuid, jsonb) from public, anon;
grant execute on function public.import_gedcom_vn(uuid, jsonb) to authenticated;
