-- Cây cộng đồng — P3: bình luận, bảng hoạt động, hồ sơ người đóng góp, "cảm ơn", thông báo trong app
-- (docs/plan-cay-cong-dong.md §8, §9). Cần P0 + P1 + P2 trước. Vẫn CHỈ đụng đối tượng `community_*`.
--
-- NGUYÊN TẮC: không Like / Follow / News Feed xếp theo độ hot. Tương tác có nghĩa: bình luận (có nguồn), "cảm ơn" một lần sửa / lần thêm.
-- DANH TÍNH: không dùng tên thật trong hồ sơ app. Mỗi người có TÊN HIỂN THỊ tự đặt (mặc định "Thành viên #ABCD") và một public_id
-- ngẫu nhiên chỉ dùng trong khối cộng đồng; user id thật không lộ ra client.
-- RIÊNG TƯ: bảng hoạt động / hồ sơ / bình luận chỉ nói tới người mà người xem được phép thấy (community_mask_of = null).

-- ------------------------------------------------------------------ cột / bảng

alter table public.community_members
  add column if not exists display_name text
    check (display_name is null or char_length(btrim(display_name)) between 2 and 40),
  add column if not exists public_id uuid not null default gen_random_uuid();
create unique index if not exists community_members_public_id_idx on public.community_members (public_id);

create table public.community_comments (
  id bigint generated always as identity primary key,
  person_id uuid not null references public.community_persons (id),
  author uuid not null references auth.users (id),
  parent_id bigint references public.community_comments (id),     -- chỉ một cấp trả lời
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now(),
  hidden_at timestamptz,
  hidden_reason text,                                             -- 'auto' | 'moderator'
  deleted_at timestamptz
);
create index community_comments_person_idx on public.community_comments (person_id, created_at);
create index community_comments_author_idx on public.community_comments (author);

create table public.community_comment_reports (
  id bigint generated always as identity primary key,
  comment_id bigint not null references public.community_comments (id),
  reporter uuid not null references auth.users (id),
  reason text not null check (reason in ('false_info', 'abuse', 'spam')),
  note text check (note is null or char_length(note) <= 500),
  weight integer not null check (weight > 0),
  created_at timestamptz not null default now(),
  unique (comment_id, reporter)
);

create table public.community_thanks (
  edit_id bigint not null references public.community_edits (id),
  from_user uuid not null references auth.users (id),
  at timestamptz not null default now(),
  primary key (edit_id, from_user)
);
create index community_thanks_from_idx on public.community_thanks (from_user, at desc);

create table public.community_notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('comment', 'reply', 'thanks', 'comment_hidden')),
  person_id uuid references public.community_persons (id),
  comment_id bigint references public.community_comments (id),
  actor uuid references auth.users (id),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index community_notifications_user_idx on public.community_notifications (user_id, created_at desc);

alter table public.community_comments enable row level security;
alter table public.community_comment_reports enable row level security;
alter table public.community_thanks enable row level security;
alter table public.community_notifications enable row level security;
-- (không có policy: chỉ hàm security definer truy cập)

-- ------------------------------------------------------------------ hàm hỗ trợ (nội bộ)

create or replace function public.community_label(p_user uuid)
  returns text
  language sql
  stable
  security definer
  set search_path = public, pg_temp
as $$
  select coalesce(
    (select nullif(btrim(display_name), '') from public.community_members where user_id = p_user),
    'Thành viên #' || upper(substr(md5(p_user::text), 1, 4)))
$$;

create or replace function public.community_notify(p_user uuid, p_kind text, p_person uuid, p_comment bigint)
  returns void
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
begin
  if p_user is null or p_user = auth.uid() then return; end if;
  insert into public.community_notifications (user_id, kind, person_id, comment_id, actor)
  values (p_user, p_kind, p_person, p_comment, auth.uid());
end;
$$;

-- status: thêm tên hiển thị, public_id, số thông báo chưa đọc.
create or replace function public.community_status()
  returns jsonb
  language plpgsql
  stable
  security definer
  set search_path = public, pg_temp
as $$
declare
  v_tier text := case when auth.uid() is null then 'new' else public.community_effective_tier(auth.uid()) end;
  v_good integer;
  v_bad integer;
  v_used integer;
  v_since timestamptz;
begin
  if auth.uid() is not null then
    select count(*) filter (where hidden_at is null),
           count(*) filter (where hidden_at is not null and hidden_reason in ('auto', 'living', 'moderator'))
      into v_good, v_bad
      from public.community_persons where created_by = auth.uid() and deleted_at is null;
    select n into v_used from public.community_rate where user_id = auth.uid() and day = (now() at time zone 'utc')::date;
    select created_at into v_since from public.community_members where user_id = auth.uid();
  end if;
  return jsonb_build_object(
    'signed_in', auth.uid() is not null,
    'allowed', coalesce((select allowed from public.community_members where user_id = auth.uid()), false),
    'rules_accepted', coalesce((select rules_accepted_at is not null from public.community_members where user_id = auth.uid()), false),
    'tier', v_tier,
    'moderator', public.community_is_moderator(),
    'restricted_until', (select case when restricted_until > now() then restricted_until end
                           from public.community_members where user_id = auth.uid()),
    'contributions', coalesce(v_good, 0),
    'hidden_contributions', coalesce(v_bad, 0),
    'days_member', case when v_since is null then 0 else floor(extract(epoch from now() - v_since) / 86400)::int end,
    'daily_cap', public.community_daily_cap(v_tier),
    'used_today', coalesce(v_used, 0),
    'has_claim', exists (select 1 from public.community_persons where claimed_by = auth.uid()),
    'display_name', (select display_name from public.community_members where user_id = auth.uid()),
    'label', case when auth.uid() is null then null else public.community_label(auth.uid()) end,
    'public_id', (select public_id from public.community_members where user_id = auth.uid()),
    'unread_notifications', (select count(*) from public.community_notifications
                              where user_id = auth.uid() and read_at is null)
  );
end;
$$;

-- ------------------------------------------------------------------ tên hiển thị

create or replace function public.community_set_display_name(p_name text)
  returns void
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
declare
  v text := nullif(btrim(coalesce(p_name, '')), '');
begin
  perform public.community_assert_member();
  if v is not null then
    if char_length(v) < 2 or char_length(v) > 40 or v like '%://%' or v ~* 'www\.' then
      raise exception 'community_bad_name' using errcode = '22023';
    end if;
    -- không giả danh người điều hành
    if not public.community_is_moderator() and lower(v) ~ '(điều hành|dieu hanh|admin|quản trị|quan tri|moderator)' then
      raise exception 'community_bad_name' using errcode = '22023';
    end if;
  end if;
  update public.community_members set display_name = v where user_id = auth.uid();
end;
$$;

-- ------------------------------------------------------------------ bình luận

create or replace function public.community_add_comment(p_person uuid, p_body text, p_parent bigint default null)
  returns bigint
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
declare
  v_person public.community_persons;
  v_body text := btrim(coalesce(p_body, ''));
  v_parent public.community_comments;
  v_id bigint;
begin
  perform public.community_assert_writer();
  select * into v_person from public.community_persons where id = p_person and deleted_at is null;
  if not found or public.community_mask_of(v_person) is not null then
    raise exception 'community_person_missing' using errcode = '22023';
  end if;
  if char_length(v_body) < 1 or char_length(v_body) > 1000 then
    raise exception 'community_bad_comment' using errcode = '22023';
  end if;
  -- không liên kết rác (nguồn ghi bằng chữ: tên sách, bia mộ, lời kể…)
  if v_body ~* '(https?://|www\.|[a-z0-9-]+\.(com|net|org|vn|xyz|top)\b)' then
    raise exception 'community_comment_link' using errcode = '22023';
  end if;
  if p_parent is not null then
    select * into v_parent from public.community_comments
     where id = p_parent and person_id = p_person and deleted_at is null and hidden_at is null;
    if not found or v_parent.parent_id is not null then
      raise exception 'community_bad_comment' using errcode = '22023';
    end if;
  end if;

  perform public.community_take_quota(1);

  insert into public.community_comments (person_id, author, parent_id, body)
  values (p_person, auth.uid(), p_parent, v_body)
  returning id into v_id;

  perform public.community_notify(v_person.created_by, 'comment', p_person, v_id);
  if v_person.claimed_by is not null and v_person.claimed_by is distinct from v_person.created_by then
    perform public.community_notify(v_person.claimed_by, 'comment', p_person, v_id);
  end if;
  if p_parent is not null and v_parent.author is distinct from v_person.created_by
     and v_parent.author is distinct from v_person.claimed_by then
    perform public.community_notify(v_parent.author, 'reply', p_person, v_id);
  end if;
  return v_id;
end;
$$;

-- Bình luận của một người (người bị che thì trả rỗng). Bình luận bị ẩn: người thường thấy chỗ giữ chỗ, tác giả và Điều hành thấy nội dung.
create or replace function public.community_comments(p_person uuid)
  returns jsonb
  language plpgsql
  stable
  security definer
  set search_path = public, pg_temp
as $$
declare
  v public.community_persons;
  v_mod boolean := public.community_is_moderator();
begin
  perform public.community_assert_member();
  select * into v from public.community_persons where id = p_person and deleted_at is null;
  if not found or public.community_mask_of(v) is not null then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', c.id,
      'parent_id', c.parent_id,
      'body', case when c.hidden_at is not null and not v_mod and c.author <> auth.uid()
                   then 'Bình luận đã bị ẩn' else c.body end,
      'hidden', c.hidden_at is not null,
      'mine', c.author = auth.uid(),
      'author', (select public_id from public.community_members where user_id = c.author),
      'label', public.community_label(c.author),
      'tier', public.community_effective_tier(c.author),
      'at', c.created_at
    ) order by c.created_at, c.id)
    from (select * from public.community_comments
           where person_id = p_person and deleted_at is null
           order by created_at, id limit 200) c
  ), '[]'::jsonb);
end;
$$;

create or replace function public.community_delete_comment(p_id bigint)
  returns void
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
declare
  c public.community_comments;
begin
  perform public.community_assert_writer();
  select * into c from public.community_comments where id = p_id and deleted_at is null;
  if not found or (c.author <> auth.uid() and not public.community_is_moderator()) then
    raise exception 'community_person_missing' using errcode = '22023';
  end if;
  update public.community_comments set deleted_at = now() where id = p_id;
end;
$$;

-- Báo cáo bình luận: cùng cách tính điểm với báo cáo người (new = 3, còn lại = 5; đủ 15 điểm thì ẩn).
create or replace function public.community_report_comment(p_comment bigint, p_reason text, p_note text default null)
  returns jsonb
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
declare
  c public.community_comments;
  v_person public.community_persons;
  v_since timestamptz;
  v_weight integer := case when public.community_effective_tier(auth.uid()) = 'new' then 3 else 5 end;
  v_score integer;
  v_hide boolean := false;
begin
  perform public.community_assert_writer();
  if p_reason not in ('false_info', 'abuse', 'spam') then
    raise exception 'community_bad_reason' using errcode = '22023';
  end if;
  select * into c from public.community_comments where id = p_comment and deleted_at is null;
  if not found then
    raise exception 'community_person_missing' using errcode = '22023';
  end if;
  select * into v_person from public.community_persons where id = c.person_id;
  if public.community_mask_of(v_person) is not null then
    raise exception 'community_person_missing' using errcode = '22023';
  end if;
  if c.author = auth.uid() then
    raise exception 'community_bad_action' using errcode = '22023';
  end if;
  select created_at into v_since from public.community_members where user_id = auth.uid();
  if v_since > now() - interval '24 hours' and not public.community_is_moderator() then
    raise exception 'community_account_too_new' using errcode = '42501';
  end if;
  if (select count(*) from public.community_comment_reports
       where reporter = auth.uid() and created_at > now() - interval '24 hours') >= 30 then
    raise exception 'community_quota_exceeded' using errcode = '53400';
  end if;
  if exists (select 1 from public.community_comment_reports where comment_id = p_comment and reporter = auth.uid()) then
    raise exception 'community_already_reported' using errcode = '23505';
  end if;

  insert into public.community_comment_reports (comment_id, reporter, reason, note, weight)
  values (p_comment, auth.uid(), p_reason, nullif(left(btrim(coalesce(p_note, '')), 500), ''), v_weight);

  if c.hidden_at is null then
    select coalesce(sum(weight), 0) into v_score
      from public.community_comment_reports where comment_id = p_comment;
    if v_score >= 15 then
      update public.community_comments set hidden_at = now(), hidden_reason = 'auto' where id = p_comment;
      v_hide := true;
      insert into public.community_notifications (user_id, kind, person_id, comment_id)
      values (c.author, 'comment_hidden', c.person_id, p_comment);
    end if;
  end if;
  return jsonb_build_object('hidden', v_hide);
end;
$$;

-- Điều hành xử lý bình luận: 'hide' | 'restore' | 'delete'.
create or replace function public.community_mod_comment(p_id bigint, p_action text)
  returns void
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
declare
  c public.community_comments;
begin
  if not public.community_is_moderator() then
    raise exception 'community_moderator_only' using errcode = '42501';
  end if;
  if p_action not in ('hide', 'restore', 'delete') then
    raise exception 'community_bad_action' using errcode = '22023';
  end if;
  select * into c from public.community_comments where id = p_id and deleted_at is null;
  if not found then
    raise exception 'community_person_missing' using errcode = '22023';
  end if;
  if p_action = 'hide' then
    update public.community_comments set hidden_at = coalesce(hidden_at, now()), hidden_reason = 'moderator' where id = p_id;
    insert into public.community_notifications (user_id, kind, person_id, comment_id)
    values (c.author, 'comment_hidden', c.person_id, p_id);
  elsif p_action = 'restore' then
    update public.community_comments set hidden_at = null, hidden_reason = null where id = p_id;
    delete from public.community_comment_reports where comment_id = p_id;
  else
    update public.community_comments set deleted_at = now() where id = p_id;
  end if;
end;
$$;

-- ------------------------------------------------------------------ cảm ơn

create or replace function public.community_thank(p_edit bigint)
  returns void
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
declare
  e public.community_edits;
  v_person public.community_persons;
begin
  perform public.community_assert_writer();
  select * into e from public.community_edits where id = p_edit and action in ('add', 'edit', 'revert');
  if not found then
    raise exception 'community_edit_missing' using errcode = '22023';
  end if;
  select * into v_person from public.community_persons where id = e.person_id and deleted_at is null;
  if not found or public.community_mask_of(v_person) is not null then
    raise exception 'community_person_missing' using errcode = '22023';
  end if;
  if e.by_user = auth.uid() then
    raise exception 'community_bad_action' using errcode = '22023';
  end if;
  if (select count(*) from public.community_thanks where from_user = auth.uid() and at > now() - interval '24 hours') >= 20 then
    raise exception 'community_quota_exceeded' using errcode = '53400';
  end if;
  insert into public.community_thanks (edit_id, from_user) values (p_edit, auth.uid())
  on conflict do nothing;
  if found then
    perform public.community_notify(e.by_user, 'thanks', e.person_id, null);
  end if;
end;
$$;

-- ------------------------------------------------------------------ bảng hoạt động

-- Dòng thời gian "ai vừa thêm / sửa / bình luận gì". Lọc theo người đóng góp (public_id) và / hoặc theo nhánh (người + con cháu tới 8 đời).
create or replace function public.community_feed(
  p_limit integer default 30,
  p_offset integer default 0,
  p_actor uuid default null,
  p_branch uuid default null
)
  returns jsonb
  language plpgsql
  stable
  security definer
  set search_path = public, pg_temp
as $$
declare
  v_limit integer := greatest(1, least(coalesce(p_limit, 30), 100));
  v_offset integer := greatest(0, coalesce(p_offset, 0));
  v_actor uuid;
begin
  perform public.community_assert_member();
  if p_actor is not null then
    select user_id into v_actor from public.community_members where public_id = p_actor;
    if v_actor is null then return jsonb_build_object('items', '[]'::jsonb); end if;
  end if;

  return jsonb_build_object('items', coalesce((
    with recursive branch(id, d) as (
      select p_branch, 0 where p_branch is not null
      union
      select l.child_id, b.d + 1 from branch b
        join public.community_parent_links l on l.parent_id = b.id where b.d < 8
    ),
    ev as (
      select e.at as ts, 'edit'::text as kind, e.id as sid, e.action, e.field, e.old_value, e.new_value,
             e.person_id, e.by_user as actor, null::text as body
        from public.community_edits e
       where e.action in ('add', 'edit', 'revert', 'lock', 'claim')
      union all
      select c.created_at, 'comment', c.id, 'comment', null, null, null, c.person_id, c.author, c.body
        from public.community_comments c
       where c.deleted_at is null and c.hidden_at is null
    )
    select jsonb_agg(row_to_json(t)) from (
      select ev.kind, ev.sid as id, ev.ts as at, ev.action, ev.field, ev.old_value as old, ev.new_value as new,
             case when ev.kind = 'comment' then left(ev.body, 160) end as body,
             p.id as person_id, p.full_name as person_name, p.gender as person_gender,
             m.public_id as actor, public.community_label(ev.actor) as label,
             public.community_effective_tier(ev.actor) as tier,
             (ev.actor = auth.uid()) as mine,
             case when ev.kind = 'edit' and ev.action in ('add', 'edit', 'revert')
                  then (select count(*) from public.community_thanks th where th.edit_id = ev.sid) else 0 end as thanks,
             case when ev.kind = 'edit'
                  then exists (select 1 from public.community_thanks th where th.edit_id = ev.sid and th.from_user = auth.uid())
                  else false end as thanked
        from ev
        join public.community_persons p on p.id = ev.person_id and p.deleted_at is null
        join public.community_members m on m.user_id = ev.actor
       where public.community_mask_of(p) is null
         and (v_actor is null or ev.actor = v_actor)
         and (p_branch is null or ev.person_id in (select id from branch))
       order by ev.ts desc, ev.sid desc
       limit v_limit offset v_offset
    ) t
  ), '[]'::jsonb));
end;
$$;

-- ------------------------------------------------------------------ hồ sơ người đóng góp

create or replace function public.community_contributor(p_public uuid)
  returns jsonb
  language plpgsql
  stable
  security definer
  set search_path = public, pg_temp
as $$
declare
  m public.community_members;
begin
  perform public.community_assert_member();
  select * into m from public.community_members where public_id = p_public;
  if not found then
    raise exception 'community_person_missing' using errcode = '22023';
  end if;
  return jsonb_build_object(
    'label', public.community_label(m.user_id),
    'tier', public.community_effective_tier(m.user_id),
    'since', date_trunc('month', m.created_at),
    'mine', m.user_id = auth.uid(),
    'contributions', (select count(*) from public.community_persons p
                       where p.created_by = m.user_id and p.deleted_at is null and public.community_mask_of(p) is null),
    'comments', (select count(*) from public.community_comments c
                  join public.community_persons p on p.id = c.person_id and p.deleted_at is null
                 where c.author = m.user_id and c.deleted_at is null and c.hidden_at is null
                   and public.community_mask_of(p) is null),
    'thanks', (select count(*) from public.community_thanks th
                join public.community_edits e on e.id = th.edit_id where e.by_user = m.user_id),
    'recent', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.full_name, 'at', r.created_at))
        from (select p.id, p.full_name, p.created_at from public.community_persons p
               where p.created_by = m.user_id and p.deleted_at is null and public.community_mask_of(p) is null
               order by p.created_at desc limit 10) r
    ), '[]'::jsonb)
  );
end;
$$;

-- ------------------------------------------------------------------ thông báo

create or replace function public.community_my_notifications(p_limit integer default 30)
  returns jsonb
  language plpgsql
  stable
  security definer
  set search_path = public, pg_temp
as $$
begin
  perform public.community_assert_member();
  return coalesce((
    select jsonb_agg(row_to_json(t)) from (
      select n.id, n.kind, n.created_at as at, (n.read_at is not null) as read,
             n.person_id,
             case when p.id is not null and public.community_mask_of(p) is null then p.full_name end as person_name,
             case when n.actor is not null then public.community_label(n.actor) end as label,
             (select public_id from public.community_members where user_id = n.actor) as actor
        from public.community_notifications n
        left join public.community_persons p on p.id = n.person_id and p.deleted_at is null
       where n.user_id = auth.uid()
       order by n.created_at desc, n.id desc
       limit greatest(1, least(coalesce(p_limit, 30), 100))
    ) t
  ), '[]'::jsonb);
end;
$$;

create or replace function public.community_mark_notifications_read()
  returns void
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
begin
  perform public.community_assert_member();
  update public.community_notifications set read_at = now() where user_id = auth.uid() and read_at is null;
end;
$$;

-- ------------------------------------------------------------------ quyền gọi hàm

revoke all on function public.community_label(uuid) from public, anon, authenticated;
revoke all on function public.community_notify(uuid, text, uuid, bigint) from public, anon, authenticated;
revoke all on function public.community_set_display_name(text) from public, anon;
revoke all on function public.community_add_comment(uuid, text, bigint) from public, anon;
revoke all on function public.community_comments(uuid) from public, anon;
revoke all on function public.community_delete_comment(bigint) from public, anon;
revoke all on function public.community_report_comment(bigint, text, text) from public, anon;
revoke all on function public.community_mod_comment(bigint, text) from public, anon;
revoke all on function public.community_thank(bigint) from public, anon;
revoke all on function public.community_feed(integer, integer, uuid, uuid) from public, anon;
revoke all on function public.community_contributor(uuid) from public, anon;
revoke all on function public.community_my_notifications(integer) from public, anon;
revoke all on function public.community_mark_notifications_read() from public, anon;

grant execute on function public.community_set_display_name(text) to authenticated;
grant execute on function public.community_add_comment(uuid, text, bigint) to authenticated;
grant execute on function public.community_comments(uuid) to authenticated;
grant execute on function public.community_delete_comment(bigint) to authenticated;
grant execute on function public.community_report_comment(bigint, text, text) to authenticated;
grant execute on function public.community_mod_comment(bigint, text) to authenticated;
grant execute on function public.community_thank(bigint) to authenticated;
grant execute on function public.community_feed(integer, integer, uuid, uuid) to authenticated;
grant execute on function public.community_contributor(uuid) to authenticated;
grant execute on function public.community_my_notifications(integer) to authenticated;
grant execute on function public.community_mark_notifications_read() to authenticated;

-- ------------------------------------------------------------------ GỠ BỎ (chỉ chạy khi muốn bỏ P3; sao lưu trước)
-- drop function if exists public.community_mark_notifications_read();
-- drop function if exists public.community_my_notifications(integer);
-- drop function if exists public.community_contributor(uuid);
-- drop function if exists public.community_feed(integer, integer, uuid, uuid);
-- drop function if exists public.community_thank(bigint);
-- drop function if exists public.community_mod_comment(bigint, text);
-- drop function if exists public.community_report_comment(bigint, text, text);
-- drop function if exists public.community_delete_comment(bigint);
-- drop function if exists public.community_comments(uuid);
-- drop function if exists public.community_add_comment(uuid, text, bigint);
-- drop function if exists public.community_set_display_name(text);
-- drop function if exists public.community_notify(uuid, text, uuid, bigint);
-- drop function if exists public.community_label(uuid);
-- drop table if exists public.community_notifications, public.community_thanks,
--   public.community_comment_reports, public.community_comments;
-- alter table public.community_members drop column if exists display_name, drop column if exists public_id;
-- (hàm status: áp lại bản P2 để về trạng thái trước)
