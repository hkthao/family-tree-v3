/**
 * notify-events: scheduled cron that sends event reminders.
 *
 * For every enabled row in `event_subscriptions`, computes the upcoming
 * events (birthdays + ngày giỗ + custom events) in each subscription's
 * lookahead window. When today's date matches `event_date - lead_day`,
 * writes a `notification_log` row per event, then sends ONE digest email
 * per user; the row also gives idempotency (the partial unique index on
 * (user_id, event_key, channel) guarantees we never resend).
 *
 * Triggering:
 *   - Production: pg_cron schedules a daily HTTP call to this endpoint
 *     (see migration 2026MMDDHHMMSS_notify_cron.sql). Authentication
 *     is the X-Cron-Token header.
 *   - Manual / staging: POST with the same header + optional
 *     {"date": "yyyy-mm-dd"} body to simulate a different day.
 *   - Dry-run: omit SMTP_HOST/SMTP_PASS; the function still walks the
 *     data and writes "dry-run" rows to notification_log so you can
 *     verify the matcher without sending real emails.
 */

import { createClient } from "jsr:@supabase/supabase-js@2";
import { getLunarDate, getSolarDate } from "npm:@dqcai/vn-lunar@1.0.1";
import webpush from "npm:web-push@3.6.7";
import { SMTPClient } from "https://deno.land/x/denomailer@1.6.0/mod.ts";

import { canReceiveMail, encodeSubject } from "../_shared/mail.ts";
import {
  digestHtml,
  digestSubject,
  type ReminderLine,
} from "../_shared/reminderDigest.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CRON_TOKEN = Deno.env.get("CRON_TOKEN") ?? "";
// ─── SMTP (gửi mail trực tiếp, thay cho Resend HTTP API) ───────────
// Dùng chung cấu hình SMTP với GoTrue (smtp.resend.com hoặc SMTP nào
// khác). Thiếu SMTP_HOST/SMTP_PASS ⇒ dry-run: hàm vẫn chạy nhưng
// không gửi mail thật.
const SMTP_HOST = Deno.env.get("SMTP_HOST") ?? "";
const SMTP_PORT = Number(Deno.env.get("SMTP_PORT") ?? "465");
const SMTP_USER = Deno.env.get("SMTP_USER") ?? "";
const SMTP_PASS = Deno.env.get("SMTP_PASS") ?? "";
const MAIL_FROM =
  Deno.env.get("SMTP_FROM") ??
  (Deno.env.get("SMTP_SENDER_NAME") && Deno.env.get("SMTP_ADMIN_EMAIL")
    ? `${Deno.env.get("SMTP_SENDER_NAME")} <${Deno.env.get("SMTP_ADMIN_EMAIL")}>`
    : "Dòng Họ Việt <noreply@giapha.local>");
const APP_BASE_URL =
  Deno.env.get("APP_BASE_URL") ?? "https://giapha.app";
const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY") ?? "";
const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY") ?? "";
const VAPID_SUBJECT =
  Deno.env.get("VAPID_SUBJECT") ?? "mailto:noreply@giapha.local";

// Configure web-push once if VAPID env is set — when missing (dry-run /
// local dev without push), all push dispatch becomes a no-op.
const PUSH_READY = !!VAPID_PUBLIC_KEY && !!VAPID_PRIVATE_KEY;
if (PUSH_READY) {
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-cron-token",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    ...init,
    headers: {
      ...CORS,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
}

// ─── Shared matcher inlined (Edge runtime can't import from src/) ──

type SubChannel = "email" | "sms";
type SubEventType = "birthday" | "death_anniversary" | "custom" | "tomb_visit";
type UpcomingKind = "birthday" | "anniversary" | "custom" | "tomb_visit";

interface SubscriptionLite {
  id: string;
  user_id: string;
  clan_id: string;
  scope: "clan" | "branch" | "person";
  target_id: string | null;
  event_types: SubEventType[];
  channels: SubChannel[];
  lead_days: number[];
  is_enabled: boolean;
}

interface UpcomingEvent {
  key: string;
  kind: UpcomingKind;
  title: string;
  date: string;
  /** Dòng họ chứa sự kiện — BẮT BUỘC khớp clan_id của subscription, nếu
   *  không một subscription scope='clan' sẽ "bắt" cả sự kiện của họ khác. */
  clanId: string;
  personId?: string;
  branchId?: string | null;
}

interface FireItem {
  subscriptionId: string;
  userId: string;
  clanId: string;
  channel: SubChannel;
  kind: UpcomingKind;
  title: string;
  eventDate: string;
  leadDays: number;
  eventKey: string;
  personId?: string;
}

const KIND_TO_EVENT_TYPE: Record<UpcomingKind, SubEventType> = {
  birthday: "birthday",
  anniversary: "death_anniversary",
  custom: "custom",
  tomb_visit: "tomb_visit",
};

function daysBetween(fromIso: string, toIso: string): number {
  const f = new Date(fromIso + "T00:00:00Z").getTime();
  const t = new Date(toIso + "T00:00:00Z").getTime();
  return Math.round((t - f) / 86_400_000);
}

function computeFireList(
  today: string,
  subscriptions: SubscriptionLite[],
  events: UpcomingEvent[],
  alreadySent: Set<string>,
): FireItem[] {
  const out: FireItem[] = [];
  for (const sub of subscriptions) {
    if (!sub.is_enabled) continue;
    if (sub.channels.length === 0 || sub.lead_days.length === 0) continue;

    for (const evt of events) {
      // `events` (upcoming) là danh sách phẳng gộp MỌI dòng họ trong batch.
      // Bắt buộc sự kiện phải thuộc đúng dòng họ của subscription — nếu
      // thiếu kiểm tra này, một subscription scope='clan' sẽ nhận email
      // cho người ở dòng họ khác (vd Giỗ "Lê Thị Miên" của họ Lê Ngọc bị
      // gửi cho người theo dõi họ Huỳnh).
      if (evt.clanId !== sub.clan_id) continue;

      if (sub.scope === "clan") {
        if (sub.target_id !== null) continue;
      } else if (sub.scope === "person") {
        if (sub.target_id !== evt.personId) continue;
      } else if (sub.scope === "branch") {
        if (!evt.branchId || sub.target_id !== evt.branchId) continue;
      }

      const eventType = KIND_TO_EVENT_TYPE[evt.kind];
      if (!sub.event_types.includes(eventType)) continue;

      const lead = daysBetween(today, evt.date);
      if (lead < 0) continue;
      if (!sub.lead_days.includes(lead)) continue;

      const sourceId =
        evt.personId ?? evt.key.split(":")[1] ?? evt.key;
      const eventKey = `${evt.kind}:${sourceId}:${evt.date}:lead${lead}`;

      for (const channel of sub.channels) {
        const dedup = `${sub.user_id}:${eventKey}:${channel}`;
        if (alreadySent.has(dedup)) continue;
        out.push({
          subscriptionId: sub.id,
          userId: sub.user_id,
          clanId: sub.clan_id,
          channel,
          kind: evt.kind,
          title: evt.title,
          eventDate: evt.date,
          leadDays: lead,
          eventKey,
          personId: evt.personId,
        });
        alreadySent.add(dedup);
      }
    }
  }
  return out;
}

// ─── Event computation (also inlined for Edge runtime) ─────────────

/**
 * Given a recurring lunar (month, day) and a target solar year, return
 * the ISO yyyy-mm-dd this anniversary falls on in that solar year.
 * Lunar new year happens late Jan / early Feb, so a single lunar
 * (month, day) can map to two adjacent solar calendar years — try
 * Y-1, Y, Y+1 and pick the result that lands in `solarYear`.
 */
function lunarAnniversaryInSolarYear(
  month: number,
  day: number,
  isLeap: boolean,
  solarYear: number,
): string | null {
  for (const y of [solarYear - 1, solarYear, solarYear + 1]) {
    const sol = getSolarDate(day, month, y, isLeap);
    if (sol && sol.year === solarYear) {
      const pad = (n: number) => String(n).padStart(2, "0");
      return `${solarYear}-${pad(sol.month)}-${pad(sol.day)}`;
    }
  }
  return null;
}

function nextOccurrenceOfMonthDay(
  month: number,
  day: number,
  today: Date,
): string | null {
  if (!month || !day) return null;
  let year = today.getFullYear();
  const tryDate = (y: number) => new Date(y, month - 1, day);
  let cand = tryDate(year);
  if (cand.getMonth() !== month - 1 || cand.getDate() !== day) return null;
  if (cand < new Date(today.getFullYear(), today.getMonth(), today.getDate())) {
    year++;
    cand = tryDate(year);
    if (cand.getMonth() !== month - 1 || cand.getDate() !== day) return null;
  }
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

// ─── Email rendering ───────────────────────────────────────────────

/**
 * Nội dung cho CHUÔNG trong app — cùng câu chữ với email.
 *
 * Cùng câu chữ là cố ý: người dùng đọc mail xong mở app, thấy y hệt thì
 * biết đó là một việc, không phải hai. Khác chữ là họ tưởng bị nhắc hai
 * lần.
 */
function inboxPayload(item: FireItem): {
  title: string;
  body: string;
  url: string;
} {
  const when =
    item.leadDays === 0
      ? "Hôm nay"
      : item.leadDays === 1
        ? "Ngày mai"
        : `Còn ${item.leadDays} ngày`;
  return {
    title: `${when}: ${item.title}`,
    body: `Ngày ${item.eventDate}.`,
    // Trang Sự kiện của đúng dòng họ đó — bấm vào là tới nơi cần tới,
    // không phải trang chủ rồi tự đi tìm.
    url: `/clans/${item.clanId}/events`,
  };
}

// Mở kết nối SMTP mới cho mỗi email rồi đóng — không giữ trạng thái,
// tránh rò kết nối giữa các lần gọi (lượng mail/ngày nhỏ nên chi phí
// bắt tay TLS không đáng kể).
async function sendMail(
  to: string,
  subject: string,
  html: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!canReceiveMail(to)) return { ok: false, error: "no-mailbox (tài khoản Zalo)" };
  if (!SMTP_HOST || !SMTP_PASS) {
    return { ok: false, error: "no-smtp (dry-run)" };
  }
  const client = new SMTPClient({
    connection: {
      hostname: SMTP_HOST,
      port: SMTP_PORT,
      tls: SMTP_PORT === 465, // 465 = TLS ngầm; 587 = STARTTLS
      auth: { username: SMTP_USER, password: SMTP_PASS },
    },
  });
  try {
    // Mã hoá sẵn tiêu đề: denomailer nhét cả tiêu đề tiếng Việt vào một
    // encoded-word quá dài, Gmail bỏ cuộc và in ra chuỗi thô. Xem
    // _shared/mail.ts.
    await client.send({
      from: MAIL_FROM,
      to,
      subject: encodeSubject(subject),
      html,
      content: "auto",
    });
    return { ok: true };
  } catch (e) {
    return {
      ok: false,
      error: `smtp: ${e instanceof Error ? e.message : String(e)}`,
    };
  } finally {
    try {
      await client.close();
    } catch {
      /* đóng lỗi thì bỏ qua */
    }
  }
}

function kindLabel(kind: UpcomingKind): string {
  return kind === "birthday"
    ? "Sinh nhật"
    : kind === "anniversary"
      ? "Ngày giỗ"
      : kind === "tomb_visit"
        ? "Tảo mộ / Chạp họ"
        : "Sự kiện";
}

// ─── Gom theo người nhận rồi gửi MỘT thư ──────────────────────────

/** Một lời nhắc chờ gửi: một dòng log (kèm chuông) + một mục trong thư. */
interface Pending {
  userId: string;
  clanId: string;
  eventKey: string;
  channel: string;
  inbox: { title: string; body: string; url: string };
  line: ReminderLine;
}

/**
 * Ghi log TRƯỚC khi gửi, chỉ gửi những mục mình ghi được.
 *
 * Hàm có thể bị gọi hai lần cùng lúc (hai lịch chạy trùng giờ); đọc log rồi
 * mới gửi thì cả hai lượt đều gửi. Unique index (user_id, event_key, channel)
 * phân xử: mỗi mục chỉ một lượt giành được.
 */
async function claim(
  supabase: ReturnType<typeof createClient>,
  items: Pending[],
): Promise<{ claimed: Pending[]; error?: string }> {
  if (items.length === 0) return { claimed: [] };
  const { data, error } = await supabase
    .from("notification_log")
    .upsert(
      items.map((i) => ({
        user_id: i.userId,
        clan_id: i.clanId,
        event_key: i.eventKey,
        channel: i.channel,
        status: "sent",
        ...i.inbox,
      })),
      { onConflict: "user_id,event_key,channel", ignoreDuplicates: true },
    )
    .select("user_id, event_key, channel");
  if (error) return { claimed: [], error: error.message };
  const mine = new Set(
    (data ?? []).map((r) => `${r.user_id}:${r.event_key}:${r.channel}`),
  );
  return {
    claimed: items.filter((i) => mine.has(`${i.userId}:${i.eventKey}:${i.channel}`)),
  };
}

/**
 * Gửi mỗi người một thư. Mục đã vào chuông kể cả khi gửi mail HỎNG — mail
 * hỏng mới là lúc người dùng cần cái chuông nhất.
 */
async function dispatchEmailDigests(
  supabase: ReturnType<typeof createClient>,
  pending: Pending[],
): Promise<{ sent: number; failed: number; errors: string[] }> {
  const byUser = new Map<string, Pending[]>();
  for (const p of pending) {
    const list = byUser.get(p.userId);
    if (list) list.push(p);
    else byUser.set(p.userId, [p]);
  }

  let sent = 0;
  let failed = 0;
  const errors: string[] = [];

  for (const [userId, items] of byUser) {
    const { claimed, error } = await claim(supabase, items);
    if (error) errors.push(error);
    if (claimed.length === 0) continue;

    const { data: u } = await supabase.auth.admin.getUserById(userId);
    const to = u?.user?.email;
    const emailItems = claimed.filter((c) => c.channel === "email");
    let result: { ok: boolean; error?: string } = { ok: false };
    if (to && emailItems.length > 0) {
      const lines = emailItems.map((c) => c.line);
      result = await sendMail(to, digestSubject(lines), digestHtml(lines));
    }

    // SMS chưa nối — ghi là hỏng, như trước.
    const lost = claimed.filter((c) => c.channel !== "email" || !result.ok);
    // Theo từng kênh: gộp chung hai danh sách `in` sẽ đụng nhầm cặp
    // (sự kiện, kênh) của lượt khác.
    for (const channel of new Set(lost.map((c) => c.channel))) {
      await supabase
        .from("notification_log")
        .update({ status: "failed" })
        .eq("user_id", userId)
        .eq("channel", channel)
        .in("event_key", lost.filter((c) => c.channel === channel).map((c) => c.eventKey));
    }

    if (result.ok) sent++;
    if (lost.length > 0) failed++;
    if (result.error) errors.push(result.error);
  }
  return { sent, failed, errors };
}

// ─── Main handler ──────────────────────────────────────────────────

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });

  if (CRON_TOKEN && req.headers.get("X-Cron-Token") !== CRON_TOKEN) {
    return json({ error: "forbidden" }, { status: 403 });
  }

  const supabase = createClient(SUPABASE_URL, SERVICE_KEY, {
    auth: { persistSession: false },
  });

  // Optional override date so operators can replay a specific day.
  let overrideDate: string | null = null;
  if (req.method === "POST") {
    try {
      const body = await req.json();
      if (typeof body?.date === "string") overrideDate = body.date;
    } catch {
      /* empty body is fine */
    }
  }
  const today = overrideDate ?? new Date().toISOString().slice(0, 10);
  const todayDate = new Date(today + "T00:00:00Z");
  const lookaheadDays = 30;

  // 1) Pull every enabled subscription
  const { data: subs, error: subErr } = await supabase
    .from("event_subscriptions")
    .select(
      "id, user_id, clan_id, scope, target_id, event_types, channels, lead_days, is_enabled",
    )
    .eq("is_enabled", true);
  if (subErr) return json({ error: subErr.message }, { status: 500 });

  const subscriptions = (subs ?? []) as SubscriptionLite[];
  // Don't short-circuit when subscriptions is empty — the monthly-
  // lunar reminder runs from a separate per-user flag and needs to
  // fire even when nobody has any event_subscriptions configured.
  // The downstream computeFireList just returns [] in that case.

  // 2) Pull the relevant clans' data. Gồm clan có subscription + clan có thành
  //    viên đã "nhận mình là ai trong cây" (self_person_id) — cần cho auto-nhắc
  //    giỗ theo hậu duệ (không phụ thuộc opt-in).
  const { data: selfMembers } = await supabase
    .from("clan_members")
    .select("clan_id")
    .not("self_person_id", "is", null);
  const clanIds = [
    ...new Set([
      ...subscriptions.map((s) => s.clan_id),
      ...((selfMembers ?? []) as { clan_id: string }[]).map((m) => m.clan_id),
    ]),
  ];

  const [clansRes, personsRes, eventsRes, profilesRes, familiesRes] =
    await Promise.all([
      supabase.from("clans").select("id, name").in("id", clanIds),
      supabase
        .from("persons")
        .select(
          "id, clan_id, full_name, is_living, birth_date, birth_date_precision, branch_id, birth_family_id, death_anniv_lunar_month, death_anniv_lunar_day, death_anniv_lunar_is_leap, generation",
        )
        .in("clan_id", clanIds)
        .is("deleted_at", null),
      supabase
        .from("events")
        .select(
          "id, clan_id, title, event_type, date_solar, lunar_year, lunar_month, lunar_day, lunar_is_leap, is_yearly, related_person_id",
        )
        .in("clan_id", clanIds),
      supabase
        .from("profiles")
        .select("id, display_name")
        .in("id", [...new Set(subscriptions.map((s) => s.user_id))]),
      supabase
        .from("families")
        .select("id, husband_id, wife_id")
        .in("clan_id", clanIds)
        .is("deleted_at", null),
    ]);
  if (clansRes.error) return json({ error: clansRes.error.message }, { status: 500 });
  if (personsRes.error) return json({ error: personsRes.error.message }, { status: 500 });
  if (eventsRes.error) return json({ error: eventsRes.error.message }, { status: 500 });
  if (profilesRes.error) return json({ error: profilesRes.error.message }, { status: 500 });
  if (familiesRes.error) return json({ error: familiesRes.error.message }, { status: 500 });

  const clanName = new Map(
    (clansRes.data ?? []).map((c) => [c.id as string, c.name as string]),
  );
  const persons = personsRes.data ?? [];
  const events = eventsRes.data ?? [];
  const families = familiesRes.data ?? [];
  const personBranch = new Map<string, string | null>();
  for (const p of persons) personBranch.set(p.id as string, (p.branch_id as string | null) ?? null);

  // 3) Compute upcoming events per clan (we just need a flat list — the
  //    matcher's scope/target filter will drop irrelevant ones).
  const upcoming: UpcomingEvent[] = [];

  for (const p of persons) {
    // Birthdays (living persons only)
    // Chỉ ghi năm/tháng thì birth_date mang ngày giữ chỗ "-01-01" — bỏ qua,
    // kẻo nhắc "sinh nhật" mùng 1 tháng 1 (cùng luật src/lib/upcomingEvents).
    if (p.is_living && p.birth_date && (!p.birth_date_precision || p.birth_date_precision === "day")) {
      const [, m, d] = p.birth_date.split("-").map(Number);
      const next = nextOccurrenceOfMonthDay(m, d, todayDate);
      if (next) {
        const days = daysBetween(today, next);
        if (days >= 0 && days <= lookaheadDays) {
          upcoming.push({
            key: `birthday:${p.id}:${next}`,
            kind: "birthday",
            title: `Sinh nhật ${p.full_name}`,
            date: next,
            clanId: p.clan_id as string,
            personId: p.id,
            branchId: (p.branch_id as string | null) ?? null,
          });
        }
      }
    }
    // Ngày giỗ for deceased with lunar anniversary recorded. The lunar
    // (month, day) can fall in this or next calendar year depending on
    // when Tết lands; try both and keep the first match in the lookahead.
    if (
      !p.is_living &&
      p.death_anniv_lunar_month &&
      p.death_anniv_lunar_day
    ) {
      const candidateYears = [
        todayDate.getUTCFullYear(),
        todayDate.getUTCFullYear() + 1,
      ];
      for (const yr of candidateYears) {
        const iso = lunarAnniversaryInSolarYear(
          p.death_anniv_lunar_month,
          p.death_anniv_lunar_day,
          !!p.death_anniv_lunar_is_leap,
          yr,
        );
        if (!iso) continue;
        const days = daysBetween(today, iso);
        if (days < 0 || days > lookaheadDays) continue;
        upcoming.push({
          key: `anniversary:${p.id}:${iso}`,
          kind: "anniversary",
          title: `Giỗ ${p.full_name}`,
          date: iso,
          clanId: p.clan_id as string,
          personId: p.id,
          branchId: (p.branch_id as string | null) ?? null,
        });
        break; // first matching solar year is enough
      }
    }
  }

  // Custom + tảo-mộ/chạp-họ events from the events table. tomb_visit
  // events get their own kind so reminders are labelled "Tảo mộ / Chạp
  // họ" and followed as a separate subscription type.
  for (const ev of events) {
    const evKind: UpcomingKind =
      ev.event_type === "tomb_visit" ? "tomb_visit" : "custom";
    const branchId = ev.related_person_id
      ? (personBranch.get(ev.related_person_id as string) ?? null)
      : null;
    // Solar
    if (ev.date_solar) {
      const iso = ev.is_yearly
        ? nextOccurrenceOfMonthDay(
            Number(ev.date_solar.slice(5, 7)),
            Number(ev.date_solar.slice(8, 10)),
            todayDate,
          )
        : ev.date_solar;
      if (!iso) continue;
      const days = daysBetween(today, iso);
      if (days < 0 || days > lookaheadDays) continue;
      upcoming.push({
        key: `${evKind}:${ev.id}:${iso}`,
        kind: evKind,
        title: ev.title,
        date: iso,
        clanId: ev.clan_id as string,
        personId: ev.related_person_id ?? undefined,
        branchId,
      });
      continue;
    }
    // Lunar (e.g. chạp họ mùng 10 tháng Chạp). Falls in this or next
    // calendar year depending on Tết — try both, keep first in range.
    if (ev.lunar_month && ev.lunar_day) {
      const candidateYears = ev.is_yearly
        ? [todayDate.getUTCFullYear(), todayDate.getUTCFullYear() + 1]
        : ev.lunar_year
          ? [ev.lunar_year]
          : [];
      for (const yr of candidateYears) {
        const iso = lunarAnniversaryInSolarYear(
          ev.lunar_month,
          ev.lunar_day,
          !!ev.lunar_is_leap,
          yr,
        );
        if (!iso) continue;
        const days = daysBetween(today, iso);
        if (days < 0 || days > lookaheadDays) continue;
        upcoming.push({
          key: `${evKind}:${ev.id}:${iso}`,
          kind: evKind,
          title: ev.title,
          date: iso,
          clanId: ev.clan_id as string,
          personId: ev.related_person_id ?? undefined,
          branchId,
        });
        break;
      }
    }
  }

  // 4) Load existing notification_log rows so the matcher can dedupe.
  const { data: logRows, error: logErr } = await supabase
    .from("notification_log")
    .select("user_id, event_key, channel")
    .gte("sent_at", todayDate.toISOString());
  if (logErr) return json({ error: logErr.message }, { status: 500 });
  const alreadySent = new Set(
    (logRows ?? []).map(
      (r) => `${r.user_id}:${r.event_key}:${r.channel}`,
    ),
  );

  // 5) Match, rồi gửi mỗi người MỘT thư gộp mọi việc trong ngày.
  const fires = computeFireList(today, subscriptions, upcoming, alreadySent);
  const pending: Pending[] = fires.map((f) => ({
    userId: f.userId,
    clanId: f.clanId,
    eventKey: f.eventKey,
    channel: f.channel,
    inbox: inboxPayload(f),
    line: {
      title: f.title,
      kindLabel: kindLabel(f.kind),
      date: f.eventDate,
      leadDays: f.leadDays,
      clanName: clanName.get(f.clanId),
    },
  }));

  // ── Mùng 1 / Rằm reminders ──────────────────────────────────────
  // Independent of event_subscriptions: a per-user toggle on the
  // profiles row. Fires on lunar day 1 (mùng 1) and lunar day 15
  // (rằm) for every user who opted in. Reuses the notification_log
  // dedupe via a single event_key per date. Đi chung thư với sự kiện.
  const monthlyResult = await collectMonthlyLunar({
    supabase,
    today,
    todayDate,
    alreadySent,
  });
  pending.push(...monthlyResult.pending);

  const mail = await dispatchEmailDigests(supabase, pending);
  let sent = mail.sent;
  let failed = mail.failed;
  const errors: string[] = [...monthlyResult.errors, ...mail.errors];

  // Nhắc giỗ theo QUAN HỆ: push tự động cho hậu duệ người mất (ngoài opt-in).
  const autoDescendantPush = PUSH_READY
    ? await computeDescendantAnniversaryPush({
        supabase,
        today,
        upcoming,
        persons: persons as Array<{ id: string; birth_family_id: string | null }>,
        families: families as Array<{
          id: string;
          husband_id: string | null;
          wife_id: string | null;
        }>,
      })
    : [];

  // ── Web Push fan-out (rides along email fires) ───────────────────
  // For every email fire and the monthly-lunar event of the day, if
  // the user has notify_via_push enabled we also push to all their
  // browser subscriptions. Dedupe via notification_log channel='webpush'.
  const pushResult = await dispatchWebPush({
    supabase,
    fires,
    monthlyKey: monthlyResult.monthlyEventKey,
    monthlyOccasion: monthlyResult.monthlyOccasion,
    monthlyLunarMonth: monthlyResult.monthlyLunarMonth,
    alreadySent,
    clanName,
    extraPush: autoDescendantPush,
  });
  sent += pushResult.sent;
  failed += pushResult.failed;
  for (const e of pushResult.errors) errors.push(e);

  return json({
    today,
    processed: pending.length,
    sent,
    failed,
    pushSent: pushResult.sent,
    pushFailed: pushResult.failed,
    errors: errors.slice(0, 5),
    dryRun: !SMTP_PASS,
    pushReady: PUSH_READY,
  });
});

// ─── Mùng 1 / Rằm dispatch helper ─────────────────────────────────

async function collectMonthlyLunar(opts: {
  supabase: ReturnType<typeof createClient>;
  today: string;
  todayDate: Date;
  alreadySent: Set<string>;
}): Promise<{
  pending: Pending[];
  errors: string[];
  /** When non-null, today is mùng 1 or rằm — these expose the event
   *  metadata so the web-push dispatcher can fan out a parallel push. */
  monthlyEventKey: string | null;
  monthlyOccasion: string | null;
  monthlyLunarMonth: number | null;
}> {
  const { supabase, today, todayDate, alreadySent } = opts;
  // Compute today's lunar day to decide whether this is mùng 1 or rằm.
  const lunar = getLunarDate(
    todayDate.getUTCDate(),
    todayDate.getUTCMonth() + 1,
    todayDate.getUTCFullYear(),
  );
  const isMung1 = lunar.day === 1;
  const isRam = lunar.day === 15;
  if (!isMung1 && !isRam) {
    return {
      pending: [],
      errors: [],
      monthlyEventKey: null,
      monthlyOccasion: null,
      monthlyLunarMonth: null,
    };
  }
  const eventKey = `monthly_lunar:${today}`;
  const occasion = isMung1 ? "Mùng 1" : "Rằm";
  const lunarMonth = lunar.month;

  // Opted-in profiles. Skip suspended accounts.
  const { data: profiles, error: profErr } = await supabase
    .from("profiles")
    .select("id, display_name")
    .eq("notify_monthly_lunar", true)
    .eq("is_suspended", false);
  if (profErr) {
    return {
      pending: [],
      errors: [profErr.message],
      monthlyEventKey: eventKey,
      monthlyOccasion: occasion,
      monthlyLunarMonth: lunarMonth,
    };
  }
  const recipientIds = (profiles ?? []).map(
    (p: { id: string }) => p.id,
  );
  if (recipientIds.length === 0) {
    return {
      pending: [],
      errors: [],
      monthlyEventKey: eventKey,
      monthlyOccasion: occasion,
      monthlyLunarMonth: lunarMonth,
    };
  }

  // Pick a sentinel clan_id per recipient — notification_log.clan_id
  // is NOT NULL, but this reminder isn't clan-specific. Use whichever
  // clan the user is a member of (any one will do).
  const { data: memberRows } = await supabase
    .from("clan_members")
    .select("user_id, clan_id")
    .in("user_id", recipientIds);
  const firstClanByUser = new Map<string, string>();
  for (const m of memberRows ?? []) {
    const r = m as { user_id: string; clan_id: string };
    if (!firstClanByUser.has(r.user_id)) {
      firstClanByUser.set(r.user_id, r.clan_id);
    }
  }

  const pending: Pending[] = [];
  for (const uid of recipientIds) {
    if (alreadySent.has(`${uid}:${eventKey}:email`)) continue;
    const clanId = firstClanByUser.get(uid);
    if (!clanId) continue; // orphan user with no clan membership
    pending.push({
      userId: uid,
      clanId,
      eventKey,
      channel: "email",
      inbox: {
        title: `${occasion} tháng ${lunarMonth} âm lịch`,
        body: "Nhắc thắp hương cho tổ tiên.",
        url: `/clans/${clanId}/today`,
      },
      line: {
        title: `${occasion} tháng ${lunarMonth} âm lịch — thắp hương tổ tiên`,
        kindLabel: occasion,
        date: today,
        leadDays: 0,
      },
    });
  }
  return {
    pending,
    errors: [],
    monthlyEventKey: eventKey,
    monthlyOccasion: occasion,
    monthlyLunarMonth: lunarMonth,
  };
}

// ─── Web Push dispatch ─────────────────────────────────────────────
//
// Runs AFTER email dispatch. For every (userId, eventKey) that was just
// fired via email, plus the monthly-lunar event when active, also fan
// out a web push to each of the user's registered push_subscriptions —
// IF the user has flipped `notify_via_push` on.
//
// Concurrency: chunks of 50 via Promise.allSettled to keep wall-clock
// bounded for clans with hundreds of subscribers. Per-sub errors are
// captured and either delete the row (410/404 = gone) or bump
// failure_count (other errors).

interface PushFire {
  userId: string;
  eventKey: string;
  title: string;
  body: string;
  url: string;
  tag: string;
}

interface SubRow {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  failure_count: number;
}

const PUSH_CHUNK = 50;
const FAILURE_THRESHOLD = 5;

// Nhắc GIỖ theo QUAN HỆ: tự động push cho HẬU DUỆ của người mất (không cần tự
// đăng ký), vào các mốc trước giỗ. Chỉ push (kênh device đã opt-in) — không gửi
// email không mời để tránh spam. Người dùng phải đã "nhận mình là ai trong cây"
// (clan_members.self_person_id) và bật push (profiles.notify_via_push).
const AUTO_DESCENDANT_LEAD_DAYS = [3, 0];

/**
 * Với mỗi giỗ (người mất P) rơi đúng mốc nhắc, tìm các user là HẬU DUỆ của P
 * (self_person_id ∈ hậu duệ P, qua SQL _person_descendants) → tạo push candidate.
 * eventKey trùng định dạng của computeFireList để dedupe với opt-in sẵn có.
 */
async function computeDescendantAnniversaryPush(opts: {
  supabase: ReturnType<typeof createClient>;
  today: string;
  upcoming: UpcomingEvent[];
  persons: Array<{ id: string; birth_family_id: string | null }>;
  families: Array<{ id: string; husband_id: string | null; wife_id: string | null }>;
}): Promise<Array<PushFire & { clanId: string }>> {
  const { supabase, today, upcoming, persons, families } = opts;
  const firing = upcoming.filter(
    (e) =>
      e.kind === "anniversary" &&
      e.personId &&
      AUTO_DESCENDANT_LEAD_DAYS.includes(daysBetween(today, e.date)),
  );
  if (firing.length === 0) return [];

  // Đồ thị cha→con để tính hậu duệ (BFS), tính bằng JS — không cần RPC.
  const childrenByFamily = new Map<string, string[]>();
  for (const p of persons) {
    if (!p.birth_family_id) continue;
    const a = childrenByFamily.get(p.birth_family_id);
    if (a) a.push(p.id);
    else childrenByFamily.set(p.birth_family_id, [p.id]);
  }
  const familiesByParent = new Map<string, string[]>();
  for (const f of families) {
    for (const pid of [f.husband_id, f.wife_id]) {
      if (!pid) continue;
      const a = familiesByParent.get(pid);
      if (a) a.push(f.id);
      else familiesByParent.set(pid, [f.id]);
    }
  }
  const descendantsOf = (root: string): Set<string> => {
    const seen = new Set<string>([root]);
    const q = [root];
    while (q.length) {
      const cur = q.shift() as string;
      for (const fid of familiesByParent.get(cur) ?? []) {
        for (const cid of childrenByFamily.get(fid) ?? []) {
          if (!seen.has(cid)) {
            seen.add(cid);
            q.push(cid);
          }
        }
      }
    }
    return seen;
  };

  // (clan:person) → user_ids đã "nhận mình là người đó".
  const { data: members } = await supabase
    .from("clan_members")
    .select("user_id, clan_id, self_person_id")
    .not("self_person_id", "is", null);
  const usersByClanPerson = new Map<string, string[]>();
  for (const m of (members ?? []) as {
    user_id: string;
    clan_id: string;
    self_person_id: string;
  }[]) {
    const k = `${m.clan_id}:${m.self_person_id}`;
    const a = usersByClanPerson.get(k);
    if (a) a.push(m.user_id);
    else usersByClanPerson.set(k, [m.user_id]);
  }

  const raw: Array<PushFire & { clanId: string }> = [];
  const needUsers = new Set<string>();
  for (const evt of firing) {
    const lead = daysBetween(today, evt.date);
    const eventKey = `${evt.kind}:${evt.personId}:${evt.date}:lead${lead}`;
    const when = lead === 0 ? "Hôm nay" : `Còn ${lead} ngày`;
    for (const d of descendantsOf(evt.personId as string)) {
      const users = usersByClanPerson.get(`${evt.clanId}:${d}`);
      if (!users) continue;
      for (const uid of users) {
        needUsers.add(uid);
        raw.push({
          userId: uid,
          clanId: evt.clanId,
          eventKey,
          title: `${when}: ${evt.title}`,
          body: "Giỗ tổ tiên của bạn — chuẩn bị thắp hương, sửa soạn.",
          url: `${APP_BASE_URL}/clans/${evt.clanId}/people/${evt.personId}`,
          tag: eventKey,
        });
      }
    }
  }
  if (raw.length === 0) return [];

  // Bỏ tài khoản bị khoá.
  const { data: profs } = await supabase
    .from("profiles")
    .select("id")
    .in("id", [...needUsers])
    .eq("is_suspended", false);
  const active = new Set(((profs ?? []) as { id: string }[]).map((p) => p.id));
  return raw.filter((r) => active.has(r.userId));
}

async function dispatchWebPush(opts: {
  supabase: ReturnType<typeof createClient>;
  fires: FireItem[];
  monthlyKey: string | null;
  monthlyOccasion: string | null;
  monthlyLunarMonth: number | null;
  alreadySent: Set<string>;
  clanName: Map<string, string>;
  /** Push bổ sung (nhắc giỗ cho hậu duệ) — kèm clanId để ghi log. */
  extraPush?: Array<PushFire & { clanId: string }>;
}): Promise<{ sent: number; failed: number; errors: string[] }> {
  const {
    supabase,
    fires,
    monthlyKey,
    monthlyOccasion,
    monthlyLunarMonth,
    alreadySent,
    clanName,
    extraPush = [],
  } = opts;

  if (!PUSH_READY) {
    return { sent: 0, failed: 0, errors: [] };
  }

  // Collect candidate (userId, eventKey) pairs from email fires +
  // the monthly-lunar event.
  const candidates: PushFire[] = [];
  for (const f of fires) {
    if (f.channel !== "email") continue;
    candidates.push({
      userId: f.userId,
      eventKey: f.eventKey,
      title: buildPushTitle(f),
      body: buildPushBody(f, clanName.get(f.clanId) ?? ""),
      url: f.personId
        ? `${APP_BASE_URL}/clans/${f.clanId}/people/${f.personId}`
        : `${APP_BASE_URL}/clans/${f.clanId}/today`,
      tag: f.eventKey,
    });
  }

  if (monthlyKey && monthlyOccasion && monthlyLunarMonth) {
    const { data: monthlyProfiles } = await supabase
      .from("profiles")
      .select("id")
      .eq("notify_monthly_lunar", true)
      .eq("is_suspended", false);
    for (const p of monthlyProfiles ?? []) {
      candidates.push({
        userId: (p as { id: string }).id,
        eventKey: monthlyKey,
        title: `${monthlyOccasion} tháng ${monthlyLunarMonth} âm`,
        body: "Đừng quên thắp hương lên bàn thờ tổ tiên hôm nay.",
        url: `${APP_BASE_URL}/`,
        tag: monthlyKey,
      });
    }
  }

  // Push bổ sung: nhắc giỗ cho hậu duệ (kèm clanId).
  for (const c of extraPush) candidates.push(c);

  // Dedupe trùng (user, eventKey) giữa các nguồn (email-fire vs hậu duệ).
  const seenCand = new Set<string>();
  const deduped = candidates.filter((c) => {
    const k = `${c.userId}:${c.eventKey}`;
    if (seenCand.has(k)) return false;
    seenCand.add(k);
    return true;
  });

  if (deduped.length === 0) {
    return { sent: 0, failed: 0, errors: [] };
  }

  // Filter to users with notify_via_push = true.
  const userIds = [...new Set(deduped.map((c) => c.userId))];
  const { data: profileRows, error: profErr } = await supabase
    .from("profiles")
    .select("id, notify_via_push, is_suspended")
    .in("id", userIds);
  if (profErr) return { sent: 0, failed: 0, errors: [profErr.message] };

  const enabled = new Set<string>();
  for (const r of profileRows ?? []) {
    const row = r as {
      id: string;
      notify_via_push: boolean;
      is_suspended: boolean;
    };
    if (row.notify_via_push && !row.is_suspended) enabled.add(row.id);
  }

  // Dedupe vs notification_log (same Set used by email dispatch — channel
  // 'webpush' rows are already loaded from today's log range).
  const pending = deduped.filter((c) => {
    if (!enabled.has(c.userId)) return false;
    return !alreadySent.has(`${c.userId}:${c.eventKey}:webpush`);
  });

  if (pending.length === 0) return { sent: 0, failed: 0, errors: [] };

  // Load all subs for the targeted users in one query.
  const targetUserIds = [...new Set(pending.map((c) => c.userId))];
  const { data: subRows, error: subErr } = await supabase
    .from("push_subscriptions")
    .select("id, user_id, endpoint, p256dh, auth, failure_count")
    .in("user_id", targetUserIds);
  if (subErr) return { sent: 0, failed: 0, errors: [subErr.message] };

  const subsByUser = new Map<string, SubRow[]>();
  for (const s of (subRows ?? []) as SubRow[]) {
    const list = subsByUser.get(s.user_id) ?? [];
    list.push(s);
    subsByUser.set(s.user_id, list);
  }

  let sent = 0;
  let failed = 0;
  const errors: string[] = [];

  // Reserve notification_log rows up front (one per fire) to keep the
  // dispatcher idempotent across cron re-runs. ON CONFLICT DO NOTHING
  // makes the insert a no-op when the same (user, event, channel)
  // already landed earlier today.
  const reservations = pending.map((p) => ({
    user_id: p.userId,
    // Pick a sentinel clan_id later if it's a monthly_lunar event with
    // no person attached. For event fires we already have a clan_id
    // via the original FireItem — look it up.
    event_key: p.eventKey,
    channel: "webpush",
  }));

  // Fan out by-user so multi-device delivery uses the same payload.
  for (let i = 0; i < pending.length; i += PUSH_CHUNK) {
    const chunk = pending.slice(i, i + PUSH_CHUNK);
    const tasks = chunk.flatMap((c) => {
      const subs = subsByUser.get(c.userId) ?? [];
      return subs.map((s) =>
        sendOnePush(s, c).then(
          async (result) => {
            if (result.ok) {
              await supabase
                .from("push_subscriptions")
                .update({
                  last_success_at: new Date().toISOString(),
                  failure_count: 0,
                })
                .eq("id", s.id);
              sent++;
            } else if (result.kind === "gone") {
              await supabase.from("push_subscriptions").delete().eq("id", s.id);
              failed++;
            } else {
              const nextCount = s.failure_count + 1;
              if (nextCount >= FAILURE_THRESHOLD) {
                await supabase.from("push_subscriptions").delete().eq("id", s.id);
              } else {
                await supabase
                  .from("push_subscriptions")
                  .update({ failure_count: nextCount })
                  .eq("id", s.id);
              }
              failed++;
              if (result.error) errors.push(result.error);
            }
          },
        ),
      );
    });
    await Promise.allSettled(tasks);
  }

  // After dispatch attempts (some subs may have been deleted), log
  // ONE notification_log row per (user, event, webpush) regardless of
  // multi-device fan-out — the dedupe key is per-user not per-sub.
  // Use service-role bulk insert with ON CONFLICT DO NOTHING via raw
  // .upsert() on the unique index.
  // We need a clan_id for the log row; for event fires take it from
  // FireItem, for monthly use the user's first clan.
  const fireClanByUserEvent = new Map<string, string>();
  for (const f of fires) {
    fireClanByUserEvent.set(`${f.userId}:${f.eventKey}`, f.clanId);
  }
  // Push hậu duệ cũng mang clanId → ghi log đúng dòng họ.
  for (const c of extraPush) {
    fireClanByUserEvent.set(`${c.userId}:${c.eventKey}`, c.clanId);
  }
  let firstClanByUser: Map<string, string> = new Map();
  if (monthlyKey) {
    const monthlyUsers = pending
      .filter((c) => c.eventKey === monthlyKey)
      .map((c) => c.userId);
    if (monthlyUsers.length > 0) {
      const { data: memberRows } = await supabase
        .from("clan_members")
        .select("user_id, clan_id")
        .in("user_id", monthlyUsers);
      for (const m of memberRows ?? []) {
        const r = m as { user_id: string; clan_id: string };
        if (!firstClanByUser.has(r.user_id)) {
          firstClanByUser.set(r.user_id, r.clan_id);
        }
      }
    }
  }

  for (const r of reservations) {
    const clanId =
      fireClanByUserEvent.get(`${r.user_id}:${r.event_key}`) ??
      firstClanByUser.get(r.user_id);
    if (!clanId) continue;
    await supabase.from("notification_log").upsert(
      {
        user_id: r.user_id,
        clan_id: clanId,
        event_key: r.event_key,
        channel: r.channel,
        status: "sent",
      },
      {
        onConflict: "user_id,event_key,channel",
        ignoreDuplicates: true,
      },
    );
  }

  return { sent, failed, errors };
}

function buildPushTitle(f: FireItem): string {
  const when =
    f.leadDays === 0 ? "Hôm nay" : f.leadDays === 1 ? "Ngày mai" : `${f.leadDays} ngày nữa`;
  return `${when}: ${f.title}`;
}

function buildPushBody(f: FireItem, clanName: string): string {
  const kind =
    f.kind === "birthday"
      ? "Sinh nhật"
      : f.kind === "anniversary"
        ? "Ngày giỗ"
        : f.kind === "tomb_visit"
          ? "Tảo mộ / Chạp họ"
          : "Sự kiện";
  return clanName ? `${kind} · ${clanName}` : kind;
}

type PushResult =
  | { ok: true }
  | { ok: false; kind: "gone" | "transient"; error?: string };

async function sendOnePush(sub: SubRow, fire: PushFire): Promise<PushResult> {
  try {
    const payload = JSON.stringify({
      title: fire.title,
      body: fire.body,
      url: fire.url,
      tag: fire.tag,
    });
    await webpush.sendNotification(
      {
        endpoint: sub.endpoint,
        keys: { p256dh: sub.p256dh, auth: sub.auth },
      },
      payload,
      { TTL: 24 * 60 * 60 },
    );
    return { ok: true };
  } catch (e: unknown) {
    const err = e as { statusCode?: number; message?: string };
    if (err.statusCode === 404 || err.statusCode === 410) {
      return { ok: false, kind: "gone" };
    }
    return {
      ok: false,
      kind: "transient",
      error: `push ${err.statusCode ?? "?"}: ${err.message ?? String(e)}`,
    };
  }
}
