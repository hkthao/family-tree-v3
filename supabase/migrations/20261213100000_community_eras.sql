-- Đại gia phả: trục THỜI ĐẠI cho cây mặc định. Các nhánh độc lập (mỗi triều / dòng họ lịch sử đã đưa vào) được vẽ theo hàng thời gian
-- thay vì nằm chung hàng với Hùng Vương: hàm này trả, theo từng dòng họ nguồn (origin_clan_id), năm bắt đầu (lấy từ tên dòng họ,
-- ví dụ "Nhà Lý (1009–1225)"; "TCN" thì âm) và các người đầu nhánh của triều đó. Nhánh do thành viên tự thêm (không có dòng họ nguồn)
-- gộp vào một mục cuối "Nhánh của thành viên".
--
-- Chỉ ĐỌC; khách được gọi (cùng cơ chế giới hạn tần suất như các hàm xem khác). Người còn sống / bị ẩn đã được che bởi community_mask_of.
--
-- Rollback: drop function if exists public.community_eras(integer);

create or replace function public.community_eras(p_per integer default 12)
  returns jsonb
  language plpgsql
  volatile
  security definer
  set search_path = public, pg_temp
as $$
declare
  v_per integer := greatest(1, least(coalesce(p_per, 12), 40));
begin
  perform public.community_assert_viewer(3);

  return coalesce((
    with heads as (
      select p.*, public.community_mask_of(p) as mk
        from public.community_persons p
       where p.deleted_at is null
         and not exists (select 1 from public.community_parent_links l where l.child_id = p.id)
         -- vợ / chồng của người đã có cha mẹ không phải đầu nhánh
         and not exists (
           select 1 from public.community_spouse_links s
             join public.community_parent_links l2
               on l2.child_id = case when s.a_id = p.id then s.b_id else s.a_id end
            where s.a_id = p.id or s.b_id = p.id)
         -- tổ tiên của người gốc không phải nhánh độc lập
         and p.id not in (
           with recursive up(id) as (
             select m.value::uuid from public.community_meta m where m.key = 'root_person'
             union
             select l.parent_id from public.community_parent_links l join up on l.child_id = up.id)
           select id from up)
         and p.id <> coalesce((select m.value::uuid from public.community_meta m where m.key = 'root_person'), p.id)
         and p.id not in (select s.b_id from public.community_spouse_links s where s.a_id = (select m.value::uuid from public.community_meta m where m.key = 'root_person')
                          union select s.a_id from public.community_spouse_links s where s.b_id = (select m.value::uuid from public.community_meta m where m.key = 'root_person'))
         -- người thuộc dòng dõi thật của gốc (có cha mẹ nối tới gốc) đã bị loại vì có cha mẹ; còn lại là đầu nhánh độc lập
    ),
    ranked as (
      select h.*, c.name as clan_name,
             coalesce(h.origin_clan_id::text,
                      case when h.ext_key like 'hb.%' then 'hb' end,
                      'members') as gkey,
             case when h.origin_clan_id is not null and c.name ~ '\(\s*[0-9]+' then
                    (substring(c.name from '\(\s*([0-9]+)'))::int * case when c.name ilike '%TCN%' then -1 else 1 end
                  when h.origin_clan_id is null and h.ext_key like 'hb.%' then -2879
                  else null end as start_year,
             row_number() over (partition by coalesce(h.origin_clan_id::text, case when h.ext_key like 'hb.%' then 'hb' end, 'members')
                                order by h.birth_year nulls last, h.created_at, h.id) as rn,
             count(*) over (partition by coalesce(h.origin_clan_id::text, case when h.ext_key like 'hb.%' then 'hb' end, 'members')) as total
        from heads h left join public.clans c on c.id = h.origin_clan_id
    )
    select jsonb_agg(era order by (era->>'start_year')::int, era->>'name')
    from (
      select jsonb_build_object(
               'key', r.gkey,
               'clan_id', r.origin_clan_id,
               'name', case when r.gkey = 'hb' then 'Họ Hồng Bàng (truyền thuyết)'
                            when r.gkey = 'members' then 'Nhánh của thành viên'
                            else coalesce(max(r.clan_name), 'Dòng họ') end,
               'start_year', case when r.gkey = 'members' then 9999 else coalesce(max(r.start_year), 9998) end,
               'total', max(r.total),
               'heads', jsonb_agg(
                  case when r.mk is not null then
                    jsonb_build_object('id', r.id, 'full_name', case r.mk when 'living' then 'Người còn sống' else 'Nội dung đã ẩn' end,
                                       'gender', r.gender, 'birth_year', null, 'death_year', null, 'is_living', r.mk = 'living',
                                       'hidden', true, 'children_count', 0)
                  else
                    jsonb_build_object('id', r.id, 'full_name', r.full_name, 'gender', r.gender,
                                       'birth_year', r.birth_year, 'death_year', r.death_year, 'is_living', r.is_living,
                                       'hidden', r.hidden_at is not null,
                                       'children_count', (select count(*) from public.community_parent_links l where l.parent_id = r.id))
                  end order by r.rn)) as era
        from ranked r
       where r.rn <= v_per
       group by r.gkey, r.origin_clan_id
    ) e
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.community_eras(integer) from public;
grant execute on function public.community_eras(integer) to anon, authenticated;
notify pgrst, 'reload schema';
