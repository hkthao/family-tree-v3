-- Xoá người hàng loạt (trang Danh bạ): trước đây là persons.delete().in("id", ids) từ trình duyệt nên chọn vài nghìn người thì địa chỉ truy vấn quá
-- dài / quá thời gian, và không báo trước hậu quả. Hai hàm mới (chạy bằng quyền người gọi nên vẫn qua RLS + kiểm tra quyền sửa dòng họ):
--  * preview_delete_persons : đếm hậu quả TRƯỚC khi xoá (người còn lại mất cha mẹ trên cây, có xoá Thuỷ tổ không…).
--  * delete_persons_bulk    : xoá mềm một lô (trình duyệt gọi từng lô vài trăm người để hiện tiến độ), cùng trigger / nhật ký như xoá lẻ nên
--    vẫn Hoàn tác được từ Nhật ký. Gia đình mồ côi sau đó do job purge-orphan-families dọn (sau 30 ngày để Hoàn tác còn đủ).

create or replace function public.preview_delete_persons(p_clan uuid, p_ids uuid[])
returns jsonb
language plpgsql
stable
set search_path = public, pg_temp
as $$
declare
  result jsonb;
begin
  if not public.can_edit_clan(p_clan) then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  with sel as (
    select p.id, p.is_root
      from public.persons p
     where p.clan_id = p_clan and p.deleted_at is null and p.id = any (p_ids)
  ),
  -- Người KHÔNG bị xoá mà mọi người cha/mẹ ghi trong gia đình sinh ra họ đều nằm trong danh sách xoá → mất cha mẹ trên cây.
  orphaned as (
    select c.id, f.husband_id, f.wife_id
      from public.persons c
      join public.families f on f.id = c.birth_family_id and f.deleted_at is null
     where c.clan_id = p_clan and c.deleted_at is null
       and c.id <> all (p_ids)
       and (f.husband_id is not null or f.wife_id is not null)
       and (f.husband_id is null or f.husband_id = any (p_ids))
       and (f.wife_id is null or f.wife_id = any (p_ids))
  )
  select jsonb_build_object(
    'total',            (select count(*) from sel),
    'includes_root',    coalesce((select bool_or(is_root) from sel), false),
    'orphaned_children', (select count(*) from orphaned),
    'parents_with_children_left',
        (select count(distinct x) from (
           select husband_id as x from orphaned where husband_id is not null
           union all
           select wife_id from orphaned where wife_id is not null) q)
  ) into result;
  return result;
end;
$$;

create or replace function public.delete_persons_bulk(p_clan uuid, p_ids uuid[])
returns integer
language plpgsql
set search_path = public, pg_temp
as $$
declare
  n integer;
begin
  if not public.can_edit_clan(p_clan) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if coalesce(array_length(p_ids, 1), 0) > 2000 then
    raise exception 'tối đa 2000 người mỗi lô' using errcode = '22023';
  end if;
  -- Đếm trước: trigger xoá mềm trả NULL nên DELETE luôn báo 0 dòng (ở cả bản xoá cũ, số "đã xoá" hiện sai).
  select count(*) into n from public.persons where clan_id = p_clan and deleted_at is null and id = any (p_ids);
  -- DELETE đi qua trigger xoá mềm + nhật ký như xoá lẻ (Hoàn tác từ Nhật ký vẫn dùng được).
  delete from public.persons where clan_id = p_clan and deleted_at is null and id = any (p_ids);
  return n;
end;
$$;

revoke all on function public.preview_delete_persons(uuid, uuid[]) from public, anon;
revoke all on function public.delete_persons_bulk(uuid, uuid[]) from public, anon;
grant execute on function public.preview_delete_persons(uuid, uuid[]) to authenticated;
grant execute on function public.delete_persons_bulk(uuid, uuid[]) to authenticated;
