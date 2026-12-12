-- Đại gia phả: đưa một dòng họ CÔNG KHAI vào cây (chủ dòng họ hoặc admin hệ thống), theo hướng "sao chép với id mới + giữ liên kết danh bạ".
--
-- * Mỗi người được sao chép thành một dòng community_persons MỚI (id mới) kèm origin_clan_id / origin_person_id. Quan hệ cha mẹ,
--   vợ chồng được chụp MỘT LẦN từ dòng họ (thuộc về Đại gia phả): dòng họ đổi quan hệ sau đó thì Đại gia phả không tự đổi nên
--   không vỡ các nhánh đã gắn bên dưới. Chạy lại hàm này chỉ THÊM người / quan hệ mới, không xoá hay sửa gì đã có.
-- * Thông tin hiển thị (tên, năm sinh – mất, nơi sinh) được CẬP NHẬT ĐỊNH KỲ từ danh bạ dòng họ bởi community_sync_origin()
--   (mỗi đêm nếu có pg_cron, hoặc chủ dòng họ bấm đồng bộ). Người bị xoá ở dòng họ: giữ bản cuối + origin_retired_at.
--   Dòng họ chuyển riêng tư / người trở thành "còn sống": bản sao bị ẩn (hidden_reason = 'origin').
-- * Chỉ dòng họ công khai (visibility = 'public' và public_show_tree); người còn sống không được đưa sang. Bản sao được khoá
--   dữ kiện (locked_at) vì thông tin thuộc về dòng họ; người dùng chỉ thêm con cháu / nhánh bên dưới.
--
-- Không sửa bảng clans / persons / families, không thêm trigger vào chúng.
--
-- Rollback:
--   drop function if exists public.community_import_clan(uuid);
--   drop function if exists public.community_sync_origin(uuid);
--   select cron.unschedule('community-sync-origin');  -- nếu đã lên lịch
--   alter table public.community_persons drop column origin_clan_id, drop column origin_person_id,
--     drop column origin_synced_at, drop column origin_retired_at;
--   (rồi chạy lại hàm community_window của migration 20261212200000 để bỏ hai trường origin ở kết quả)

alter table public.community_persons
  add column if not exists origin_clan_id uuid,
  add column if not exists origin_person_id uuid,
  add column if not exists origin_synced_at timestamptz,
  add column if not exists origin_retired_at timestamptz;

create unique index if not exists community_persons_origin_person_uidx
  on public.community_persons (origin_person_id) where origin_person_id is not null;
create index if not exists community_persons_origin_clan_idx
  on public.community_persons (origin_clan_id) where origin_clan_id is not null;

-- Năm từ ngày (null nếu ngoài 1..2100).
create or replace function public.community_year_of(p_date date)
  returns integer
  language sql
  immutable
as $$
  select case when p_date is null then null
              when extract(year from p_date) between 1 and 2100 then extract(year from p_date)::int end
$$;

create or replace function public.community_import_clan(p_clan uuid)
  returns jsonb
  language plpgsql
  security definer
  set search_path = public, pg_temp
  set statement_timeout = '60s'
as $$
declare
  v_uid uuid := auth.uid();
  v_clan record;
  v_persons integer;
  v_parents integer;
  v_spouses integer;
  v_skipped_living integer;
  v_skipped_other integer;
begin
  perform public.community_assert_writer();

  select id, name, owner_id, visibility, public_show_tree into v_clan from public.clans where id = p_clan;
  if not found then
    raise exception 'community_clan_missing' using errcode = '22023';
  end if;
  -- Chủ dòng họ hoặc admin hệ thống.
  if v_clan.owner_id is distinct from v_uid and not public.is_platform_admin() then
    raise exception 'community_clan_owner_only' using errcode = '42501';
  end if;
  if v_clan.visibility <> 'public' or not coalesce(v_clan.public_show_tree, false) then
    raise exception 'community_clan_not_public' using errcode = '22023';
  end if;

  select count(*) filter (where is_living), count(*) filter (where not is_living and (gender not in ('M', 'F') or btrim(full_name) = ''))
    into v_skipped_living, v_skipped_other
    from public.persons where clan_id = p_clan and deleted_at is null;

  with ins as (
    insert into public.community_persons
      (full_name, gender, birth_year, death_year, is_living, birth_place, source, created_by,
       locked_at, locked_by, origin_clan_id, origin_person_id, origin_synced_at)
    select left(btrim(p.full_name), 120), p.gender,
           public.community_year_of(p.birth_date),
           case when public.community_year_of(p.death_date) >= coalesce(public.community_year_of(p.birth_date), 0)
                then public.community_year_of(p.death_date) end,
           false, nullif(left(btrim(coalesce(p.birth_place, '')), 160), ''),
           left('Danh bạ dòng họ ' || v_clan.name, 500), v_uid,
           now(), v_uid, p_clan, p.id, now()
      from public.persons p
     where p.clan_id = p_clan and p.deleted_at is null and not p.is_living
       and p.gender in ('M', 'F') and btrim(p.full_name) <> ''
       and not exists (select 1 from public.community_persons c where c.origin_person_id = p.id)
    returning 1
  )
  select count(*) into v_persons from ins;

  with ins as (
    insert into public.community_parent_links (child_id, parent_id, role, created_by)
    select cc.id, cp.id, r.role, v_uid
      from public.persons p
      join public.families f on f.id = p.birth_family_id and f.deleted_at is null
      join public.community_persons cc on cc.origin_person_id = p.id
      cross join lateral (values ('father', f.husband_id), ('mother', f.wife_id)) as r(role, parent_origin)
      join public.community_persons cp on cp.origin_person_id = r.parent_origin
     where p.clan_id = p_clan and p.deleted_at is null and cc.id <> cp.id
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
    on conflict do nothing
    returning 1
  )
  select count(*) into v_spouses from ins;

  return jsonb_build_object(
    'imported', v_persons, 'parent_links', v_parents, 'spouse_links', v_spouses,
    'skipped_living', v_skipped_living, 'skipped_other', v_skipped_other);
end;
$$;

-- Cập nhật thông tin các bản sao từ danh bạ dòng họ. p_clan null = mọi dòng họ (chỉ admin hệ thống hoặc lịch chạy nền).
create or replace function public.community_sync_origin(p_clan uuid default null)
  returns jsonb
  language plpgsql
  security definer
  set search_path = public, pg_temp
  set statement_timeout = '120s'
as $$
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

  -- 1. thông tin đổi ở danh bạ → cập nhật bản sao (không đổi giới tính: sẽ làm sai vai cha / mẹ).
  with upd as (
    update public.community_persons c
       set full_name = left(btrim(p.full_name), 120),
           birth_year = public.community_year_of(p.birth_date),
           death_year = case when public.community_year_of(p.death_date) >= coalesce(public.community_year_of(p.birth_date), 0)
                             then public.community_year_of(p.death_date) end,
           birth_place = nullif(left(btrim(coalesce(p.birth_place, '')), 160), ''),
           origin_synced_at = now(), updated_at = now()
      from public.persons p
      join public.clans cl on cl.id = p.clan_id
     where c.origin_person_id = p.id and c.deleted_at is null
       and (p_clan is null or c.origin_clan_id = p_clan)
       and p.deleted_at is null and not p.is_living and btrim(p.full_name) <> ''
       and cl.visibility = 'public' and coalesce(cl.public_show_tree, false)
       and (c.full_name, c.birth_year, c.death_year, c.birth_place) is distinct from
           (left(btrim(p.full_name), 120), public.community_year_of(p.birth_date),
            case when public.community_year_of(p.death_date) >= coalesce(public.community_year_of(p.birth_date), 0)
                 then public.community_year_of(p.death_date) end,
            nullif(left(btrim(coalesce(p.birth_place, '')), 160), ''))
    returning 1
  )
  select count(*) into v_updated from upd;

  -- 2. người bị xoá ở dòng họ: giữ bản cuối, đánh dấu đã rút khỏi danh bạ.
  with r as (
    update public.community_persons c
       set origin_retired_at = coalesce(c.origin_retired_at, now()), updated_at = now()
     where c.origin_person_id is not null and c.deleted_at is null and c.origin_retired_at is null
       and (p_clan is null or c.origin_clan_id = p_clan)
       and not exists (select 1 from public.persons p where p.id = c.origin_person_id and p.deleted_at is null)
    returning 1
  )
  select count(*) into v_retired from r;

  -- 3. dòng họ không còn công khai, hoặc người trở thành "còn sống": ẩn bản sao (hiện lại khi đủ điều kiện).
  with h as (
    update public.community_persons c
       set hidden_at = now(), hidden_reason = 'origin', updated_at = now()
      from public.persons p
      join public.clans cl on cl.id = p.clan_id
     where c.origin_person_id = p.id and c.deleted_at is null and c.hidden_at is null
       and (p_clan is null or c.origin_clan_id = p_clan)
       and (p.is_living or cl.visibility <> 'public' or not coalesce(cl.public_show_tree, false))
    returning 1
  )
  select count(*) into v_hidden from h;

  update public.community_persons c
     set hidden_at = null, hidden_reason = null, updated_at = now()
    from public.persons p
    join public.clans cl on cl.id = p.clan_id
   where c.origin_person_id = p.id and c.hidden_reason = 'origin'
     and (p_clan is null or c.origin_clan_id = p_clan)
     and not p.is_living and cl.visibility = 'public' and coalesce(cl.public_show_tree, false);

  return jsonb_build_object('updated', v_updated, 'retired', v_retired, 'hidden', v_hidden);
end;
$$;

revoke all on function public.community_import_clan(uuid) from public, anon;
revoke all on function public.community_sync_origin(uuid) from public, anon;
grant execute on function public.community_import_clan(uuid) to authenticated;
grant execute on function public.community_sync_origin(uuid) to authenticated;

-- Lịch chạy mỗi đêm nếu có pg_cron (mặc định 19:30 UTC = 02:30 giờ Việt Nam).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('community-sync-origin', '30 19 * * *', 'select public.community_sync_origin(null)');
  end if;
end $$;

-- Kết quả community_window kèm origin_clan / origin_person để giao diện có nút "Xem trong danh bạ dòng họ".
do $$
declare
  r record;
begin
  for r in
    select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname = 'community_window'
  loop
    execute replace(
      pg_get_functiondef(r.oid),
      '''claimed'', t.claimed_by is not null,',
      '''claimed'', t.claimed_by is not null, ''origin_clan'', t.origin_clan_id, ''origin_person'', t.origin_person_id, ''origin_retired'', t.origin_retired_at is not null,');
  end loop;
end $$;

notify pgrst, 'reload schema';
