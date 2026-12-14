-- Đại gia phả: nút "+N" trên thẻ triều mở được TẤT CẢ đầu nhánh (trước đây chỉ trả tối đa 12 nên phần còn lại và con cháu
-- của họ không xem được trên cây). Nâng trần lên 200 đầu nhánh mỗi triều và xếp nhánh đông con lên trước.
-- Giao diện vẫn chỉ vẽ 12 nhánh đầu cho tới khi người xem bấm mở.
-- Rollback: chạy lại 20261214150000_community_era_category.sql.

create or replace function public.community_eras(p_per integer default 12)
  returns jsonb
  language plpgsql
  volatile
  security definer
  set search_path = public, pg_temp
as $$
declare
  v_per integer := greatest(1, least(coalesce(p_per, 12), 200));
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
    -- Mốc thời gian của mỗi dòng họ nguồn, lấy thông tin CHI TIẾT NHẤT đang có: năm trong tên "(1009–1225)", rồi năm sinh sớm
    -- nhất trong thế kỷ khởi đầu, cuối cùng mới tới thế kỷ ghi trong tên "(thế kỷ XVII–XIX)".
    cl as (
      select c.id, c.name, c.historical_category::text as category,
             case when c.name ~ '\(\s*[0-9]+' then
                    (substring(c.name from '\(\s*([0-9]+)'))::int * case when c.name ilike '%TCN%' then -1 else 1 end end as name_start,
             case when c.name ~ '\(\s*[0-9]+[^0-9)]*[–-]\s*[0-9]+' then
                    (substring(c.name from '\(\s*[0-9]+[^0-9)]*[–-]\s*([0-9]+)'))::int * case when c.name ilike '%TCN%' then -1 else 1 end end as end_year,
             substring(c.name from 'thế kỷ ([IVX]+)') as roman,
             array_position(array['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','XIII','XIV','XV','XVI','XVII','XVIII','XIX','XX'],
                            substring(c.name from 'thế kỷ ([IVX]+)')) as century
        from public.clans c
       where c.id in (select h.origin_clan_id from heads h)
    ),
    dated as (
      select cl.*,
             (select min(x.birth_year) from public.community_persons x
               where cl.name_start is null and cl.century is not null and x.origin_clan_id = cl.id and x.deleted_at is null
                 and x.birth_year between (cl.century - 1) * 100 + 1 and cl.century * 100) as first_birth
        from cl
    ),
    ranked as (
      select h.*, c.name as clan_name, c.category, c.end_year,
             case when c.name_start is null and c.first_birth is null then c.roman end as century_label,
             coalesce(h.origin_clan_id::text,
                      case when h.ext_key like 'hb.%' then 'hb' end,
                      'members') as gkey,
             case when h.origin_clan_id is not null then coalesce(c.name_start, c.first_birth, (c.century - 1) * 100 + 1)
                  when h.ext_key like 'hb.%' then -2879
                  else null end as start_year,
             row_number() over (partition by coalesce(h.origin_clan_id::text, case when h.ext_key like 'hb.%' then 'hb' end, 'members')
                                -- nhánh đông con đứng trước, để phần hiện sẵn không toàn người chưa có con cháu
                                order by (select count(*) from public.community_parent_links l where l.parent_id = h.id) desc,
                                         h.birth_year nulls last, h.created_at, h.id) as rn,
             count(*) over (partition by coalesce(h.origin_clan_id::text, case when h.ext_key like 'hb.%' then 'hb' end, 'members')) as total
        from heads h left join dated c on c.id = h.origin_clan_id
    )
    select jsonb_agg(era order by (era->>'start_year')::int, era->>'name')
    from (
      select jsonb_build_object(
               'key', r.gkey,
               'clan_id', r.origin_clan_id,
               'category', max(r.category),
               'end_year', max(r.end_year),
               'century', max(r.century_label),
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
notify pgrst, 'reload schema';
