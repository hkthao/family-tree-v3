-- Chủ đề giao diện do admin hệ thống quản lý (docs/plan-chu-de-giao-dien.md, giai đoạn 1).
-- Chủ đề = bảng màu + hình + lịch bật, lưu trong DB thay vì hard-code. Dòng họ chọn chế độ (auto/fixed/off) trong clans.theme_*.
-- Giữ clans.season_theme một bản phát hành: trigger bên dưới đồng bộ season_theme → theme_* để chưa phải đổi giao diện hiện tại.

-- ─── Kiểm định token màu: chỉ nhận tên token cho phép + giá trị HSL "H S% L%" (không nhận CSS tuỳ ý) ───
create or replace function public.theme_tokens_valid(p jsonb)
  returns boolean
  language plpgsql
  immutable
  as $$
  declare
    mode text;
    k text;
    v jsonb;
    allowed text[] := array[
      'background','foreground','card','card-foreground','popover','popover-foreground',
      'primary','primary-foreground','secondary','secondary-foreground','muted','muted-foreground',
      'accent','accent-foreground','destructive','destructive-foreground','border','input','ring','gold'
    ];
  begin
    if p is null or jsonb_typeof(p) <> 'object' then return false; end if;
    for mode in select jsonb_object_keys(p) loop
      if mode not in ('light', 'dark') then return false; end if;
      if jsonb_typeof(p -> mode) <> 'object' then return false; end if;
      for k, v in select * from jsonb_each(p -> mode) loop
        if not (k = any (allowed)) then return false; end if;
        if jsonb_typeof(v) <> 'string' then return false; end if;
        if (v #>> '{}') !~ '^[0-9]{1,3}(\.[0-9]+)? [0-9]{1,3}(\.[0-9]+)?% [0-9]{1,3}(\.[0-9]+)?%$' then return false; end if;
      end loop;
    end loop;
    return true;
  end;
  $$;

-- ─── themes ───
create table public.themes (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,40}$'),
  name         text not null check (char_length(name) between 1 and 80),
  name_en      text check (name_en is null or char_length(name_en) <= 80),
  description  text check (description is null or char_length(description) <= 300),
  status       text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  priority     integer not null default 0 check (priority between 0 and 100),
  -- [{calendar:'solar'|'lunar', from:{y?,m,d}, to:{y?,m,d}, repeat:'once'|'yearly'}]
  schedule     jsonb not null default '[]'::jsonb check (jsonb_typeof(schedule) = 'array' and jsonb_array_length(schedule) <= 12),
  tokens       jsonb not null default '{"light":{},"dark":{}}'::jsonb check (public.theme_tokens_valid(tokens)),
  -- ô trang trí → {asset_id, opacity?}; chỉ khoá cố định, nội dung kiểm ở tầng ứng dụng
  slots        jsonb not null default '{}'::jsonb check (jsonb_typeof(slots) = 'object'),
  greeting     jsonb not null default '{}'::jsonb check (jsonb_typeof(greeting) = 'object'),
  countdown    jsonb not null default '{}'::jsonb check (jsonb_typeof(countdown) = 'object'),
  version      integer not null default 1,
  published_at timestamptz,
  created_by   uuid default auth.uid() references public.profiles(id),
  updated_by   uuid references public.profiles(id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create or replace function public.themes_before_write()
  returns trigger
  language plpgsql
  as $$
  begin
    new.updated_at := now();
    new.updated_by := auth.uid();
    if tg_op = 'UPDATE' then
      -- Mỗi lần nội dung đổi tăng version; đăng lần đầu ghi published_at.
      if (new.tokens, new.slots, new.schedule, new.greeting, new.countdown, new.priority)
         is distinct from (old.tokens, old.slots, old.schedule, old.greeting, old.countdown, old.priority) then
        new.version := old.version + 1;
      end if;
      if new.status = 'published' and old.status <> 'published' then
        new.published_at := now();
      end if;
    elsif new.status = 'published' then
      new.published_at := now();
    end if;
    return new;
  end; $$;

create trigger themes_before_write
  before insert or update on public.themes
  for each row execute function public.themes_before_write();

-- Chụp phiên bản để quay lại (ghi mỗi khi nội dung đổi hoặc đăng).
create table public.theme_versions (
  id         uuid primary key default gen_random_uuid(),
  theme_id   uuid not null references public.themes(id) on delete cascade,
  version    integer not null,
  snapshot   jsonb not null,
  created_by uuid default auth.uid() references public.profiles(id),
  created_at timestamptz not null default now()
);
create index theme_versions_theme_idx on public.theme_versions (theme_id, version desc);

create or replace function public.themes_snapshot()
  returns trigger
  language plpgsql
  security definer
  set search_path = public
  as $$
  begin
    insert into public.theme_versions (theme_id, version, snapshot)
    values (new.id, new.version, to_jsonb(new));
    return new;
  end; $$;

create trigger themes_snapshot
  after insert or update on public.themes
  for each row execute function public.themes_snapshot();

-- ─── theme_assets (hình trong kho theme-assets) ───
create table public.theme_assets (
  id        uuid primary key default gen_random_uuid(),
  theme_id  uuid not null references public.themes(id) on delete cascade,
  kind      text not null check (kind in ('background', 'hero', 'corner', 'footer', 'divider')),
  path      text not null check (char_length(path) <= 300 and path !~ '\.\.' and path !~ '^/'),
  width     integer check (width is null or width between 1 and 8000),
  height    integer check (height is null or height between 1 and 8000),
  bytes     integer check (bytes is null or bytes between 1 and 2000000),
  credit    text check (credit is null or char_length(credit) <= 300),
  license   text check (license is null or char_length(license) <= 200),
  alt       text check (alt is null or char_length(alt) <= 200),
  alt_en    text check (alt_en is null or char_length(alt_en) <= 200),
  sort      integer not null default 0,
  created_at timestamptz not null default now()
);
create index theme_assets_theme_idx on public.theme_assets (theme_id, kind, sort);

-- ─── RLS: đọc chủ đề đã đăng cho mọi người (kể cả khách xem trang chia sẻ); ghi chỉ admin hệ thống ───
alter table public.themes enable row level security;
alter table public.theme_assets enable row level security;
alter table public.theme_versions enable row level security;

-- Khách (anon) không được gọi is_platform_admin() nên tách chính sách theo vai trò.
create policy themes_select_published on public.themes
  for select to anon, authenticated
  using (status = 'published');
create policy themes_select_admin on public.themes
  for select to authenticated
  using ((select public.is_platform_admin()));
create policy themes_write on public.themes
  for all to authenticated
  using ((select public.is_platform_admin()))
  with check ((select public.is_platform_admin()));

create policy theme_assets_select_published on public.theme_assets
  for select to anon, authenticated
  using (exists (select 1 from public.themes t where t.id = theme_id and t.status = 'published'));
create policy theme_assets_select_admin on public.theme_assets
  for select to authenticated
  using ((select public.is_platform_admin()));
create policy theme_assets_write on public.theme_assets
  for all to authenticated
  using ((select public.is_platform_admin()))
  with check ((select public.is_platform_admin()));

create policy theme_versions_admin on public.theme_versions
  for all to authenticated
  using ((select public.is_platform_admin()))
  with check ((select public.is_platform_admin()));

-- ─── Storage: bucket công khai đọc, chỉ admin hệ thống ghi ───
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('theme-assets', 'theme-assets', true, 524288, array['image/webp', 'image/png', 'image/jpeg'])
on conflict (id) do nothing;

create policy "theme_assets_read" on storage.objects
  for select to anon, authenticated using (bucket_id = 'theme-assets');
create policy "theme_assets_admin_insert" on storage.objects
  for insert to authenticated with check (bucket_id = 'theme-assets' and (select public.is_platform_admin()));
create policy "theme_assets_admin_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'theme-assets' and (select public.is_platform_admin()))
  with check (bucket_id = 'theme-assets' and (select public.is_platform_admin()));
create policy "theme_assets_admin_delete" on storage.objects
  for delete to authenticated using (bucket_id = 'theme-assets' and (select public.is_platform_admin()));

-- ─── Cột chủ đề của dòng họ ───
alter table public.clans
  add column if not exists theme_mode text not null default 'auto' check (theme_mode in ('auto', 'fixed', 'off')),
  add column if not exists theme_id uuid references public.themes(id) on delete set null,
  add column if not exists theme_background text check (theme_background is null or theme_background ~ '^[0-9a-z:-]{1,60}$');

-- ─── Chủ đề Tết (nhập từ khối html[data-season="tet"] trong index.css) ───
insert into public.themes (slug, name, name_en, description, status, priority, schedule, tokens, slots)
values (
  'tet', 'Tết Nguyên Đán', 'Lunar New Year',
  'Đỏ – vàng đón Tết; bật từ 20 tháng Chạp đến mùng 10 tháng Giêng. Mỗi năm admin sửa lại khoảng ngày.',
  'published', 0,
  '[{"calendar":"solar","from":{"y":2027,"m":1,"d":27},"to":{"y":2027,"m":2,"d":15},"repeat":"once"}]'::jsonb,
  '{
    "light": {"background":"38 28% 89%","primary":"0 68% 38%","ring":"0 68% 38%","accent":"40 82% 30%","gold":"43 78% 50%"},
    "dark":  {"background":"0 16% 8%","card":"0 12% 12%","primary":"2 72% 56%","ring":"2 72% 56%","accent":"44 85% 62%","gold":"44 85% 60%"}
  }'::jsonb,
  -- Hình nền Tết có sẵn trong bản build (public/backgrounds); chủ đề mới dùng hình tải lên theme-assets ({asset_id}).
  '{"backgrounds":[{"builtin":"tet-hoa-dao"},{"builtin":"tet-hoa-mai"},{"builtin":"tet-cau-doi"},{"builtin":"tet-mam-ngu-qua"},{"builtin":"tet-banh-chung"},{"builtin":"tet-sum-hop"}]}'::jsonb
)
on conflict (slug) do nothing;

-- Chuyển season_theme → theme_*: auto→auto, off→off, tet→fixed + chủ đề Tết.
update public.clans c set
  theme_mode = case c.season_theme when 'off' then 'off' when 'tet' then 'fixed' else 'auto' end,
  theme_id   = case c.season_theme when 'tet' then (select id from public.themes where slug = 'tet') else null end;

-- Đồng bộ tạm: giao diện hiện còn ghi season_theme; giữ theme_* khớp cho tới khi UI chuyển sang cột mới.
create or replace function public.clans_sync_theme_from_season()
  returns trigger
  language plpgsql
  as $$
  begin
    if tg_op = 'INSERT' or new.season_theme is distinct from old.season_theme then
      new.theme_mode := case new.season_theme when 'off' then 'off' when 'tet' then 'fixed' else 'auto' end;
      new.theme_id := case new.season_theme when 'tet' then (select id from public.themes where slug = 'tet') else null end;
    end if;
    return new;
  end; $$;

create trigger clans_sync_theme_from_season
  before insert or update of season_theme on public.clans
  for each row execute function public.clans_sync_theme_from_season();

notify pgrst, 'reload schema';
