create table if not exists public.ladder_backgrounds (
  id text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and id <> 'mac-dinh'),
  name_vi text not null check (btrim(name_vi) <> ''),
  name_en text,
  image_doc text,
  image_ngang text,
  points_doc jsonb,
  points_ngang jsonb,
  sort integer not null default 0,
  visible boolean not null default false,
  builtin boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid() references public.profiles(id) on delete set null,
  constraint ladder_backgrounds_visible_images check (
    not visible or (
      coalesce(image_doc ~ '[^[:space:]]', false) and
      coalesce(image_ngang ~ '[^[:space:]]', false)
    )
  )
);

alter table public.ladder_backgrounds enable row level security;
revoke truncate on public.ladder_backgrounds from public, anon, authenticated;
grant select on public.ladder_backgrounds to anon, authenticated;
grant insert, update, delete on public.ladder_backgrounds to authenticated;

drop policy if exists ladder_backgrounds_public_read on public.ladder_backgrounds;
create policy ladder_backgrounds_public_read on public.ladder_backgrounds
  for select to anon, authenticated using (visible);
drop policy if exists ladder_backgrounds_admin on public.ladder_backgrounds;
create policy ladder_backgrounds_admin on public.ladder_backgrounds
  for all to authenticated using ((select public.is_platform_admin()))
  with check ((select public.is_platform_admin()));

create or replace function public.guard_ladder_background()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if old.builtin then
      raise check_violation using message = 'Cannot delete a built-in ladder background';
    end if;
    return old;
  end if;
  if new.id is distinct from old.id or new.builtin is distinct from old.builtin then
    raise check_violation using message = 'Ladder background identity is immutable';
  end if;
  new.updated_at := clock_timestamp();
  -- Khi khoá ngoại dọn id hồ sơ đã xoá, giữ giá trị NULL do nó đặt.
  if pg_trigger_depth() = 1 then
    new.updated_by := auth.uid();
  end if;
  return new;
end;
$$;

drop trigger if exists guard_ladder_background on public.ladder_backgrounds;
create trigger guard_ladder_background before update or delete on public.ladder_backgrounds
  for each row execute function public.guard_ladder_background();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ladder-backgrounds', 'ladder-backgrounds', true, 2097152, array['image/webp'])
on conflict (id) do nothing;

drop policy if exists ladder_backgrounds_storage_read on storage.objects;
create policy ladder_backgrounds_storage_read on storage.objects
  for select to anon, authenticated using (bucket_id = 'ladder-backgrounds');
drop policy if exists ladder_backgrounds_storage_admin on storage.objects;
create policy ladder_backgrounds_storage_admin on storage.objects
  for all to authenticated
  using (bucket_id = 'ladder-backgrounds' and (select public.is_platform_admin()))
  with check (bucket_id = 'ladder-backgrounds' and (select public.is_platform_admin()));

-- Bỏ qua JSON hỏng để một giá trị cũ không làm hỏng cả migration.
create or replace function pg_temp.ladder_legacy_points(raw text)
returns jsonb language plpgsql as $$
declare
  parsed jsonb;
  point jsonb;
  width numeric;
  height numeric;
begin
  parsed := raw::jsonb;
  if jsonb_typeof(parsed->'size') is distinct from 'array'
     or jsonb_typeof(parsed->'points') is distinct from 'array' then
    return null;
  end if;
  if jsonb_array_length(parsed->'size') <> 2
     or jsonb_array_length(parsed->'points') not between 2 and 18
     or jsonb_typeof(parsed->'size'->0) is distinct from 'number'
     or jsonb_typeof(parsed->'size'->1) is distinct from 'number' then
    return null;
  end if;
  width := (parsed->'size'->>0)::numeric;
  height := (parsed->'size'->>1)::numeric;
  if width <= 0 or height <= 0 then
    return null;
  end if;
  for point in select value from jsonb_array_elements(parsed->'points') loop
    if jsonb_typeof(point) <> 'array' then
      return null;
    end if;
    if jsonb_array_length(point) <> 2
       or jsonb_typeof(point->0) is distinct from 'number'
       or jsonb_typeof(point->1) is distinct from 'number' then
      return null;
    end if;
    if (point->>0)::numeric not between 0 and width
       or (point->>1)::numeric not between 0 and height then
      return null;
    end if;
  end loop;
  return parsed;
exception when invalid_text_representation then
  return null;
end;
$$;

with seed(id, name_vi, sort, points_doc, points_ngang) as (
  values
  ('muagat', 'Đồng quê mùa gặt', 1,
    '{"size":[1500,2000],"adultH":0.13,"points":[[81,565],[133,620],[192,674],[251,733],[310,789],[372,844],[439,903],[504,964],[566,1022],[630,1078],[697,1135],[757,1192],[821,1254],[885,1315],[950,1378],[1017,1441],[1083,1508],[1146,1574]]}'::jsonb,
    '{"size":[2000,1125],"adultH":0.2,"points":[[114,311],[202,341],[282,385],[363,415],[450,450],[528,487],[611,526],[685,557],[772,594],[857,631],[942,668],[1027,705],[1119,740],[1204,770],[1289,807],[1376,836],[1463,875],[1552,910]]}'::jsonb),
  ('mientay', 'Miền Tây sông nước', 2, null::jsonb, null::jsonb),
  ('tayboc', 'Tây Bắc ruộng bậc thang', 3, null::jsonb, null::jsonb),
  ('tayguyen', 'Tây Nguyên', 4, null::jsonb, null::jsonb),
  ('bien', 'Làng chài miền Trung', 5, null::jsonb, null::jsonb),
  ('hue', 'Cố đô Huế', 6,
    '{"size":[1500,2000],"adultH":0.1,"points":[[73,619],[134,670],[193,725],[245,775],[304,819],[366,870],[425,926],[491,982],[555,1035],[617,1093],[683,1151],[748,1204],[812,1266],[867,1323],[929,1373],[987,1432],[1046,1495],[1107,1559]]}'::jsonb,
    '{"size":[2000,1125],"adultH":0.15,"points":[[53,299],[163,343],[273,390],[384,437],[494,481],[604,527],[714,571],[825,618],[935,664],[1045,709],[1156,755],[1266,799],[1376,846],[1487,892],[1597,937],[1707,983],[1817,1027],[1928,1074]]}'::jsonb),
  ('tet', 'Làng quê ngày Tết', 7, null::jsonb, null::jsonb),
  ('noel', 'Noel', 8, null::jsonb, null::jsonb),
  ('ongtao', 'Ông Công Ông Táo', 9, null::jsonb, null::jsonb),
  ('vulan', 'Vu Lan báo hiếu', 10, null::jsonb, null::jsonb)
)
insert into public.ladder_backgrounds (
  id, name_vi, image_doc, image_ngang, points_doc, points_ngang, sort, visible, builtin
)
select seed.id, seed.name_vi,
  '/bac-thang/nen/' || seed.id || '-doc.webp',
  '/bac-thang/nen/' || seed.id || '-ngang.webp',
  coalesce(pg_temp.ladder_legacy_points(doc.value), seed.points_doc),
  coalesce(pg_temp.ladder_legacy_points(ngang.value), seed.points_ngang),
  seed.sort, true, true
from seed
left join public.platform_settings doc on doc.key = 'bac_thang.diem.' || seed.id || '-doc'
left join public.platform_settings ngang on ngang.key = 'bac_thang.diem.' || seed.id || '-ngang'
on conflict (id) do nothing;
