-- Sửa lỗi nhập Excel lớn bị "canceling statement due to statement timeout".
--
-- Bước cuối của nhập hàng loạt (điền vợ/chồng + tính lại đời) chạy sát ngưỡng
-- 8s của role authenticated: riêng tính đời cho 842 người / 17 đời mất ~2,8s,
-- trong đó ~75% là trigger audit chạy theo từng dòng cho mỗi lần cập nhật
-- `generation` (cột phái sinh, audit vốn đã bỏ qua nó). Bỏ qua audit trong
-- lúc tính (đặt app.skip_audit cục bộ trong giao dịch, trả lại giá trị cũ).
-- Thuật toán không đổi.
--
-- Rollback: áp lại bản trong 20260623010000_recompute_generation_union_join.sql

CREATE OR REPLACE FUNCTION public.recompute_generation_for_clan(target_clan uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  declare
    n_blood int;
    n_spouse int;
    loop_guard int := 0;
    v_prev_skip text := current_setting('app.skip_audit', true);
  begin
    -- Đổi `generation` không bao giờ vào audit_log (write_audit_log tự bỏ qua),
    -- nhưng trigger vẫn tốn ~4x thời gian so sánh JSON từng dòng. Bỏ qua hẳn
    -- trong lúc tính, rồi trả lại giá trị cũ.
    perform set_config('app.skip_audit', 'on', true);

    update public.persons
    set generation = case when is_root then 1 else null end
    where clan_id = target_clan;

    loop
      loop_guard := loop_guard + 1;
      exit when loop_guard > 80;

      -- Đời cha/mẹ đã biết cho từng family — hai join theo index, gộp
      -- bằng UNION ALL (tránh OR-join quét toàn bảng).
      with parent_gen as (
        select f.id as fid, ph.generation as gen
        from public.families f
        join public.persons ph
          on ph.id = f.husband_id
          and ph.clan_id = target_clan
          and ph.deleted_at is null
          and ph.generation is not null
        where f.clan_id = target_clan and f.deleted_at is null
        union all
        select f.id as fid, pw.generation as gen
        from public.families f
        join public.persons pw
          on pw.id = f.wife_id
          and pw.clan_id = target_clan
          and pw.deleted_at is null
          and pw.generation is not null
        where f.clan_id = target_clan and f.deleted_at is null
      ),
      cand as (
        select child.id as person_id, min(pg.gen) + 1 as gen
        from public.persons child
        join parent_gen pg on child.birth_family_id = pg.fid
        where child.clan_id = target_clan
          and child.deleted_at is null
          and not child.is_root
          and child.generation is null
        group by child.id
      )
      update public.persons p
      set generation = cand.gen
      from cand
      where p.id = cand.person_id;
      get diagnostics n_blood = row_count;

      -- Lan đời sang vợ/chồng (join theo id, không cần đổi).
      with src as (
        select
          case when ph.generation is null then ph.id else pw.id end as person_id,
          coalesce(ph.generation, pw.generation) as gen
        from public.families f
        join public.persons ph
          on ph.id = f.husband_id
          and ph.clan_id = target_clan
          and ph.deleted_at is null
        join public.persons pw
          on pw.id = f.wife_id
          and pw.clan_id = target_clan
          and pw.deleted_at is null
        where f.clan_id = target_clan
          and f.deleted_at is null
          and (ph.generation is null) <> (pw.generation is null)
      )
      update public.persons p
      set generation = src.gen
      from src
      where p.id = src.person_id
        and p.generation is null;
      get diagnostics n_spouse = row_count;

      exit when n_blood = 0 and n_spouse = 0;
    end loop;

    perform set_config('app.skip_audit', coalesce(v_prev_skip, ''), true);
  end;
  $function$;
