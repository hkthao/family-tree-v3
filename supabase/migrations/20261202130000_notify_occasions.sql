-- Nhắc việc Lịch dịp lễ (docs/plan-tet-2027.md › 5b): 20:00 giờ Việt Nam mỗi ngày, hàm `notify-occasions` đẩy web push
-- "Mai bạn có N việc dịp lễ" cho người được giao việc (hồ sơ gắn tài khoản qua clan_members.self_person_id) và còn bật nhận push.
-- Công tắc riêng của người dùng: profiles.notify_occasions (mặc định BẬT, chỉ có tác dụng khi đã bật thông báo đẩy).
alter table public.profiles
  add column if not exists notify_occasions boolean not null default true;

-- Cron: chỉ lên lịch khi pg_cron + pg_net có (như notify-events). Dùng chung GUC URL / token / apikey của notify-events.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron')
     and exists (select 1 from pg_extension where extname = 'pg_net') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'notify-occasions-daily';
    perform cron.schedule(
      'notify-occasions-daily',
      '0 13 * * *', -- 13:00 UTC = 20:00 Việt Nam
      $cron$
      select net.http_post(
        url := replace(current_setting('app.notify_events_url', true), 'notify-events', 'notify-occasions'),
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'X-Cron-Token', current_setting('app.notify_events_token', true),
          'apikey', coalesce(current_setting('app.notify_events_apikey', true), ''),
          'Authorization', 'Bearer ' || coalesce(current_setting('app.notify_events_apikey', true), '')
        ),
        body := '{}'::jsonb
      );
      $cron$
    );
  end if;
end$$;

notify pgrst, 'reload schema';
