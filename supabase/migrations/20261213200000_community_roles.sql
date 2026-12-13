-- Rollback: khôi phục community_revert_edit(bigint) từ 20261211160000_community_tree_p2.sql, rồi xoá các hàm theo thứ tự community_admin_set_roles(jsonb),
-- community_set_role(uuid, text), community_write_role(uuid, text),
-- community_person_roles(), rồi alter table public.community_persons drop column role.

alter table public.community_persons add column role text
  check (role in ('vua_khai_quoc', 'vua', 'hoang_hau', 'thua_tuong', 'danh_tuong', 'danh_nhan'));

create function public.community_person_roles() returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  perform public.community_assert_viewer(2);
  return coalesce((
    select jsonb_object_agg(p.id, p.role)
    from public.community_persons p
    where p.role is not null and p.deleted_at is null
      and (auth.uid() is not null or (not p.is_living and p.hidden_at is null))
      and public.community_mask_of(p) is null
  ), '{}'::jsonb);
end;
$$;

-- Hàm nội bộ dùng chung cho hai đường ghi, giữ lịch sử nhất quán khi sửa đồng thời.
create function public.community_write_role(p_id uuid, p_role text) returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v public.community_persons;
begin
  select * into v from public.community_persons
    where id = p_id and deleted_at is null for update;
  if not found or public.community_mask_of(v) is not null then
    raise exception 'community_person_missing' using errcode = '22023';
  end if;
  if v.role is distinct from p_role then
    update public.community_persons set role = p_role, updated_at = now() where id = p_id;
    insert into public.community_edits (person_id, action, field, old_value, new_value, by_user)
    values (p_id, 'edit', 'role', coalesce(to_jsonb(v.role), 'null'), coalesce(to_jsonb(p_role), 'null'), auth.uid());
  end if;
exception when check_violation then
  raise exception 'community_invalid_role' using errcode = '22023';
end;
$$;

create function public.community_set_role(p_id uuid, p_role text) returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  perform public.community_assert_writer();
  if public.community_effective_tier(auth.uid()) not in ('trusted', 'moderator') then
    raise exception 'community_edit_tier' using errcode = '42501';
  end if;
  perform public.community_write_role(p_id, p_role);
end;
$$;

create function public.community_admin_set_roles(p_items jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  item jsonb;
  pos bigint;
  person_id uuid;
  applied integer := 0;
  errors jsonb := '[]';
begin
  if public.is_platform_admin() is not true then
    raise exception 'community_moderator_only' using errcode = '42501';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'community_invalid_role_items' using errcode = '22023';
  end if;
  if jsonb_array_length(p_items) > 500 then
    raise exception 'community_invalid_role_items' using errcode = '22023';
  end if;
  for item, pos in select value, ordinality from jsonb_array_elements(p_items) with ordinality loop
    begin
      if jsonb_typeof(item) <> 'object' or not (item ? 'role')
        or jsonb_typeof(item->'role') not in ('string', 'null')
        or num_nonnulls(item->>'id', item->>'key') <> 1 then
        raise exception 'community_invalid_role_item' using errcode = '22023';
      end if;
      if item->>'id' is not null then
        person_id := (item->>'id')::uuid;
      else
        select id into person_id from public.community_persons
          where ext_key = item->>'key' and deleted_at is null;
      end if;
      perform public.community_write_role(person_id, item->>'role');
      applied := applied + 1;
    exception when data_exception or check_violation then
      errors := errors || jsonb_build_array(jsonb_build_object(
        'index', pos - 1, 'id', item->>'id', 'key', item->>'key', 'error', sqlerrm));
    end;
  end loop;
  return jsonb_build_object('applied', applied, 'errors', errors);
end;
$$;

revoke all on function public.community_person_roles() from public;
grant execute on function public.community_person_roles() to anon, authenticated;
revoke all on function public.community_write_role(uuid, text) from public, anon, authenticated, service_role;
revoke all on function public.community_set_role(uuid, text) from public, anon;
revoke all on function public.community_admin_set_roles(jsonb) from public, anon;
grant execute on function public.community_set_role(uuid, text) to authenticated;
grant execute on function public.community_admin_set_roles(jsonb) to authenticated;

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
$$;

notify pgrst, 'reload schema';
