-- ============================================================================
-- import_gedcom_vn_layer2: nhập lớp 2 của gói .gpvn (mộ phần, sự kiện, di sản) trong MỘT giao dịch.
--
-- Chạy SAU import_gedcom_vn (cây) để người đã có trong dòng họ. Tham chiếu người (personUid) khớp theo
-- persons.external_key hoặc persons.id; không thấy người thì bỏ tham chiếu đó (không bỏ cả mục) và đếm lại.
-- Bản ghi đã có (external_key hoặc id khớp uid) → BỎ QUA, không ghi đè. Bản mới: id mới, external_key = uid.
-- Nghĩa trang khớp theo tên (không phân biệt hoa thường) trong dòng họ, chưa có thì tạo.
-- Ảnh/âm thanh chỉ nhận liên kết ngoài (externalUrl); tệp trong media/ của gói chưa được nhập (SPEC §14).
-- Quyền: can_edit_clan. Cắt độ dài cho vừa ràng buộc của app (tên/tiêu đề ≤ 200).
-- ============================================================================

create or replace function public.import_gedcom_vn_layer2(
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
    rp jsonb; ev jsonb; he jsonb; x jsonb;
    new_id uuid; exist_id uuid; cem_id uuid; pid uuid; rid uuid;
    uid_txt text; lunar jsonb; use_lunar boolean;
    n_rp_new int := 0; n_rp_skip int := 0;
    n_ev_new int := 0; n_ev_skip int := 0; n_ev_invalid int := 0;
    n_he_new int := 0; n_he_skip int := 0;
    n_person_missing int := 0; n_media_local int := 0;
    place_map jsonb := '{}'::jsonb;  -- uid trong tệp → id trong DB (kể cả bản đã có)
  begin
    if caller is null then
      raise exception 'Not authenticated' using errcode = '42501';
    end if;
    if not public.can_edit_clan(target_clan) then
      raise exception 'Not allowed to edit this clan' using errcode = '42501';
    end if;

    create temp table _lp on commit drop as
      select id, external_key from public.persons where clan_id = target_clan and deleted_at is null;
    create index on _lp(external_key);
    create index on _lp((id::text));

    -- 1. Mộ phần ---------------------------------------------------------------------------
    for rp in select * from jsonb_array_elements(coalesce(payload->'restingPlaces', '[]'::jsonb)) loop
      uid_txt := rp->>'uid';
      select id into exist_id from public.resting_places
        where clan_id = target_clan and deleted_at is null and (external_key = uid_txt or id::text = uid_txt) limit 1;
      if exist_id is not null then
        place_map := place_map || jsonb_build_object(uid_txt, exist_id);
        n_rp_skip := n_rp_skip + 1;
        continue;
      end if;

      cem_id := null;
      if rp->'cemetery' is not null and rp->'cemetery' <> 'null'::jsonb then
        select id into cem_id from public.cemeteries
          where clan_id = target_clan and deleted_at is null
            and lower(btrim(name)) = lower(btrim(left(rp->'cemetery'->>'name', 200))) limit 1;
        if cem_id is null and btrim(coalesce(rp->'cemetery'->>'name', '')) <> '' then
          insert into public.cemeteries(clan_id, name, address, latitude, longitude, notes)
          values (target_clan, left(btrim(rp->'cemetery'->>'name'), 200), nullif(rp->'cemetery'->>'address', ''),
                  nullif(rp->'cemetery'->>'latitude', '')::float8, nullif(rp->'cemetery'->>'longitude', '')::float8,
                  nullif(rp->'cemetery'->>'notes', ''))
          returning id into cem_id;
        end if;
      end if;

      new_id := gen_random_uuid();
      insert into public.resting_places(
        id, clan_id, external_key, kind, name, location_name, location_detail, address, latitude, longitude,
        orientation, status, built_year, material, notes, cemetery_id)
      values (
        new_id, target_clan, uid_txt, (rp->>'kind')::resting_place_kind, left(nullif(rp->>'name', ''), 200),
        nullif(rp->>'locationName', ''), nullif(rp->>'locationDetail', ''), nullif(rp->>'address', ''),
        nullif(rp->>'latitude', '')::float8, nullif(rp->>'longitude', '')::float8,
        nullif(rp->>'orientation', ''), coalesce(nullif(rp->>'status', ''), 'existing')::resting_place_status,
        nullif(rp->>'builtYear', '')::int, nullif(rp->>'material', ''), nullif(rp->>'notes', ''), cem_id);
      place_map := place_map || jsonb_build_object(uid_txt, new_id);
      n_rp_new := n_rp_new + 1;

      for x in select * from jsonb_array_elements(coalesce(rp->'occupants', '[]'::jsonb)) loop
        select id into pid from _lp where external_key = x->>'personUid' or id::text = x->>'personUid' limit 1;
        if pid is null then n_person_missing := n_person_missing + 1; continue; end if;
        insert into public.resting_place_occupants(resting_place_id, person_id, clan_id, note)
        values (new_id, pid, target_clan, nullif(x->>'note', '')) on conflict do nothing;
      end loop;

      for x in select * from jsonb_array_elements(coalesce(rp->'relocations', '[]'::jsonb)) loop
        insert into public.resting_place_relocations(resting_place_id, clan_id, from_label, moved_on, note)
        values (new_id, target_clan, nullif(x->>'fromLabel', ''), nullif(x->>'movedOn', '')::date, nullif(x->>'note', ''));
      end loop;

      n_media_local := n_media_local + coalesce(jsonb_array_length(rp->'photos'), 0);
    end loop;

    -- 2. Sự kiện ---------------------------------------------------------------------------
    for ev in select * from jsonb_array_elements(coalesce(payload->'events', '[]'::jsonb)) loop
      uid_txt := ev->>'uid';
      if exists (select 1 from public.events where clan_id = target_clan and (external_key = uid_txt or id::text = uid_txt)) then
        n_ev_skip := n_ev_skip + 1;
        continue;
      end if;
      lunar := ev->'lunar';
      -- DB bắt buộc đúng MỘT trong hai: ngày dương hoặc tháng âm. Có tháng âm thì dùng âm; không thì dùng dương.
      use_lunar := lunar is not null and lunar <> 'null'::jsonb and nullif(lunar->>'month', '') is not null;
      if not use_lunar and nullif(ev->>'solarDate', '') is null then
        n_ev_invalid := n_ev_invalid + 1;
        continue;
      end if;
      pid := null; rid := null;
      if nullif(ev->>'relatedPersonUid', '') is not null then
        select id into pid from _lp where external_key = ev->>'relatedPersonUid' or id::text = ev->>'relatedPersonUid' limit 1;
        if pid is null then n_person_missing := n_person_missing + 1; end if;
      end if;
      if nullif(ev->>'restingPlaceUid', '') is not null then
        rid := nullif(place_map->>(ev->>'restingPlaceUid'), '')::uuid;
        if rid is null then
          select id into rid from public.resting_places
            where clan_id = target_clan and deleted_at is null
              and (external_key = ev->>'restingPlaceUid' or id::text = ev->>'restingPlaceUid') limit 1;
        end if;
      end if;
      insert into public.events(
        clan_id, external_key, title, event_type, date_solar, lunar_year, lunar_month, lunar_day, lunar_is_leap,
        is_yearly, related_person_id, resting_place_id, notes)
      values (
        target_clan, uid_txt, left(ev->>'title', 200), coalesce(nullif(ev->>'type', ''), 'custom'),
        case when use_lunar then null else (ev->>'solarDate')::date end,
        case when use_lunar then nullif(lunar->>'year', '')::int end,
        case when use_lunar then nullif(lunar->>'month', '')::int end,
        case when use_lunar then nullif(lunar->>'day', '')::int end,
        use_lunar and coalesce((lunar->>'leap')::boolean, false),
        coalesce((ev->>'isYearly')::boolean, false) and use_lunar and nullif(lunar->>'day', '') is not null,
        pid, rid, nullif(ev->>'notes', ''));
      n_ev_new := n_ev_new + 1;
    end loop;

    -- 3. Di sản ----------------------------------------------------------------------------
    for he in select * from jsonb_array_elements(coalesce(payload->'heritage', '[]'::jsonb)) loop
      uid_txt := he->>'uid';
      if exists (select 1 from public.heritage_items
                  where clan_id = target_clan and deleted_at is null and (external_key = uid_txt or id::text = uid_txt)) then
        n_he_skip := n_he_skip + 1;
        continue;
      end if;
      new_id := gen_random_uuid();
      insert into public.heritage_items(
        id, clan_id, external_key, category, status, title, summary, body, sections, built_year,
        location_name, address, latitude, longitude, sort, created_by)
      values (
        new_id, target_clan, uid_txt, (he->>'category')::heritage_category,
        coalesce(nullif(he->>'status', ''), 'active')::heritage_status, left(he->>'title', 200),
        nullif(he->>'summary', ''), nullif(he->>'body', ''), coalesce(he->'sections', '[]'::jsonb),
        nullif(he->>'builtYear', '')::int, nullif(he->>'locationName', ''), nullif(he->>'address', ''),
        nullif(he->>'latitude', '')::float8, nullif(he->>'longitude', '')::float8,
        coalesce(nullif(he->>'sort', '')::int, 0), caller);
      n_he_new := n_he_new + 1;

      for x in select * from jsonb_array_elements(coalesce(he->'people', '[]'::jsonb)) loop
        select id into pid from _lp where external_key = x->>'personUid' or id::text = x->>'personUid' limit 1;
        if pid is null then n_person_missing := n_person_missing + 1; continue; end if;
        insert into public.heritage_people(item_id, person_id, clan_id, role_note)
        values (new_id, pid, target_clan, nullif(x->>'roleNote', '')) on conflict do nothing;
      end loop;

      for x in select * from jsonb_array_elements(coalesce(he->'media', '[]'::jsonb)) loop
        if nullif(x->>'externalUrl', '') is null then
          n_media_local := n_media_local + 1;
          continue;
        end if;
        insert into public.heritage_media(item_id, clan_id, kind, external_url, caption, sort, duration_sec)
        values (new_id, target_clan, (x->>'kind')::heritage_media_kind, x->>'externalUrl', nullif(x->>'caption', ''),
                coalesce(nullif(x->>'sort', '')::int, 0), nullif(x->>'durationSec', '')::float8::int);
      end loop;
    end loop;

    return jsonb_build_object(
      'resting_places_created', n_rp_new, 'resting_places_skipped', n_rp_skip,
      'events_created', n_ev_new, 'events_skipped', n_ev_skip, 'events_invalid', n_ev_invalid,
      'heritage_created', n_he_new, 'heritage_skipped', n_he_skip,
      'person_refs_missing', n_person_missing, 'local_media_ignored', n_media_local
    );
  end;
  $$;

revoke execute on function public.import_gedcom_vn_layer2(uuid, jsonb) from public, anon;
grant execute on function public.import_gedcom_vn_layer2(uuid, jsonb) to authenticated;
