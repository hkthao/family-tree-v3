-- Đại gia phả: thêm cả nhánh từ file Excel / CSV / GEDCOM. Trình duyệt đọc file và gửi danh sách người + quan hệ; hàm này
-- kiểm quyền, hạn mức và dữ liệu rồi ghi TẤT CẢ trong một giao dịch (lỗi ở đâu thì không ghi gì).
--
-- * Cùng chốt chặn với thêm tay: community_assert_writer, hạn mức ngày theo bậc (mỗi người trong file = 1 lượt).
-- * Người còn sống KHÔNG nhận qua file (như khi sao chép dòng họ): luôn ghi is_living = false, trình duyệt đã loại trước.
-- * Bắt buộc ghi nguồn. Tối đa 500 người mỗi file. Nhánh mới đứng độc lập (treo dưới gốc chung), nối sau bằng công cụ nối.
-- * p_dry_run = true: chỉ kiểm, trả số người có thể trùng và hạn mức còn lại, không ghi.
--
-- Rollback: drop function if exists public.community_import_file(jsonb, jsonb, jsonb, text, boolean);

create or replace function public.community_import_file(
  p_persons jsonb,
  p_parents jsonb default '[]'::jsonb,
  p_spouses jsonb default '[]'::jsonb,
  p_source text default null,
  p_dry_run boolean default false
)
  returns jsonb
  language plpgsql
  security definer
  set search_path = public, pg_temp
  set statement_timeout = '60s'
as $$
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
                  where c.deleted_at is null and lower(c.full_name) = lower(btrim(x.name))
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
$$;

revoke all on function public.community_import_file(jsonb, jsonb, jsonb, text, boolean) from public, anon;
grant execute on function public.community_import_file(jsonb, jsonb, jsonb, text, boolean) to authenticated;

notify pgrst, 'reload schema';
