// deno-lint-ignore-file
// Edge Function `calendar-api`: app Lịch Họ Việt đọc ngày giỗ, sinh nhật, sự kiện của MỘT dòng họ.
//
//   GET    Authorization: Bearer lht_…   → JSON
//   DELETE Authorization: Bearer lht_…   → tự thu hồi token (nút "Ngắt kết nối" trong app)
//
// verify_jwt=false: quyền đến từ token riêng (bảng calendar_app_tokens, chỉ lưu băm) và phải
// còn là thành viên. Token đi trong header, không nằm trên URL.

import { createClient } from "jsr:@supabase/supabase-js@2";
import { buildCalendarPayload, type ApiCustomEvent, type ApiPerson } from "../_shared/calendarApi.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const APP_BASE_URL = (Deno.env.get("APP_BASE_URL") ?? "https://dongho.thaohk.com").replace(/\/$/, "");
const TOKEN_RE = /^lht_[A-Za-z0-9_-]{40,64}$/;
const PAGE = 1000;

// Không dùng cookie nên mở cho mọi origin được.
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization",
  "Access-Control-Allow-Methods": "GET, DELETE, OPTIONS",
};

function reply(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

async function sha256Hex(s: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * PostgREST cắt ở 1000 dòng: đọc từng trang theo id lớn hơn mục cuối (xoá chen giữa không làm sót),
 * lỗi trang nào thì bỏ cả lần (không trả thiếu).
 */
async function all<T extends { id: string }>(page: (after: string) => PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  const out: T[] = [];
  let after = "00000000-0000-0000-0000-000000000000";
  for (;;) {
    const { data, error } = await page(after);
    if (error) throw new Error("read failed");
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < PAGE) return out;
    after = rows[rows.length - 1].id;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return reply(204);
  if (req.method !== "GET" && req.method !== "DELETE") return reply(405, { error: "method" });
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!TOKEN_RE.test(token)) return reply(401, { error: "token" });

  const sb = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  try {
    const { data: row, error } = await sb
      .from("calendar_app_tokens")
      .select("id, clan_id, user_id, expires_at, revoked_at")
      .eq("token_hash", await sha256Hex(token))
      .maybeSingle();
    if (error) throw new Error("read failed");
    if (!row || row.revoked_at || Date.parse(row.expires_at as string) < Date.now()) return reply(401, { error: "token" });

    if (req.method === "DELETE") {
      const done = await sb.from("calendar_app_tokens").update({ revoked_at: new Date().toISOString() }).eq("id", row.id);
      if (done.error) throw new Error("write failed");
      return reply(204);
    }

    const [member, profile, clan] = await Promise.all([
      sb.from("clan_members").select("role").eq("clan_id", row.clan_id).eq("user_id", row.user_id).maybeSingle(),
      sb.from("profiles").select("is_suspended").eq("id", row.user_id).maybeSingle(),
      sb.from("clans").select("id, name, generation_offset").eq("id", row.clan_id).maybeSingle(),
    ]);
    if (member.error || profile.error || clan.error) throw new Error("read failed");
    if (!member.data || !clan.data || profile.data?.is_suspended) return reply(403, { error: "member" });

    const [persons, branches, events] = await Promise.all([
      all<ApiPerson>((after) =>
        sb
          .from("persons")
          .select("id, full_name, generation, branch_id, is_living, birth_date, birth_date_precision, death_anniv_lunar_month, death_anniv_lunar_day, death_anniv_lunar_is_leap")
          .eq("clan_id", row.clan_id)
          .is("deleted_at", null)
          .gt("id", after)
          .order("id")
          .limit(PAGE),
      ),
      all<{ id: string; name: string }>((after) =>
        sb.from("branches").select("id, name").eq("clan_id", row.clan_id).is("deleted_at", null).gt("id", after).order("id").limit(PAGE),
      ),
      all<ApiCustomEvent>((after) =>
        sb
          .from("events")
          .select("id, title, date_solar, lunar_year, lunar_month, lunar_day, lunar_is_leap, is_yearly, created_at")
          .eq("clan_id", row.clan_id)
          .gt("id", after)
          .order("id")
          .limit(PAGE),
      ),
    ]);

    void sb
      .from("calendar_app_tokens")
      .update({ last_used_at: new Date().toISOString() })
      .eq("id", row.id)
      .then(() => {}, () => {});

    return reply(200, buildCalendarPayload({ clan: clan.data, role: member.data.role as string, persons, branches, events, appBaseUrl: APP_BASE_URL }));
  } catch {
    return reply(500, { error: "server" });
  }
});
