-- Cây cộng đồng — P4: gợi ý trùng, gộp bản ghi (có hoàn tác), nối người đã có vào cha mẹ / vợ chồng
-- (docs/plan-cay-cong-dong.md §6). Cần P0–P3 (+ perf) trước. Vẫn CHỈ đụng đối tượng `community_*`.
--
-- NGUYÊN TẮC: KHÔNG BAO GIỜ tự gộp hay tự nối. Hệ thống chỉ GỢI Ý ("có thể là cùng một người"); người có quyền quyết định.
--   * GỢI Ý: cùng họ tên (không phân biệt dấu / hoa thường) + cùng giới; xếp hạng theo năm sinh, nơi sinh, tên cha mẹ, tên vợ chồng.
--   * GỘP: chỉ bậc Tin cậy trở lên. Bản bị gộp KHÔNG xoá: giữ `merged_into` + ảnh chụp đủ để HOÀN TÁC. Bản của người dùng luôn gộp VÀO
--     bản đã khoá (không bao giờ ngược lại, trừ Điều hành). Quan hệ của bản bị gộp chuyển sang bản giữ.
--   * NỐI: gắn người đã có vào cha / mẹ hoặc vợ / chồng đã có. Tin cậy trở lên, hoặc người sở hữu cả hai bên, nối ngay; còn lại gửi ĐỀ XUẤT
--     cho người sở hữu bên kia (hoặc Tin cậy trở lên) chấp nhận. Kiểm ở server: không vòng, cha mẹ sinh trước con, không trùng vai.

-- ------------------------------------------------------------------ cột / bảng

alter table public.community_persons
  add column if not exists merged_into uuid references public.community_persons (id);
create index if not exists community_persons_merged_idx on public.community_persons (merged_into) where merged_into is not null;

create table public.community_merges (
  id bigint generated always as identity primary key,
  keep_id uuid not null references public.community_persons (id),
  dup_id uuid not null references public.community_persons (id),
  by_user uuid not null references auth.users (id),
  reason text,
  at timestamptz not null default now(),
  snapshot jsonb not null,
  undone_at timestamptz,
  undone_by uuid references auth.users (id)
);
create index community_merges_keep_idx on public.community_merges (keep_id);
create index community_merges_dup_idx on public.community_merges (dup_id);

create table public.community_link_proposals (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('parent', 'spouse')),
  a_id uuid not null references public.community_persons (id),   -- 'parent': người CON; 'spouse': một bên
  b_id uuid not null references public.community_persons (id),   -- 'parent': người CHA / MẸ; 'spouse': bên kia
  proposer uuid not null references auth.users (id),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  note text check (note is null or char_length(note) <= 300),
  created_at timestamptz not null default now(),
  resolved_by uuid references auth.users (id),
  resolved_at timestamptz,
  constraint community_link_not_self check (a_id <> b_id)
);
create unique index community_link_pending_idx
  on public.community_link_proposals (kind, a_id, b_id) where status = 'pending';
create index community_link_proposals_b_idx on public.community_link_proposals (b_id) where status = 'pending';

alter table public.community_merges enable row level security;
alter table public.community_link_proposals enable row level security;

-- thêm loại thông báo
alter table public.community_notifications drop constraint if exists community_notifications_kind_check;
alter table public.community_notifications add constraint community_notifications_kind_check
  check (kind in ('comment', 'reply', 'thanks', 'comment_hidden', 'link_proposal', 'link_resolved', 'merged'));

-- ------------------------------------------------------------------ chuẩn hoá tên (bỏ dấu tiếng Việt, hạ chữ thường, gọn khoảng trắng)

create or replace function public.community_norm(p_text text)
  returns text
  language sql
  immutable
  parallel safe
as $$
  select btrim(regexp_replace(translate(lower(coalesce(p_text, '')), 'àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ', 'aaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyyd'), '\s+', ' ', 'g'))
$$;

create index if not exists community_persons_norm_idx
  on public.community_persons (public.community_norm(full_name), gender) where deleted_at is null;

-- ------------------------------------------------------------------ hàm hỗ trợ (nội bộ)

-- Hai người có quan hệ tổ tiên / hậu duệ không (đi theo liên kết cha mẹ, tối đa 30 đời)?
create or replace function public.community_is_ancestor(p_anc uuid, p_desc uuid)
  returns boolean
  language sql
  stable
  security definer
  set search_path = public, pg_temp
as $$
  with recursive up(id, d) as (
    select p_desc, 0
    union
    select l.parent_id, up.d + 1 from up
      join public.community_parent_links l on l.child_id = up.id where up.d < 30
  )
  select exists (select 1 from up where id = p_anc)
$$;

-- Áp một liên kết sau khi ĐÃ kiểm quyền. Kiểm toàn vẹn: không vòng, cha mẹ sinh trước con, vai còn trống, không trùng.
create or replace function public.community_apply_link(p_kind text, p_a uuid, p_b uuid)
  returns void
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
declare
  a public.community_persons;
  b public.community_persons;
  v_role text;
begin
  select * into a from public.community_persons where id = p_a and deleted_at is null for update;
  if not found then raise exception 'community_person_missing' using errcode = '22023'; end if;
  select * into b from public.community_persons where id = p_b and deleted_at is null for update;
  if not found then raise exception 'community_person_missing' using errcode = '22023'; end if;
  if p_a = p_b then raise exception 'community_bad_action' using errcode = '22023'; end if;

  if p_kind = 'parent' then            -- a = con, b = cha / mẹ
    v_role := case when b.gender = 'M' then 'father' else 'mother' end;
    if exists (select 1 from public.community_parent_links where child_id = a.id and role = v_role) then
      raise exception 'community_parent_slot_taken' using errcode = '23505';
    end if;
    if public.community_is_ancestor(a.id, b.id) then
      raise exception 'community_link_cycle' using errcode = '22023';
    end if;
    if a.birth_year is not null and b.birth_year is not null and b.birth_year >= a.birth_year then
      raise exception 'community_parent_younger' using errcode = '22023';
    end if;
    insert into public.community_parent_links (child_id, parent_id, role, created_by)
    values (a.id, b.id, v_role, auth.uid());
  elsif p_kind = 'spouse' then
    if public.community_is_ancestor(a.id, b.id) or public.community_is_ancestor(b.id, a.id) then
      raise exception 'community_link_cycle' using errcode = '22023';
    end if;
    if exists (select 1 from public.community_spouse_links
                where a_id = least(a.id, b.id) and b_id = greatest(a.id, b.id)) then
      raise exception 'community_already_linked' using errcode = '23505';
    end if;
    insert into public.community_spouse_links (a_id, b_id, created_by)
    values (least(a.id, b.id), greatest(a.id, b.id), auth.uid());
  else
    raise exception 'community_bad_action' using errcode = '22023';
  end if;

  insert into public.community_edits (person_id, action, field, new_value, by_user)
  values (a.id, 'link', p_kind, jsonb_build_object('other', b.id, 'name', b.full_name), auth.uid());
end;
$$;

-- ------------------------------------------------------------------ gợi ý trùng

create or replace function public.community_suggest_duplicates(p_person uuid, p_limit integer default 8)
  returns jsonb
  language plpgsql
  stable
  security definer
  set search_path = public, pg_temp
as $$
declare
  v public.community_persons;
  v_uid uuid := auth.uid();
  v_mod boolean := public.community_is_moderator();
  v_norm text;
  v_father text;
  v_mother text;
  v_spouses text[];
begin
  perform public.community_assert_member();
  select * into v from public.community_persons where id = p_person and deleted_at is null;
  if not found or not public.community_visible(v, v_uid, v_mod) then
    return '[]'::jsonb;
  end if;
  v_norm := public.community_norm(v.full_name);
  select public.community_norm(f.full_name) into v_father from public.community_parent_links l
    join public.community_persons f on f.id = l.parent_id where l.child_id = v.id and l.role = 'father';
  select public.community_norm(m.full_name) into v_mother from public.community_parent_links l
    join public.community_persons m on m.id = l.parent_id where l.child_id = v.id and l.role = 'mother';
  select coalesce(array_agg(public.community_norm(o.full_name)), '{}') into v_spouses
    from public.community_spouse_links s
    join public.community_persons o on o.id = case when s.a_id = v.id then s.b_id else s.a_id end
   where s.a_id = v.id or s.b_id = v.id;

  return coalesce((
    select jsonb_agg(row_to_json(t) order by t.score desc, t.full_name) from (
      select c.id, c.full_name, c.gender, c.birth_year, c.death_year, c.birth_place, c.source, c.locked_at is not null as locked,
             (50
              + case when v.birth_year is null or c.birth_year is null then 0
                     when v.birth_year = c.birth_year then 30
                     when abs(v.birth_year - c.birth_year) <= 3 then 20
                     when abs(v.birth_year - c.birth_year) <= 8 then 5 else -40 end
              + case when v.birth_place is not null and c.birth_place is not null
                          and public.community_norm(v.birth_place) = public.community_norm(c.birth_place) then 10 else 0 end
              + case when v_father is not null and exists (
                      select 1 from public.community_parent_links l join public.community_persons f on f.id = l.parent_id
                       where l.child_id = c.id and l.role = 'father' and public.community_norm(f.full_name) = v_father) then 20 else 0 end
              + case when v_mother is not null and exists (
                      select 1 from public.community_parent_links l join public.community_persons m on m.id = l.parent_id
                       where l.child_id = c.id and l.role = 'mother' and public.community_norm(m.full_name) = v_mother) then 20 else 0 end
              + case when cardinality(v_spouses) > 0 and exists (
                      select 1 from public.community_spouse_links s
                        join public.community_persons o on o.id = case when s.a_id = c.id then s.b_id else s.a_id end
                       where (s.a_id = c.id or s.b_id = c.id) and public.community_norm(o.full_name) = any (v_spouses)) then 10 else 0 end
             ) as score
        from public.community_persons c
       where c.deleted_at is null and c.id <> v.id
         and public.community_norm(c.full_name) = v_norm and c.gender = v.gender
         and public.community_visible(c, v_uid, v_mod)
         -- không gợi ý tổ tiên / hậu duệ của chính người này (gộp sẽ tạo vòng)
         and not public.community_is_ancestor(c.id, v.id) and not public.community_is_ancestor(v.id, c.id)
       limit 40
    ) t where t.score >= 40
  ), '[]'::jsonb);
end;
$$;

-- ------------------------------------------------------------------ nối

-- Đề xuất / thực hiện một liên kết. p_kind 'parent': p_a là CON, p_b là CHA / MẸ (vai theo giới của p_b); 'spouse': hai bên vợ chồng.
-- Trả { applied: bool, id }. Nối NGAY nếu người gọi từ bậc Tin cậy, hoặc sở hữu (tạo / đã nhận hồ sơ) CẢ HAI bên; còn lại gửi đề xuất.
create or replace function public.community_link_propose(p_kind text, p_a uuid, p_b uuid, p_note text default null)
  returns jsonb
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
declare
  a public.community_persons;
  b public.community_persons;
  v_tier text;
  v_uid uuid := auth.uid();
  v_mine_a boolean;
  v_mine_b boolean;
  v_id bigint;
begin
  perform public.community_assert_writer();
  if p_kind not in ('parent', 'spouse') then raise exception 'community_bad_action' using errcode = '22023'; end if;
  select * into a from public.community_persons where id = p_a and deleted_at is null;
  select * into b from public.community_persons where id = p_b and deleted_at is null;
  if a.id is null or b.id is null or public.community_mask_of(a) is not null or public.community_mask_of(b) is not null then
    raise exception 'community_person_missing' using errcode = '22023';
  end if;
  v_tier := public.community_effective_tier(v_uid);
  if v_tier = 'new' then raise exception 'community_edit_tier' using errcode = '42501'; end if;
  v_mine_a := a.created_by = v_uid or coalesce(a.claimed_by = v_uid, false);
  v_mine_b := b.created_by = v_uid or coalesce(b.claimed_by = v_uid, false);

  perform public.community_take_quota(1);

  if v_tier in ('trusted', 'moderator') or (v_mine_a and v_mine_b) then
    perform public.community_apply_link(p_kind, p_a, p_b);
    return jsonb_build_object('applied', true, 'id', null);
  end if;

  -- chưa đủ quyền nối ngay → kiểm trước các điều kiện toàn vẹn rồi gửi đề xuất cho chủ bên kia
  if p_kind = 'parent' then
    if exists (select 1 from public.community_parent_links where child_id = a.id
                and role = case when b.gender = 'M' then 'father' else 'mother' end) then
      raise exception 'community_parent_slot_taken' using errcode = '23505';
    end if;
    if public.community_is_ancestor(a.id, b.id) then raise exception 'community_link_cycle' using errcode = '22023'; end if;
    if a.birth_year is not null and b.birth_year is not null and b.birth_year >= a.birth_year then
      raise exception 'community_parent_younger' using errcode = '22023';
    end if;
  end if;
  insert into public.community_link_proposals (kind, a_id, b_id, proposer, note)
  values (p_kind, p_a, p_b, v_uid, nullif(left(btrim(coalesce(p_note, '')), 300), ''))
  returning id into v_id;
  -- báo cho chủ bên kia (cha mẹ với 'parent'; cả hai chủ với 'spouse')
  perform public.community_notify(b.created_by, 'link_proposal', a.id, null);
  if b.claimed_by is not null then perform public.community_notify(b.claimed_by, 'link_proposal', a.id, null); end if;
  if p_kind = 'spouse' then
    perform public.community_notify(a.created_by, 'link_proposal', b.id, null);
  end if;
  return jsonb_build_object('applied', false, 'id', v_id);
exception when unique_violation then
  raise exception 'community_already_reported' using errcode = '23505';
end;
$$;

-- Chấp nhận / từ chối: người sở hữu BÊN KIA (b; với vợ chồng: một trong hai bên không phải người đề xuất), hoặc bậc Tin cậy trở lên.
create or replace function public.community_link_resolve(p_id bigint, p_accept boolean)
  returns void
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
declare
  pr public.community_link_proposals;
  a public.community_persons;
  b public.community_persons;
  v_uid uuid := auth.uid();
  v_tier text;
  v_ok boolean;
begin
  perform public.community_assert_writer();
  select * into pr from public.community_link_proposals where id = p_id and status = 'pending' for update;
  if not found then raise exception 'community_edit_missing' using errcode = '22023'; end if;
  select * into a from public.community_persons where id = pr.a_id and deleted_at is null;
  select * into b from public.community_persons where id = pr.b_id and deleted_at is null;
  if a.id is null or b.id is null then raise exception 'community_person_missing' using errcode = '22023'; end if;
  v_tier := public.community_effective_tier(v_uid);
  v_ok := v_tier in ('trusted', 'moderator')
       or b.created_by = v_uid or coalesce(b.claimed_by = v_uid, false)
       or (pr.kind = 'spouse' and (a.created_by = v_uid or coalesce(a.claimed_by = v_uid, false)));
  if not v_ok or pr.proposer = v_uid and v_tier not in ('trusted', 'moderator') then
    raise exception 'community_edit_tier' using errcode = '42501';
  end if;

  if p_accept then
    perform public.community_apply_link(pr.kind, pr.a_id, pr.b_id);
  end if;
  update public.community_link_proposals
     set status = case when p_accept then 'accepted' else 'rejected' end, resolved_by = v_uid, resolved_at = now()
   where id = p_id;
  perform public.community_notify(pr.proposer, 'link_resolved', pr.a_id, null);
end;
$$;

-- Đề xuất nối đang chờ: gửi tới bạn (bạn là người có quyền duyệt) và do bạn gửi.
create or replace function public.community_link_proposals(p_limit integer default 30)
  returns jsonb
  language plpgsql
  stable
  security definer
  set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_tier text;
begin
  perform public.community_assert_member();
  v_tier := public.community_effective_tier(v_uid);
  return coalesce((
    select jsonb_agg(row_to_json(t)) from (
      select pr.id, pr.kind, pr.note, pr.created_at as at,
             a.id as a_id, a.full_name as a_name, a.birth_year as a_birth,
             b.id as b_id, b.full_name as b_name, b.birth_year as b_birth,
             (pr.proposer = v_uid) as mine,
             (pr.proposer <> v_uid or v_tier in ('trusted', 'moderator')) and (
               v_tier in ('trusted', 'moderator')
               or b.created_by = v_uid or coalesce(b.claimed_by = v_uid, false)
               or (pr.kind = 'spouse' and (a.created_by = v_uid or coalesce(a.claimed_by = v_uid, false)))
             ) as can_resolve
        from public.community_link_proposals pr
        join public.community_persons a on a.id = pr.a_id and a.deleted_at is null
        join public.community_persons b on b.id = pr.b_id and b.deleted_at is null
       where pr.status = 'pending'
         and public.community_visible(a, v_uid, public.community_is_moderator())
         and public.community_visible(b, v_uid, public.community_is_moderator())
         and (pr.proposer = v_uid
              or v_tier in ('trusted', 'moderator')
              or b.created_by = v_uid or coalesce(b.claimed_by = v_uid, false)
              or (pr.kind = 'spouse' and (a.created_by = v_uid or coalesce(a.claimed_by = v_uid, false))))
       order by pr.created_at desc
       limit greatest(1, least(coalesce(p_limit, 30), 100))
    ) t
  ), '[]'::jsonb);
end;
$$;

-- ------------------------------------------------------------------ gộp / hoàn tác gộp

create or replace function public.community_merge(p_keep uuid, p_dup uuid, p_reason text default null)
  returns bigint
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
declare
  k public.community_persons;
  d public.community_persons;
  v_tier text;
  v_snap jsonb;
  v_id bigint;
  r record;
  v_other uuid;
begin
  perform public.community_assert_writer();
  v_tier := public.community_effective_tier(auth.uid());
  if v_tier not in ('trusted', 'moderator') then
    raise exception 'community_edit_tier' using errcode = '42501';
  end if;
  if p_keep = p_dup then raise exception 'community_bad_action' using errcode = '22023'; end if;

  -- khoá theo thứ tự id để tránh khoá chéo
  perform 1 from public.community_persons where id in (p_keep, p_dup) order by id for update;
  select * into k from public.community_persons where id = p_keep and deleted_at is null and merged_into is null;
  select * into d from public.community_persons where id = p_dup and deleted_at is null and merged_into is null;
  if k.id is null or d.id is null or public.community_mask_of(k) is not null or public.community_mask_of(d) is not null then
    raise exception 'community_person_missing' using errcode = '22023';
  end if;
  if k.gender <> d.gender then raise exception 'community_merge_mismatch' using errcode = '22023'; end if;
  if k.is_living <> d.is_living then raise exception 'community_merge_mismatch' using errcode = '22023'; end if;
  if d.locked_at is not null and k.locked_at is null and v_tier <> 'moderator' then
    raise exception 'community_merge_direction' using errcode = '22023';
  end if;
  if public.community_is_ancestor(k.id, d.id) or public.community_is_ancestor(d.id, k.id) then
    raise exception 'community_merge_related' using errcode = '22023';
  end if;

  perform public.community_take_quota(1);

  v_snap := jsonb_build_object(
    'keep', to_jsonb(k), 'dup', to_jsonb(d),
    'dup_parent_links', coalesce((select jsonb_agg(to_jsonb(l)) from public.community_parent_links l
                                   where l.child_id = d.id or l.parent_id = d.id), '[]'::jsonb),
    'keep_parent_links', coalesce((select jsonb_agg(to_jsonb(l)) from public.community_parent_links l
                                    where l.child_id = k.id), '[]'::jsonb),
    'dup_spouse_links', coalesce((select jsonb_agg(to_jsonb(s)) from public.community_spouse_links s
                                   where s.a_id = d.id or s.b_id = d.id), '[]'::jsonb),
    'keep_spouse_links', coalesce((select jsonb_agg(to_jsonb(s)) from public.community_spouse_links s
                                    where s.a_id = k.id or s.b_id = k.id), '[]'::jsonb),
    'comments', coalesce((select jsonb_agg(c.id) from public.community_comments c where c.person_id = d.id), '[]'::jsonb)
  );

  -- liên kết cha mẹ của bản bị gộp: chuyển sang bản giữ nếu vai còn trống, ngược lại bỏ
  for r in select * from public.community_parent_links where child_id = d.id loop
    if exists (select 1 from public.community_parent_links where child_id = k.id and role = r.role) then
      delete from public.community_parent_links where child_id = d.id and role = r.role;
    else
      update public.community_parent_links set child_id = k.id where child_id = d.id and role = r.role;
    end if;
  end loop;
  -- bản bị gộp là cha / mẹ của ai thì nay thành con của bản giữ
  update public.community_parent_links set parent_id = k.id where parent_id = d.id;
  -- vợ / chồng
  for r in select * from public.community_spouse_links where a_id = d.id or b_id = d.id loop
    v_other := case when r.a_id = d.id then r.b_id else r.a_id end;
    delete from public.community_spouse_links where a_id = r.a_id and b_id = r.b_id;
    if v_other <> k.id and not exists (select 1 from public.community_spouse_links
                                        where a_id = least(k.id, v_other) and b_id = greatest(k.id, v_other)) then
      insert into public.community_spouse_links (a_id, b_id, created_by)
      values (least(k.id, v_other), greatest(k.id, v_other), r.created_by);
    end if;
  end loop;
  update public.community_comments set person_id = k.id where person_id = d.id;
  -- điền chỗ trống của bản giữ bằng dữ liệu bản bị gộp
  update public.community_persons set
    birth_year = coalesce(birth_year, d.birth_year),
    death_year = coalesce(death_year, d.death_year),
    birth_place = coalesce(birth_place, d.birth_place),
    source = coalesce(source, d.source),
    updated_at = now()
   where id = k.id;
  update public.community_persons
     set deleted_at = now(), deleted_by = auth.uid(), merged_into = k.id, updated_at = now()
   where id = d.id;

  insert into public.community_merges (keep_id, dup_id, by_user, reason, snapshot)
  values (k.id, d.id, auth.uid(), nullif(left(btrim(coalesce(p_reason, '')), 300), ''), v_snap)
  returning id into v_id;
  insert into public.community_edits (person_id, action, field, new_value, reason, by_user)
  values (k.id, 'merge', null, jsonb_build_object('merge_id', v_id, 'dup_name', d.full_name),
          nullif(left(btrim(coalesce(p_reason, '')), 300), ''), auth.uid());
  perform public.community_notify(d.created_by, 'merged', k.id, null);
  return v_id;
end;
$$;

create or replace function public.community_unmerge(p_merge bigint)
  returns void
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
declare
  m public.community_merges;
  v_tier text;
  s jsonb;
  x jsonb;
  k_id uuid;
  d_id uuid;
begin
  perform public.community_assert_writer();
  v_tier := public.community_effective_tier(auth.uid());
  select * into m from public.community_merges where id = p_merge and undone_at is null for update;
  if not found then raise exception 'community_edit_missing' using errcode = '22023'; end if;
  if v_tier not in ('trusted', 'moderator') and m.by_user <> auth.uid() then
    raise exception 'community_edit_tier' using errcode = '42501';
  end if;
  s := m.snapshot; k_id := m.keep_id; d_id := m.dup_id;
  if not exists (select 1 from public.community_persons where id = k_id and deleted_at is null)
     or not exists (select 1 from public.community_persons where id = d_id and merged_into = k_id) then
    raise exception 'community_unmerge_conflict' using errcode = '40001';
  end if;

  perform public.community_take_quota(1);

  update public.community_persons set deleted_at = null, deleted_by = null, merged_into = null, updated_at = now() where id = d_id;

  -- cha mẹ của bản bị gộp: nếu bản giữ ban đầu KHÔNG có vai đó thì liên kết đã được chuyển → chuyển lại; ngược lại đã bị bỏ → chèn lại
  for x in select * from jsonb_array_elements(s->'dup_parent_links') loop
    if (x->>'child_id')::uuid = d_id then
      if exists (select 1 from jsonb_array_elements(s->'keep_parent_links') y where y->>'role' = x->>'role') then
        insert into public.community_parent_links (child_id, parent_id, role, created_by, created_at)
        values (d_id, (x->>'parent_id')::uuid, x->>'role', (x->>'created_by')::uuid, (x->>'created_at')::timestamptz)
        on conflict do nothing;
      else
        update public.community_parent_links set child_id = d_id
         where child_id = k_id and role = x->>'role' and parent_id = (x->>'parent_id')::uuid;
      end if;
    else   -- bản bị gộp từng là cha / mẹ của người này
      update public.community_parent_links set parent_id = d_id
       where child_id = (x->>'child_id')::uuid and role = x->>'role' and parent_id = k_id;
    end if;
  end loop;
  -- vợ / chồng: bỏ các liên kết (keep, other) do gộp sinh ra rồi chèn lại bản gốc của bản bị gộp
  for x in select * from jsonb_array_elements(s->'dup_spouse_links') loop
    declare v_other uuid := case when (x->>'a_id')::uuid = d_id then (x->>'b_id')::uuid else (x->>'a_id')::uuid end;
    begin
      if v_other <> k_id
         and not exists (select 1 from jsonb_array_elements(s->'keep_spouse_links') y
                          where (y->>'a_id')::uuid = least(k_id, v_other) and (y->>'b_id')::uuid = greatest(k_id, v_other)) then
        delete from public.community_spouse_links where a_id = least(k_id, v_other) and b_id = greatest(k_id, v_other);
      end if;
      insert into public.community_spouse_links (a_id, b_id, created_by)
      values (least(d_id, v_other), greatest(d_id, v_other), (x->>'created_by')::uuid)
      on conflict do nothing;
    end;
  end loop;
  update public.community_comments set person_id = d_id
   where id in (select (jsonb_array_elements_text(s->'comments'))::bigint);
  -- trả các trường đã điền từ bản bị gộp (chỉ khi bản giữ chưa bị sửa lại)
  update public.community_persons p set
    birth_year = case when p.birth_year is not distinct from (s->'dup'->>'birth_year')::int
                       and (s->'keep'->>'birth_year') is null then null else p.birth_year end,
    death_year = case when p.death_year is not distinct from (s->'dup'->>'death_year')::int
                       and (s->'keep'->>'death_year') is null then null else p.death_year end,
    birth_place = case when p.birth_place is not distinct from (s->'dup'->>'birth_place')
                        and (s->'keep'->>'birth_place') is null then null else p.birth_place end,
    source = case when p.source is not distinct from (s->'dup'->>'source')
                   and (s->'keep'->>'source') is null then null else p.source end,
    updated_at = now()
   where p.id = k_id;

  update public.community_merges set undone_at = now(), undone_by = auth.uid() where id = p_merge;
  insert into public.community_edits (person_id, action, field, new_value, by_user)
  values (k_id, 'unmerge', null, jsonb_build_object('merge_id', p_merge, 'dup_name', s->'dup'->>'full_name'), auth.uid());
end;
$$;

-- ------------------------------------------------------------------ quyền gọi hàm

revoke all on function public.community_norm(text) from public, anon, authenticated;
revoke all on function public.community_is_ancestor(uuid, uuid) from public, anon, authenticated;
revoke all on function public.community_apply_link(text, uuid, uuid) from public, anon, authenticated;
revoke all on function public.community_suggest_duplicates(uuid, integer) from public, anon;
revoke all on function public.community_link_propose(text, uuid, uuid, text) from public, anon;
revoke all on function public.community_link_resolve(bigint, boolean) from public, anon;
revoke all on function public.community_link_proposals(integer) from public, anon;
revoke all on function public.community_merge(uuid, uuid, text) from public, anon;
revoke all on function public.community_unmerge(bigint) from public, anon;

grant execute on function public.community_suggest_duplicates(uuid, integer) to authenticated;
grant execute on function public.community_link_propose(text, uuid, uuid, text) to authenticated;
grant execute on function public.community_link_resolve(bigint, boolean) to authenticated;
grant execute on function public.community_link_proposals(integer) to authenticated;
grant execute on function public.community_merge(uuid, uuid, text) to authenticated;
grant execute on function public.community_unmerge(bigint) to authenticated;

-- ------------------------------------------------------------------ GỠ BỎ (chỉ chạy khi muốn bỏ P4; sao lưu trước)
-- drop function if exists public.community_unmerge(bigint);
-- drop function if exists public.community_merge(uuid, uuid, text);
-- drop function if exists public.community_link_proposals(integer);
-- drop function if exists public.community_link_resolve(bigint, boolean);
-- drop function if exists public.community_link_propose(text, uuid, uuid, text);
-- drop function if exists public.community_suggest_duplicates(uuid, integer);
-- drop function if exists public.community_apply_link(text, uuid, uuid);
-- drop function if exists public.community_is_ancestor(uuid, uuid);
-- drop index if exists public.community_persons_norm_idx, public.community_persons_merged_idx;
-- drop function if exists public.community_norm(text);
-- drop table if exists public.community_link_proposals, public.community_merges;
-- alter table public.community_persons drop column if exists merged_into;
-- (ràng buộc loại thông báo: áp lại bản P3)
