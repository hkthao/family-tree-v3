-- Dọn gia đình "mồ côi": xoá người chỉ đặt persons.deleted_at (xoá mềm, để Hoàn tác từ Nhật ký) mà KHÔNG đụng các gia đình có người đó,
-- nên mỗi lần xoá hàng loạt để lại hàng nghìn bản ghi families trỏ tới người đã xoá (không hiện ở đâu, làm lệch số đếm).
-- Hàm này xoá mềm các gia đình mà KHÔNG còn ai sống liên quan: cả vợ và chồng đều đã xoá (hoặc để trống) và không có người con
-- còn sống (cha mẹ ruột hay nuôi). Chỉ gia đình mà mọi người đã xoá đều bị xoá QUÁ `p_min_age` (mặc định 30 ngày = hạn giữ Nhật ký,
-- sau đó không còn Hoàn tác) mới bị dọn, nên Hoàn tác vẫn đủ gia đình. Mỗi bản ghi được chụp nguyên dạng (jsonb) vào
-- purged_orphan_families TRƯỚC khi dọn để khôi phục được (restore_purged_orphan_families).
create table if not exists public.purged_orphan_families (
  family_id uuid primary key,
  clan_id   uuid not null,
  snapshot  jsonb not null,
  purged_at timestamptz not null default now()
);
alter table public.purged_orphan_families enable row level security;
revoke all on public.purged_orphan_families from public, anon, authenticated;

create or replace function public.purge_orphan_families(
  p_min_age interval default interval '30 days',
  p_dry_run boolean default false
)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  n integer;
begin
  -- Gọi từ cron (không có người dùng) hoặc quản trị nền tảng.
  if auth.uid() is not null and not coalesce(public.is_platform_admin(), false) then
    raise exception 'only platform admin may call' using errcode = '42501';
  end if;

  drop table if exists _orphan_families;
  create temp table _orphan_families on commit drop as
  select f.id, f.clan_id, to_jsonb(f) as snapshot
    from public.families f
   where f.deleted_at is null
     and not exists (
       select 1 from public.persons p
        where p.id in (f.husband_id, f.wife_id) and p.deleted_at is null)
     and not exists (
       select 1 from public.persons c
        where (c.birth_family_id = f.id or c.adoptive_family_id = f.id) and c.deleted_at is null)
     and not exists (
       select 1 from public.persons p
        where p.id in (f.husband_id, f.wife_id) and p.deleted_at > now() - p_min_age);

  select count(*) into n from _orphan_families;
  if p_dry_run or n = 0 then
    return n;
  end if;

  insert into public.purged_orphan_families (family_id, clan_id, snapshot)
  select id, clan_id, snapshot from _orphan_families
  on conflict (family_id) do update set snapshot = excluded.snapshot, purged_at = now();

  -- Các gia đình này không còn ai sống nên không đổi cây (trigger tính lại đời chỉ chạy khi đổi husband_id / wife_id). Cờ app.skip_audit
  -- để nhật ký không ngập hàng nghìn dòng "xoá gia đình" (đã có ảnh chụp ở purged_orphan_families).
  perform set_config('app.skip_audit', 'on', true);
  update public.families f set deleted_at = now() from _orphan_families o where o.id = f.id;
  perform set_config('app.skip_audit', 'off', true);
  return n;
end;
$$;

-- Khôi phục các gia đình đã dọn (của một dòng họ, hoặc tất cả khi p_clan null), vd. khi lỡ dọn nhầm. Nếu bản ghi gia đình đã bị xoá hẳn
-- thì dựng lại từ ảnh chụp.
create or replace function public.restore_purged_orphan_families(p_clan uuid default null)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  n integer;
begin
  if auth.uid() is not null and not coalesce(public.is_platform_admin(), false) then
    raise exception 'only platform admin may call' using errcode = '42501';
  end if;
  perform set_config('app.skip_audit', 'on', true);
  update public.families f set deleted_at = null
    from public.purged_orphan_families p
   where p.family_id = f.id and (p_clan is null or p.clan_id = p_clan);
  get diagnostics n = row_count;
  insert into public.families
  select (jsonb_populate_record(null::public.families, p.snapshot)).*
    from public.purged_orphan_families p
   where (p_clan is null or p.clan_id = p_clan)
     and not exists (select 1 from public.families f where f.id = p.family_id);
  delete from public.purged_orphan_families p where p_clan is null or p.clan_id = p_clan;
  perform set_config('app.skip_audit', 'off', true);
  return n;
end;
$$;

-- Trigger nhật ký: bỏ qua khi có cờ app.skip_audit = 'on' (chỉ đặt bên trong hàm dọn / khôi phục ở trên). Phần còn lại giữ nguyên.
create or replace function public.write_audit_log()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
  declare
    e_type text;
    is_soft_delete boolean := false;
    v_clan uuid := case TG_OP when 'DELETE' then OLD.clan_id else NEW.clan_id end;
  begin
    if current_setting('app.skip_audit', true) = 'on' then
      return case TG_OP when 'DELETE' then OLD else NEW end;
    end if;

    -- Script (service_role) nhập dòng họ lịch sử: không ghi log.
    if coalesce(nullif(current_setting('request.jwt.claims', true), '')::json ->> 'role', '') = 'service_role'
       and exists (select 1 from public.clans where id = v_clan and kind = 'historical')
    then
      return case TG_OP when 'DELETE' then OLD else NEW end;
    end if;

    e_type := case TG_TABLE_NAME
      when 'persons'  then 'person'
      when 'families' then 'family'
      when 'branches' then 'branch'
    end;

    if TG_OP = 'INSERT' then
      insert into public.audit_log(clan_id, entity_type, entity_id, action, before, after, changed_by)
      values (NEW.clan_id, e_type, NEW.id, 'insert', null, to_jsonb(NEW), auth.uid());
      return NEW;

    elsif TG_OP = 'UPDATE' then
      is_soft_delete :=
        OLD.deleted_at is null and NEW.deleted_at is not null;

      if is_soft_delete then
        insert into public.audit_log(clan_id, entity_type, entity_id, action, before, after, changed_by)
        values (OLD.clan_id, e_type, OLD.id, 'delete', to_jsonb(OLD), null, auth.uid());
      else
        -- Bỏ qua nếu chỉ các cột phái sinh đổi (generation tính lại,
        -- unaccent/search tự cập nhật) — không phải sửa nội dung thật.
        if (to_jsonb(OLD) - 'generation' - 'full_name_unaccent' - 'search_text')
           = (to_jsonb(NEW) - 'generation' - 'full_name_unaccent' - 'search_text')
        then
          return NEW;
        end if;
        insert into public.audit_log(clan_id, entity_type, entity_id, action, before, after, changed_by)
        values (NEW.clan_id, e_type, NEW.id, 'update', to_jsonb(OLD), to_jsonb(NEW), auth.uid());
      end if;
      return NEW;

    elsif TG_OP = 'DELETE' then
      insert into public.audit_log(clan_id, entity_type, entity_id, action, before, after, changed_by)
      values (OLD.clan_id, e_type, OLD.id, 'delete', to_jsonb(OLD), null, auth.uid());
      return OLD;
    end if;
    return null;
  end;
$$;

revoke all on function public.purge_orphan_families(interval, boolean) from public, anon;
revoke all on function public.restore_purged_orphan_families(uuid) from public, anon;
grant execute on function public.purge_orphan_families(interval, boolean) to authenticated;
grant execute on function public.restore_purged_orphan_families(uuid) to authenticated;

do $$
begin
  -- pg_cron không có ở môi trường local/CI → chỉ đụng tới cron.* khi extension tồn tại.
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    if not exists (select 1 from cron.job where jobname = 'purge-orphan-families') then
      perform cron.schedule('purge-orphan-families', '45 3 * * *', 'select public.purge_orphan_families()');
    end if;
  end if;
end
$$;
