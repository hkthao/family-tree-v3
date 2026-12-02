-- Lịch dịp lễ (docs/plan-tet-2027.md › P1-C): một bộ máy dùng chung cho Tết, giỗ, Thanh minh, Vu Lan, Trung thu, Noel…
-- Admin/editor chọn dịp + miền + ngày chính → app sinh danh sách việc từ mẫu trong mã → sửa / giao việc → bật chia sẻ công khai.
-- Phân quyền: thành viên XEM; admin/editor thêm / sửa / xoá; người được giao (qua clan_members.self_person_id) chỉ đánh dấu xong
-- việc của mình (trigger chặn đổi cột khác). Trang chia sẻ công khai chỉ ĐỌC, qua edge function share-view (service role),
-- khi lịch `public` và dòng họ bật khoá share_sections 'occasions'.

create table if not exists public.occasion_plans (
  id          uuid primary key default gen_random_uuid(),
  clan_id     uuid not null references public.clans(id) on delete cascade,
  -- tet | gio | thanh_minh | vu_lan | trung_thu | noel | tuy_chinh
  kind        text not null check (kind in ('tet', 'gio', 'thanh_minh', 'vu_lan', 'trung_thu', 'noel', 'tuy_chinh')),
  year        integer not null,
  region      text check (region in ('bac', 'trung', 'nam')),
  anchor_date date not null,                       -- ngày chính (dương lịch), mọi việc tính lệch so với ngày này
  title       text not null check (length(title) between 1 and 120),
  public      boolean not null default false,
  created_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists occasion_plans_clan_idx on public.occasion_plans (clan_id, anchor_date desc);

create table if not exists public.occasion_items (
  id                 uuid primary key default gen_random_uuid(),
  plan_id            uuid not null references public.occasion_plans(id) on delete cascade,
  clan_id            uuid not null references public.clans(id) on delete cascade,   -- sao từ plan, để RLS không phải join
  offset_days        integer not null check (offset_days between -120 and 120),     -- âm = trước ngày chính
  time_of_day        text check (time_of_day is null or time_of_day ~ '^[0-2][0-9]:[0-5][0-9]$'),
  category           text not null default 'khac' check (category in ('cung', 'nau', 'mua', 'don_dep', 'tham', 'kieng', 'khac')),
  title              text not null check (length(title) between 1 and 200),
  note               text check (note is null or length(note) <= 1000),
  whole_clan         boolean not null default false,
  assignee_person_id uuid references public.persons(id) on delete set null,
  done               boolean not null default false,
  done_at            timestamptz,
  sort               integer not null default 0,
  created_at         timestamptz not null default now()
);
create index if not exists occasion_items_plan_idx on public.occasion_items (plan_id, offset_days, sort);
create index if not exists occasion_items_assignee_idx on public.occasion_items (assignee_person_id) where assignee_person_id is not null;

alter table public.occasion_plans enable row level security;
alter table public.occasion_items enable row level security;

create policy occasion_plans_member_read on public.occasion_plans for select to authenticated
  using (public.is_clan_member(clan_id));
create policy occasion_plans_editor_insert on public.occasion_plans for insert to authenticated
  with check (public.can_edit_clan(clan_id) and created_by = (select auth.uid()));
create policy occasion_plans_editor_update on public.occasion_plans for update to authenticated
  using (public.can_edit_clan(clan_id)) with check (public.can_edit_clan(clan_id));
create policy occasion_plans_editor_delete on public.occasion_plans for delete to authenticated
  using (public.can_edit_clan(clan_id));

create policy occasion_items_member_read on public.occasion_items for select to authenticated
  using (public.is_clan_member(clan_id));
create policy occasion_items_editor_insert on public.occasion_items for insert to authenticated
  with check (public.can_edit_clan(clan_id));
create policy occasion_items_editor_delete on public.occasion_items for delete to authenticated
  using (public.can_edit_clan(clan_id));
-- Sửa: admin/editor sửa tự do; người được giao (hồ sơ gắn với tài khoản của mình) chỉ chạm tới việc của mình (trigger dưới chặn cột khác).
create policy occasion_items_update on public.occasion_items for update to authenticated
  using (
    public.can_edit_clan(clan_id)
    or exists (
      select 1 from public.clan_members m
      where m.clan_id = occasion_items.clan_id
        and m.user_id = (select auth.uid())
        and m.self_person_id is not null
        and m.self_person_id = occasion_items.assignee_person_id
    )
  )
  with check (
    public.can_edit_clan(clan_id)
    or exists (
      select 1 from public.clan_members m
      where m.clan_id = occasion_items.clan_id
        and m.user_id = (select auth.uid())
        and m.self_person_id is not null
        and m.self_person_id = occasion_items.assignee_person_id
    )
  );

create or replace function public.occasion_items_guard()
  returns trigger
  language plpgsql
  security invoker
  set search_path = public, pg_temp
as $$
begin
  -- clan_id luôn theo plan (không cho lệch, kể cả admin).
  if tg_op = 'INSERT' then
    select clan_id into new.clan_id from public.occasion_plans where id = new.plan_id;
    if new.clan_id is null then raise exception 'plan not found'; end if;
    return new;
  end if;
  if new.plan_id is distinct from old.plan_id or new.clan_id is distinct from old.clan_id then
    raise exception 'cannot move item between plans';
  end if;
  -- Người không phải admin/editor chỉ được đổi done / done_at.
  if not public.can_edit_clan(old.clan_id) then
    if (new.offset_days, new.time_of_day, new.category, new.title, new.note, new.whole_clan, new.assignee_person_id, new.sort)
       is distinct from
       (old.offset_days, old.time_of_day, old.category, old.title, old.note, old.whole_clan, old.assignee_person_id, old.sort) then
      raise exception 'only done can be changed by the assignee';
    end if;
  end if;
  if new.done and not old.done then new.done_at := now(); end if;
  if not new.done then new.done_at := null; end if;
  return new;
end;
$$;
drop trigger if exists occasion_items_guard_ins on public.occasion_items;
drop trigger if exists occasion_items_guard_upd on public.occasion_items;
create trigger occasion_items_guard_ins before insert on public.occasion_items for each row execute function public.occasion_items_guard();
create trigger occasion_items_guard_upd before update on public.occasion_items for each row execute function public.occasion_items_guard();

create or replace function public.occasion_plans_touch() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end; $$;
drop trigger if exists occasion_plans_touch on public.occasion_plans;
create trigger occasion_plans_touch before update on public.occasion_plans for each row execute function public.occasion_plans_touch();

-- Khoá chia sẻ mới cho trang công khai.
alter table public.clans drop constraint if exists clans_share_sections_check;
alter table public.clans add constraint clans_share_sections_check
  check (share_sections <@ array['info', 'board', 'map', 'heritage', 'graves', 'honor', 'mosaic', 'events', 'profiles', 'occasions']::text[]);

notify pgrst, 'reload schema';
