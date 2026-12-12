-- Đại gia phả: các hàm DÀNH CHO ADMIN HỆ THỐNG để AI (qua MCP, token gói admin) dựng cây hàng loạt và dọn dữ liệu.
--
-- * community_admin_upsert_nodes: thêm / cập nhật NHIỀU người cùng lúc, khoá theo `ext_key` (khoá ổn định do người gọi đặt) nên
--   chạy lại nhiều lần không nhân đôi. Nối cha / mẹ / vợ chồng theo khoá hoặc theo id; lỗi từng nút / từng quan hệ được báo
--   riêng, phần còn lại vẫn áp dụng. Không ghi nhật ký community_edits từng người (tránh tràn bảng hoạt động).
-- * community_admin_delete_person: xoá mềm một người (từ chối nếu còn con, trừ khi p_detach = true).
-- * community_admin_unlink: gỡ một liên kết cha / mẹ hoặc vợ chồng.
-- Chỉ is_platform_admin() mới gọi được. Không đụng clans / persons / families.
--
-- Rollback:
--   drop function if exists public.community_admin_upsert_nodes(jsonb, boolean);
--   drop function if exists public.community_admin_delete_person(uuid, text, boolean);
--   drop function if exists public.community_admin_unlink(text, uuid, uuid);
--   alter table public.community_persons drop column ext_key;

alter table public.community_persons add column if not exists ext_key text;
create unique index if not exists community_persons_ext_key_uidx
  on public.community_persons (ext_key) where ext_key is not null;

create or replace function public.community_admin_upsert_nodes(p_nodes jsonb, p_lock boolean default true)
  returns jsonb
  language plpgsql
  security definer
  set search_path = public, pg_temp
  set statement_timeout = '120s'
as $$
declare
  v_uid uuid := auth.uid();
  n jsonb;
  v_key text;
  v_id uuid;
  v_existing uuid;
  v_name text;
  v_gender text;
  v_by integer;
  v_dy integer;
  v_created integer := 0;
  v_updated integer := 0;
  v_links integer := 0;
  v_ids jsonb := '{}'::jsonb;
  v_errors jsonb := '[]'::jsonb;
  v_ref text;
  v_role text;
  v_target uuid;
  v_parent public.community_persons;
  v_child public.community_persons;
  v_sp jsonb;
  v_sp_id uuid;
  v_expect text;
begin
  if v_uid is null or not public.is_platform_admin() then
    raise exception 'community_admin_only' using errcode = '42501';
  end if;
  if jsonb_typeof(p_nodes) <> 'array' or jsonb_array_length(p_nodes) = 0 or jsonb_array_length(p_nodes) > 500 then
    raise exception 'community_bad_payload: cần mảng 1–500 nút' using errcode = '22023';
  end if;

  -- Lượt 1: tạo / cập nhật từng người.
  for n in select * from jsonb_array_elements(p_nodes) loop
    v_key := nullif(btrim(n->>'key'), '');
    begin
      if v_key is null or char_length(v_key) > 120 then
        raise exception 'thiếu key (≤120 ký tự)';
      end if;
      v_name := nullif(left(btrim(coalesce(n->>'name', '')), 120), '');
      v_gender := n->>'gender';
      v_by := nullif(n->>'birth_year', '')::int;
      v_dy := nullif(n->>'death_year', '')::int;
      if v_by is not null and v_by not between 1 and 2100 then raise exception 'birth_year ngoài 1–2100'; end if;
      if v_dy is not null and v_dy not between 1 and 2100 then raise exception 'death_year ngoài 1–2100'; end if;
      if v_by is not null and v_dy is not null and v_dy < v_by then raise exception 'năm mất trước năm sinh'; end if;
      if v_name is not null and v_name like '%://%' then raise exception 'tên không được chứa liên kết'; end if;

      select id into v_existing from public.community_persons where ext_key = v_key and deleted_at is null;
      if v_existing is null then
        if v_name is null then raise exception 'nút mới cần name'; end if;
        if v_gender not in ('M', 'F') then raise exception 'nút mới cần gender M hoặc F'; end if;
        insert into public.community_persons
          (full_name, gender, birth_year, death_year, is_living, birth_place, source, created_by, locked_at, locked_by, ext_key)
        values
          (v_name, v_gender, v_by, v_dy, false,
           nullif(left(btrim(coalesce(n->>'birth_place', '')), 160), ''),
           nullif(left(btrim(coalesce(n->>'source', '')), 500), ''),
           v_uid, case when p_lock then now() end, case when p_lock then v_uid end, v_key)
        returning id into v_id;
        v_created := v_created + 1;
      else
        v_id := v_existing;
        update public.community_persons
           set full_name = coalesce(v_name, full_name),
               birth_year = case when n ? 'birth_year' then v_by else birth_year end,
               death_year = case when n ? 'death_year' then v_dy else death_year end,
               birth_place = case when n ? 'birth_place' then nullif(left(btrim(coalesce(n->>'birth_place', '')), 160), '') else birth_place end,
               source = case when n ? 'source' then nullif(left(btrim(coalesce(n->>'source', '')), 500), '') else source end,
               updated_at = now()
         where id = v_id;
        v_updated := v_updated + 1;
      end if;
      v_ids := v_ids || jsonb_build_object(v_key, v_id);
    exception when others then
      v_errors := v_errors || jsonb_build_object('key', v_key, 'error', sqlerrm);
    end;
  end loop;

  -- Lượt 2: quan hệ. `father` / `mother` / `spouses` là khoá (trong lần gọi này hoặc đã có ext_key) hoặc id.
  for n in select * from jsonb_array_elements(p_nodes) loop
    v_key := nullif(btrim(n->>'key'), '');
    continue when v_key is null or not (v_ids ? v_key);
    v_id := (v_ids->>v_key)::uuid;
    select * into v_child from public.community_persons where id = v_id;

    foreach v_role in array array['father', 'mother'] loop
      v_ref := nullif(btrim(n->>v_role), '');
      continue when v_ref is null;
      begin
        v_target := case when v_ids ? v_ref then (v_ids->>v_ref)::uuid
                         when v_ref ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then v_ref::uuid
                         else (select id from public.community_persons where ext_key = v_ref and deleted_at is null) end;
        if v_target is null then raise exception 'không tìm thấy % "%"', v_role, v_ref; end if;
        select * into v_parent from public.community_persons where id = v_target and deleted_at is null;
        if v_parent.id is null then raise exception '% "%" không tồn tại', v_role, v_ref; end if;
        v_expect := case when v_role = 'father' then 'M' else 'F' end;
        if v_parent.gender <> v_expect then
          raise exception '% "%" sai giới tính', v_role, v_ref;
        end if;
        if exists (select 1 from public.community_parent_links where child_id = v_id and role = v_role) then
          if exists (select 1 from public.community_parent_links where child_id = v_id and role = v_role and parent_id = v_target) then
            continue;
          end if;
          raise exception '% đã có người khác (gỡ bằng community_admin_unlink trước)', v_role;
        end if;
        if public.community_is_ancestor(v_id, v_target) or v_id = v_target then raise exception 'tạo vòng cha–con với "%"', v_ref; end if;
        if v_child.birth_year is not null and v_parent.birth_year is not null and v_parent.birth_year >= v_child.birth_year then
          raise exception '% "%" sinh sau hoặc cùng năm với con', v_role, v_ref;
        end if;
        insert into public.community_parent_links (child_id, parent_id, role, created_by)
        values (v_id, v_target, v_role, v_uid);
        v_links := v_links + 1;
      exception when others then
        v_errors := v_errors || jsonb_build_object('key', v_key, 'error', sqlerrm);
      end;
    end loop;

    if jsonb_typeof(n->'spouses') = 'array' then
      for v_sp in select * from jsonb_array_elements(n->'spouses') loop
        begin
          v_ref := btrim(v_sp #>> '{}');
          v_sp_id := case when v_ids ? v_ref then (v_ids->>v_ref)::uuid
                          when v_ref ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then v_ref::uuid
                          else (select id from public.community_persons where ext_key = v_ref and deleted_at is null) end;
          if v_sp_id is null or v_sp_id = v_id then raise exception 'không tìm thấy vợ/chồng "%"', v_ref; end if;
          if not exists (select 1 from public.community_persons where id = v_sp_id and deleted_at is null) then
            raise exception 'vợ/chồng "%" không tồn tại', v_ref;
          end if;
          insert into public.community_spouse_links (a_id, b_id, created_by)
          values (least(v_id, v_sp_id), greatest(v_id, v_sp_id), v_uid)
          on conflict do nothing;
          if found then v_links := v_links + 1; end if;
        exception when others then
          v_errors := v_errors || jsonb_build_object('key', v_key, 'error', sqlerrm);
        end;
      end loop;
    end if;
  end loop;

  return jsonb_build_object('created', v_created, 'updated', v_updated, 'links', v_links, 'ids', v_ids, 'errors', v_errors);
end;
$$;

create or replace function public.community_admin_delete_person(p_id uuid, p_reason text, p_detach boolean default false)
  returns void
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null or not public.is_platform_admin() then
    raise exception 'community_admin_only' using errcode = '42501';
  end if;
  if length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'community_reason_required' using errcode = '22023';
  end if;
  if not exists (select 1 from public.community_persons where id = p_id and deleted_at is null) then
    raise exception 'community_person_missing' using errcode = '22023';
  end if;
  if not p_detach and exists (
    select 1 from public.community_parent_links l
      join public.community_persons c on c.id = l.child_id and c.deleted_at is null
     where l.parent_id = p_id) then
    raise exception 'community_has_children: còn con cháu; dùng detach=true để gỡ liên kết với con rồi xoá' using errcode = '23503';
  end if;
  if p_detach then
    delete from public.community_parent_links where parent_id = p_id;
  end if;
  delete from public.community_parent_links where child_id = p_id;
  delete from public.community_spouse_links where a_id = p_id or b_id = p_id;
  update public.community_persons
     set deleted_at = now(), deleted_by = auth.uid(), updated_at = now()
   where id = p_id;
end;
$$;

create or replace function public.community_admin_unlink(p_kind text, p_a uuid, p_b uuid default null)
  returns integer
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
declare
  v_n integer;
begin
  if auth.uid() is null or not public.is_platform_admin() then
    raise exception 'community_admin_only' using errcode = '42501';
  end if;
  if p_kind in ('father', 'mother') then
    delete from public.community_parent_links where child_id = p_a and role = p_kind;
  elsif p_kind = 'spouse' then
    delete from public.community_spouse_links where a_id = least(p_a, p_b) and b_id = greatest(p_a, p_b);
  else
    raise exception 'community_bad_action' using errcode = '22023';
  end if;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

revoke all on function public.community_admin_upsert_nodes(jsonb, boolean) from public, anon;
revoke all on function public.community_admin_delete_person(uuid, text, boolean) from public, anon;
revoke all on function public.community_admin_unlink(text, uuid, uuid) from public, anon;
grant execute on function public.community_admin_upsert_nodes(jsonb, boolean) to authenticated;
grant execute on function public.community_admin_delete_person(uuid, text, boolean) to authenticated;
grant execute on function public.community_admin_unlink(text, uuid, uuid) to authenticated;
notify pgrst, 'reload schema';
