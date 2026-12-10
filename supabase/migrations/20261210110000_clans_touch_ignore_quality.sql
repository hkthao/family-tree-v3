-- Job chấm điểm chất lượng (refresh_clan_quality) chỉ ghi quality_*; trigger touch_updated_at cũ vẫn đặt
-- clans.updated_at = now() cho MỌI lần UPDATE nên mọi dòng họ bị "Cập nhật vừa xong". Từ giờ: nếu chỉ các cột
-- quality_* (hoặc không đổi gì) thay đổi thì giữ nguyên updated_at.
create or replace function public.clans_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  if (to_jsonb(new) - 'updated_at' - 'quality_score' - 'quality_detail' - 'quality_scored_at')
     is not distinct from
     (to_jsonb(old) - 'updated_at' - 'quality_score' - 'quality_detail' - 'quality_scored_at') then
    new.updated_at := old.updated_at;
  else
    new.updated_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists clans_touch_updated_at on public.clans;
create trigger clans_touch_updated_at
  before update on public.clans
  for each row execute function public.clans_touch_updated_at();
