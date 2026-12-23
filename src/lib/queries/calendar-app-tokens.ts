import { supabase as defaultClient } from "@/lib/supabase";
import { sha256Hex } from "@/lib/queries/api-tokens";

type Client = typeof defaultClient;

export interface CalendarAppToken {
  id: string;
  created_at: string;
  last_used_at: string | null;
  expires_at: string;
}

/** Địa chỉ API mà app Lịch gọi. */
export function calendarApiUrl(base: string = import.meta.env.VITE_SUPABASE_URL ?? ""): string {
  return `${base.replace(/\/$/, "")}/functions/v1/calendar-api`;
}

function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return "lht_" + btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Tạo token mới cho một lần nối. Bản rõ chỉ trả về ở đây, máy chủ chỉ giữ băm. */
export async function createCalendarAppToken(clanId: string, userId: string, client: Client = defaultClient): Promise<string> {
  const token = randomToken();
  const { error } = await client
    .from("calendar_app_tokens")
    .insert({ clan_id: clanId, user_id: userId, token_hash: await sha256Hex(token) });
  if (error) throw new Error(error.message);
  return token;
}

export async function listCalendarAppTokens(clanId: string, userId: string, client: Client = defaultClient): Promise<CalendarAppToken[]> {
  const { data, error } = await client
    .from("calendar_app_tokens")
    .select("id, created_at, last_used_at, expires_at")
    .eq("clan_id", clanId)
    .eq("user_id", userId)
    .is("revoked_at", null)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function revokeCalendarAppToken(id: string, client: Client = defaultClient): Promise<void> {
  const { error } = await client
    .from("calendar_app_tokens")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(error.message);
}
