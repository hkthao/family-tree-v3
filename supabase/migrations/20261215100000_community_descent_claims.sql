-- Lời tự khai của dòng họ. Không ghi cạnh cha–con và không thay định nghĩa community_eras.
-- Rollback (xoá cả dữ liệu lời khai): gỡ các RPC theo chữ ký ở cuối file, rồi drop table public.community_descent_claims.

create table if not exists public.community_descent_claims (
  clan_id uuid primary key references public.clans(id) on delete cascade,
  ancestor_id uuid not null references public.community_persons(id) on delete cascade,
  gap integer check (gap between 1 and 999),
  evidence text not null check (char_length(btrim(evidence)) between 1 and 500),
  claimed_by uuid references auth.users(id) on delete set null
);

alter table public.community_descent_claims enable row level security;
revoke all on public.community_descent_claims from public, anon, authenticated;

-- Dùng chung tiêu chí cho tìm, khai và đọc. Tổ thuộc dòng họ lịch sử phải xem được
-- cả với khách, kể cả khi người gọi hiện là điều hành viên hoặc người tạo hồ sơ.
create or replace function public.community_descent_eligible(p public.community_persons)
returns boolean language sql stable
set search_path = public, pg_temp
as $$
  select p.deleted_at is null and p.hidden_at is null
     and public.community_mask_of(p) is null
     and public.community_visible(p, null, false)
     and exists (select 1 from public.clans c where c.id = p.origin_clan_id and c.kind = 'historical');
$$;

create or replace function public.community_descent_claims_list()
returns jsonb language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  perform public.community_assert_viewer(3);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'clan_id', c.id, 'clan_name', c.name, 'ancestor_id', p.id,
      'ancestor_name', p.full_name, 'ancestor_clan_id', p.origin_clan_id,
      'ancestor_clan_name', h.name, 'ancestor_clan_category', h.historical_category,
      'ancestor_birth_year', p.birth_year, 'gap', d.gap, 'evidence', d.evidence
    ) order by c.name, c.id)
      from public.community_descent_claims d
      join public.community_persons p on p.id = d.ancestor_id
      join public.clans c on c.id = d.clan_id
      join public.clans h on h.id = p.origin_clan_id
     where c.kind = 'family' and c.visibility = 'public' and c.public_show_tree
       and public.community_descent_eligible(p)
  ), '[]'::jsonb);
end;
$$;

create or replace function public.community_descent_ancestors(p_query text)
returns jsonb language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_query text := left(btrim(coalesce(p_query, '')), 120);
begin
  perform public.community_assert_viewer(2);
  if char_length(v_query) < 2 then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(to_jsonb(m) order by m.full_name, m.id) from (
      select p.id, p.full_name, p.birth_year, c.name as clan_name
        from public.community_persons p
        join public.clans c on c.id = p.origin_clan_id
       where strpos(public.community_norm(p.full_name), public.community_norm(v_query)) > 0
         and public.community_descent_eligible(p)
       order by p.full_name, p.id limit 20
    ) m
  ), '[]'::jsonb);
end;
$$;

create or replace function public.community_descent_clans()
returns jsonb language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then raise exception 'community_login_required' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) order by c.name, c.id)
      from public.clans c
     where c.kind = 'family' and c.visibility = 'public' and c.public_show_tree
       and (c.owner_id = auth.uid() or public.is_platform_admin())
  ), '[]'::jsonb);
end;
$$;

-- Khoá bản ghi dòng họ để tuần tự hoá khai/gỡ và kiểm đúng chủ hiện tại.
create or replace function public.community_descent_claim_access(p_clan uuid)
returns public.clans language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  c public.clans;
begin
  select * into c from public.clans where id = p_clan for no key update;
  if not found then raise exception 'community_clan_missing' using errcode = '22023'; end if;
  if auth.uid() is null or (c.owner_id is distinct from auth.uid() and not public.is_platform_admin()) then
    raise exception 'community_clan_owner_only' using errcode = '42501';
  end if;
  return c;
end;
$$;

-- Cho chủ họ biết còn lời khai để gỡ kể cả khi vị tổ hoặc dòng họ đã bị ẩn.
create or replace function public.community_descent_claim_exists(p_clan uuid)
returns boolean language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  perform public.community_descent_claim_access(p_clan);
  return exists (select 1 from public.community_descent_claims where clan_id = p_clan);
end;
$$;

create or replace function public.community_descent_claim_set(
  p_clan uuid, p_ancestor uuid, p_gap integer, p_evidence text
)
returns void language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  c public.clans := public.community_descent_claim_access(p_clan);
begin
  if c.kind is distinct from 'family' then
    raise exception 'community_clan_missing' using errcode = '22023';
  end if;
  if c.visibility is distinct from 'public' or c.public_show_tree is distinct from true then
    raise exception 'community_clan_not_public' using errcode = '22023';
  end if;
  if not exists (select 1 from public.community_persons p where p.id = p_ancestor and public.community_descent_eligible(p)) then
    raise exception 'community_descent_ancestor_unavailable' using errcode = '22023';
  end if;
  if (p_gap is not null and p_gap not between 1 and 999)
    or char_length(btrim(coalesce(p_evidence, ''))) not between 1 and 500 then
    raise exception 'community_descent_bad_details' using errcode = '22023';
  end if;
  insert into public.community_descent_claims (clan_id, ancestor_id, gap, evidence, claimed_by)
  values (p_clan, p_ancestor, p_gap, btrim(p_evidence), auth.uid())
  on conflict (clan_id) do update set ancestor_id = excluded.ancestor_id, gap = excluded.gap,
    evidence = excluded.evidence, claimed_by = excluded.claimed_by;
end;
$$;

create or replace function public.community_descent_claim_remove(p_clan uuid)
returns void language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  perform public.community_descent_claim_access(p_clan);
  delete from public.community_descent_claims where clan_id = p_clan;
end;
$$;

-- Hai thao tác commit cùng nhau, tránh nhập trùng khi người dùng thử lại sau lỗi lưu lời khai.
create or replace function public.community_descent_import_clan(
  p_clan uuid, p_ancestor uuid, p_gap integer, p_evidence text
)
returns jsonb language plpgsql security definer
set search_path = public, pg_temp
set statement_timeout = '60s'
as $$
begin
  perform public.community_descent_claim_set(p_clan, p_ancestor, p_gap, p_evidence);
  return public.community_import_clan(p_clan);
end;
$$;

create or replace function public.community_descent_import_file(
  p_clan uuid, p_ancestor uuid, p_gap integer, p_evidence text,
  p_persons jsonb, p_parents jsonb, p_spouses jsonb, p_source text
)
returns jsonb language plpgsql security definer
set search_path = public, pg_temp
set statement_timeout = '60s'
as $$
begin
  perform public.community_descent_claim_set(p_clan, p_ancestor, p_gap, p_evidence);
  return public.community_import_file(p_persons, p_parents, p_spouses, p_source);
end;
$$;

revoke all on function public.community_descent_clans() from public, anon, authenticated;
revoke all on function public.community_descent_eligible(public.community_persons) from public, anon, authenticated;
revoke all on function public.community_descent_claim_access(uuid) from public, anon, authenticated;
revoke all on function public.community_descent_claims_list() from public, anon, authenticated;
revoke all on function public.community_descent_ancestors(text) from public, anon, authenticated;
revoke all on function public.community_descent_claim_exists(uuid) from public, anon, authenticated;
revoke all on function public.community_descent_claim_set(uuid, uuid, integer, text) from public, anon, authenticated;
revoke all on function public.community_descent_claim_remove(uuid) from public, anon, authenticated;
revoke all on function public.community_descent_import_clan(uuid, uuid, integer, text) from public, anon, authenticated;
revoke all on function public.community_descent_import_file(uuid, uuid, integer, text, jsonb, jsonb, jsonb, text) from public, anon, authenticated;

grant execute on function public.community_descent_clans() to authenticated;
grant execute on function public.community_descent_claims_list() to anon, authenticated;
grant execute on function public.community_descent_ancestors(text) to authenticated;
grant execute on function public.community_descent_claim_exists(uuid) to authenticated;
grant execute on function public.community_descent_claim_set(uuid, uuid, integer, text) to authenticated;
grant execute on function public.community_descent_claim_remove(uuid) to authenticated;
grant execute on function public.community_descent_import_clan(uuid, uuid, integer, text) to authenticated;
grant execute on function public.community_descent_import_file(uuid, uuid, integer, text, jsonb, jsonb, jsonb, text) to authenticated;

-- Rollback:
-- drop function if exists public.community_descent_import_file(uuid, uuid, integer, text, jsonb, jsonb, jsonb, text);
-- drop function if exists public.community_descent_import_clan(uuid, uuid, integer, text);
-- drop function if exists public.community_descent_claim_remove(uuid);
-- drop function if exists public.community_descent_claim_set(uuid, uuid, integer, text);
-- drop function if exists public.community_descent_claim_exists(uuid);
-- drop function if exists public.community_descent_claim_access(uuid);
-- drop function if exists public.community_descent_ancestors(text);
-- drop function if exists public.community_descent_claims_list();
-- drop function if exists public.community_descent_clans();
-- drop function if exists public.community_descent_eligible(public.community_persons);
-- drop table if exists public.community_descent_claims;
