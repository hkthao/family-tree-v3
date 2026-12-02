/**
 * notify-occasions — nhắc việc Lịch dịp lễ qua web push (docs/plan-tet-2027.md › 5b).
 *
 * Chạy bằng cron 20:00 giờ Việt Nam (pg_cron → POST kèm X-Cron-Token). Với mỗi người dùng có hồ sơ gắn tài khoản
 * (clan_members.self_person_id) được giao việc chưa xong vào NGÀY MAI, gửi MỘT thông báo đẩy "Mai bạn có N việc dịp lễ"
 * (nếu họ bật thông báo đẩy và profiles.notify_occasions). Chống gửi trùng bằng notification_log (user, event_key, channel).
 * Không gửi thiết bị nào quá một lần mỗi ngày cho mỗi lịch. Body POST tuỳ chọn `{ "date": "yyyy-mm-dd" }` (ngày hiện tại theo giờ VN,
 * để chạy lại / thử) và `{ "dry": true }` (chỉ tính, không gửi, không ghi log).
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import webpush from "npm:web-push@3.6.7";

import { addDaysIso, buildPushPlans, vnToday, type DueItem } from "./plan.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CRON_TOKEN = Deno.env.get("CRON_TOKEN") ?? "";
const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY") ?? "";
const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY") ?? "";
const VAPID_SUBJECT = Deno.env.get("VAPID_SUBJECT") ?? "mailto:noreply@giapha.local";
const PUSH_READY = !!VAPID_PUBLIC_KEY && !!VAPID_PRIVATE_KEY;
if (PUSH_READY) webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-token",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (CRON_TOKEN && req.headers.get("X-Cron-Token") !== CRON_TOKEN) return json({ error: "forbidden" }, 403);

  let overrideDate: string | null = null;
  let dry = false;
  if (req.method === "POST") {
    try {
      const b = await req.json();
      if (typeof b?.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.date)) overrideDate = b.date;
      dry = b?.dry === true;
    } catch {
      /* body rỗng cũng được */
    }
  }
  const today = overrideDate ?? vnToday();
  const tomorrow = addDaysIso(today, 1);
  const appBase = Deno.env.get("APP_BASE_URL") ?? "https://giapha.app";

  const sb = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

  // Lịch có việc rơi vào ngày mai: anchor_date + offset = tomorrow ⇒ offset = tomorrow - anchor, nên lấy các lịch trong ±120 ngày.
  const { data: plans, error: pe } = await sb
    .from("occasion_plans")
    .select("id, clan_id, title, anchor_date")
    .gte("anchor_date", addDaysIso(tomorrow, -120))
    .lte("anchor_date", addDaysIso(tomorrow, 120));
  if (pe) return json({ error: pe.message }, 500);
  // deno-lint-ignore no-explicit-any
  const planRows = (plans ?? []) as any[];
  const dayMs = 86_400_000;
  const offsetFor = (anchor: string) => Math.round((Date.parse(`${tomorrow}T00:00:00Z`) - Date.parse(`${anchor}T00:00:00Z`)) / dayMs);

  const due: DueItem[] = [];
  for (const p of planRows) {
    const off = offsetFor(p.anchor_date);
    const { data: items } = await sb
      .from("occasion_items")
      .select("title, time_of_day, assignee_person_id")
      .eq("plan_id", p.id)
      .eq("offset_days", off)
      .eq("done", false)
      .not("assignee_person_id", "is", null);
    // deno-lint-ignore no-explicit-any
    const rows = (items ?? []) as any[];
    if (rows.length === 0) continue;
    const personIds = [...new Set(rows.map((r) => r.assignee_person_id as string))];
    const { data: members } = await sb
      .from("clan_members")
      .select("user_id, self_person_id")
      .eq("clan_id", p.clan_id)
      .in("self_person_id", personIds);
    // deno-lint-ignore no-explicit-any
    const userOf = new Map(((members ?? []) as any[]).map((m) => [m.self_person_id as string, m.user_id as string]));
    for (const r of rows) {
      const uid = userOf.get(r.assignee_person_id);
      if (uid) due.push({ planId: p.id, planTitle: p.title, clanId: p.clan_id, title: r.title, time: r.time_of_day, userId: uid });
    }
  }

  let plansOut = buildPushPlans(due, tomorrow, appBase);
  if (plansOut.length === 0) return json({ date: today, due: 0, sent: 0 });

  // Chỉ người bật push + notify_occasions.
  const userIds = [...new Set(plansOut.map((x) => x.userId))];
  const { data: profs } = await sb.from("profiles").select("id, notify_via_push, notify_occasions").in("id", userIds);
  // deno-lint-ignore no-explicit-any
  const enabled = new Set(((profs ?? []) as any[]).filter((p) => p.notify_via_push && p.notify_occasions !== false).map((p) => p.id as string));
  plansOut = plansOut.filter((x) => enabled.has(x.userId));

  // Bỏ cái đã gửi (khoá chống trùng).
  const { data: logs } = await sb
    .from("notification_log")
    .select("user_id, event_key")
    .eq("channel", "webpush")
    .in("event_key", plansOut.map((x) => x.eventKey));
  // deno-lint-ignore no-explicit-any
  const done = new Set(((logs ?? []) as any[]).map((l) => `${l.user_id}:${l.event_key}`));
  plansOut = plansOut.filter((x) => !done.has(`${x.userId}:${x.eventKey}`));

  if (dry || !PUSH_READY) return json({ date: today, dry: true, wouldSend: plansOut.length, pushReady: PUSH_READY, plans: plansOut.map((x) => ({ user: x.userId, key: x.eventKey, title: x.title })) });

  const { data: subRows } = await sb
    .from("push_subscriptions")
    .select("id, user_id, endpoint, p256dh, auth, failure_count")
    .in("user_id", plansOut.map((x) => x.userId));
  // deno-lint-ignore no-explicit-any
  const subs = (subRows ?? []) as any[];

  let sent = 0;
  let failed = 0;
  for (const pl of plansOut) {
    const mine = subs.filter((s) => s.user_id === pl.userId);
    let ok = false;
    for (const s of mine) {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify({ title: pl.title, body: pl.body, url: pl.url, tag: pl.eventKey }),
          { TTL: 12 * 3600 },
        );
        ok = true;
        await sb.from("push_subscriptions").update({ last_success_at: new Date().toISOString(), failure_count: 0 }).eq("id", s.id);
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await sb.from("push_subscriptions").delete().eq("id", s.id);
        else await sb.from("push_subscriptions").update({ failure_count: (s.failure_count ?? 0) + 1 }).eq("id", s.id);
      }
    }
    if (mine.length === 0) continue; // chưa có thiết bị: không ghi log để lần sau còn gửi được
    // Ghi log cả khi lỗi để không gửi lặp mỗi lần cron chạy lại trong ngày.
    await sb.from("notification_log").upsert(
      { clan_id: pl.clanId, user_id: pl.userId, event_key: pl.eventKey, channel: "webpush", status: ok ? "sent" : "failed", title: pl.title, body: pl.body, url: pl.url },
      { onConflict: "user_id,event_key,channel", ignoreDuplicates: true },
    );
    if (ok) sent++;
    else failed++;
  }
  return json({ date: today, due: due.length, sent, failed });
});
