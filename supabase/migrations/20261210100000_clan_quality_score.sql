-- Điểm chất lượng hồ sơ dòng họ (0–100): dùng để xếp danh sách dòng họ mặc định, đẩy các dòng họ
-- thử nghiệm / bỏ trống (test, abc, 0–3 người, thiếu dữ liệu) xuống dưới. Chạy định kỳ bằng pg_cron.
--   quy mô (30): ln(1 + số người) / ln(61), đủ điểm ở ~60 người
--   đầy đủ (30): % người có năm sinh (15) + tiểu sử ≥ 40 ký tự (10) + ảnh (5)
--   cấu trúc (20): % người có nối quan hệ (10) + số đời / 6 (10)
--   phong phú (10): 2 điểm mỗi di sản / mộ phần / sự kiện (tối đa 10)
--   sinh hoạt (10): ≥ 2 thành viên (5) + cập nhật trong 180 ngày (5)
--   trừ 20 nếu tên giống dòng họ thử (test, demo, abc, …) hoặc không có nguyên âm.
alter table public.clans
  add column if not exists quality_score numeric(5,2) not null default 0,
  add column if not exists quality_scored_at timestamptz,
  add column if not exists quality_detail jsonb;

create index if not exists clans_quality_score_idx
  on public.clans (quality_score desc, person_count desc);

create or replace function public.refresh_clan_quality()
returns integer
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  n_updated integer;
begin
  with scored as (
with fam as (
  select husband_id as id from public.families where deleted_at is null and husband_id is not null
  union
  select wife_id from public.families where deleted_at is null and wife_id is not null
),
pp as (
  select p.clan_id,
         count(*)::numeric as n,
         count(*) filter (where p.birth_date is not null or p.birth_lunar_year is not null)::numeric as n_birth,
         count(*) filter (where length(coalesce(p.bio, '')) >= 40)::numeric as n_bio,
         count(*) filter (where p.photo_path is not null)::numeric as n_photo,
         count(*) filter (where p.birth_family_id is not null or f.id is not null)::numeric as n_linked,
         count(distinct p.generation)::numeric as gens
    from public.persons p
    left join fam f on f.id = p.id
   where p.deleted_at is null
   group by p.clan_id
),
her as (select clan_id, count(*)::numeric c from public.heritage_items where status = 'active' group by clan_id),
rest as (select clan_id, count(*)::numeric c from public.resting_places group by clan_id),
ev as (select clan_id, count(*)::numeric c from public.events group by clan_id),
mem as (select clan_id, count(*)::numeric c from public.clan_members group by clan_id),
calc as (
  select c.id as clan_id,
         coalesce(pp.n, 0) as n,
         least(30, 30 * ln(1 + coalesce(pp.n, 0)) / ln(61)) as s_size,
         case when coalesce(pp.n, 0) = 0 then 0
              else 15 * pp.n_birth / pp.n + 10 * pp.n_bio / pp.n + 5 * pp.n_photo / pp.n end as s_complete,
         case when coalesce(pp.n, 0) = 0 then 0
              else 10 * pp.n_linked / pp.n + 10 * least(1, pp.gens / 6.0) end as s_struct,
         least(10, 2 * (coalesce(her.c, 0) + coalesce(rest.c, 0) + coalesce(ev.c, 0))) as s_rich,
         (case when coalesce(mem.c, 0) >= 2 then 5 else 0 end)
           + (case when c.updated_at > now() - interval '180 days' then 5 else 0 end) as s_life,
         case when c.name_unaccent ~* '(^|[^a-z])(test|demo|abc|asd|asdf|sdasd|sdv|xxx|zzz|temp)([^a-z]|$)'
                or c.name_unaccent !~* '[aeiouy]'
              then 20 else 0 end as penalty
    from public.clans c
    left join pp on pp.clan_id = c.id
    left join her on her.clan_id = c.id
    left join rest on rest.clan_id = c.id
    left join ev on ev.clan_id = c.id
    left join mem on mem.clan_id = c.id
)
select clan_id,
       round(greatest(0, least(100, s_size + s_complete + s_struct + s_rich + s_life - penalty))::numeric, 2) as score,
       jsonb_build_object('people', n, 'size', round(s_size::numeric, 1), 'complete', round(s_complete::numeric, 1),
         'structure', round(s_struct::numeric, 1), 'richness', round(s_rich::numeric, 1),
         'life', s_life, 'penalty', penalty) as detail
  from calc

  )
  update public.clans c
     set quality_score = s.score,
         quality_detail = s.detail,
         quality_scored_at = now()
    from scored s
   where s.clan_id = c.id
     and (c.quality_score is distinct from s.score or c.quality_detail is distinct from s.detail);
  get diagnostics n_updated = row_count;
  return n_updated;
end;
$$;

revoke all on function public.refresh_clan_quality() from public, anon, authenticated;

select public.refresh_clan_quality();

do $$
begin
  -- pg_cron không có ở môi trường local/CI → chỉ đụng tới cron.* khi extension tồn tại.
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    if not exists (select 1 from cron.job where jobname = 'clan-quality-refresh') then
      perform cron.schedule('clan-quality-refresh', '17 */3 * * *', 'select public.refresh_clan_quality()');
    end if;
  end if;
end
$$;
