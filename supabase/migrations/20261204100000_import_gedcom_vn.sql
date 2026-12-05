-- ============================================================================
-- import_gedcom_vn: nhập một cây GEDCOM-VN đã chuẩn hoá ở client, trong MỘT giao dịch.
--
-- Khác bulk_import_persons (chỉ vài cột): mang đủ âm lịch + cờ nhuận, mức chắc chắn
-- của ngày, thứ tự con/vợ, loại hôn nhân, con nuôi, chi (nhà thờ, ghi chú, trưởng chi).
--
-- Nhận ra bản ghi trùng theo UID của tệp:
--   - người/gia đình đã có trong dòng họ (external_key = uid HOẶC id::text = uid) → BỎ QUA
--     (không ghi đè dữ liệu đã nhập tay), nhưng gia đình mới vẫn nối tới người đã có.
--   - còn lại → tạo mới với id mới, external_key = uid (nhập lại cùng tệp sẽ không nhân đôi).
--   - chi: khớp theo id hoặc tên (không phân biệt hoa thường) trong dòng họ.
-- Quyền: can_edit_clan. Giới hạn max_persons tính cộng dồn, tất cả hoặc không gì cả.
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
  begin
    if caller is null then
      raise exception 'Not authenticated' using errcode = '42501';
    end if;
    if not public.can_edit_clan(target_clan) then
      raise exception 'Not allowed to edit this clan' using errcode = '42501';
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
      'branches_created', r_branches_new, 'branches_matched', r_branches_matched
    );
  end;
  $$;

revoke execute on function public.import_gedcom_vn(uuid, jsonb) from public, anon;
grant execute on function public.import_gedcom_vn(uuid, jsonb) to authenticated;
