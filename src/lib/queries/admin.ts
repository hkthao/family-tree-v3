import type { SupabaseClient } from "@supabase/supabase-js";

import { supabase as defaultClient } from "@/lib/supabase";
import type { Database } from "@/lib/database.types";

type Client = SupabaseClient<Database>;

export interface AdminProfileRow {
  id: string;
  display_name: string | null;
  is_platform_admin: boolean;
  is_suspended: boolean;
  max_clans: number;
  created_at: string;
  email: string | null; // resolved separately via get_profile_emails
}

export interface AdminClanRow {
  id: string;
  name: string;
  description: string | null;
  visibility: "private" | "public";
  max_persons: number;
  max_users: number;
  owner_id: string | null;
  data_version: number;
  created_at: string;
  updated_at: string;
  person_count: number;
}

/** Máy chủ chỉ trả tối đa 1000 dòng mỗi lần: đọc từng trang cho đến khi hết. */
const PAGE_SIZE = 1000;

/**
 * Đọc hết một bảng theo từng trang, đi tiếp từ `id` cuối (khoá chính có chỉ mục nên trang sau không chậm hơn trang đầu),
 * rồi mới xếp mới nhất lên trước.
 */
export async function fetchAllPages<T extends { id: string; created_at: string }>(
  page: (afterId: string | null, limit: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>,
): Promise<T[]> {
  const all: T[] = [];
  let after: string | null = null;
  for (;;) {
    const { data, error } = await page(after, PAGE_SIZE);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as T[];
    all.push(...rows);
    if (rows.length < PAGE_SIZE) return all.sort((a, b) => b.created_at.localeCompare(a.created_at));
    after = rows[rows.length - 1].id;
  }
}

/**
 * RLS already allows `is_platform_admin()` to SELECT every profile row.
 * Email is fetched via the get_profile_emails RPC and merged in.
 */
export async function listAllProfiles(
  client: Client = defaultClient,
): Promise<AdminProfileRow[]> {
  const profiles = await fetchAllPages<Omit<AdminProfileRow, "email">>((afterId, limit) => {
    const q = client
      .from("profiles")
      .select("id, display_name, is_platform_admin, is_suspended, max_clans, created_at")
      .order("id")
      .limit(limit);
    return afterId ? q.gt("id", afterId) : q;
  });
  if (profiles.length === 0) return [];

  const ids = profiles.map((p) => p.id);
  // Hàm trả bảng cũng bị cắt ở 1000 dòng nên hỏi email theo từng mẻ.
  const byId = new Map<string, string>();
  for (let i = 0; i < ids.length; i += PAGE_SIZE) {
    const { data: emails, error: emailErr } = await client.rpc("get_profile_emails", {
      user_ids: ids.slice(i, i + PAGE_SIZE),
    });
    if (emailErr) throw new Error(emailErr.message);
    for (const e of (emails as { id: string; email: string }[] | null) ?? []) byId.set(e.id, e.email);
  }
  return profiles.map((p) => ({ ...p, email: byId.get(p.id) ?? null }));
}

export async function listAllClans(
  client: Client = defaultClient,
): Promise<AdminClanRow[]> {
  return fetchAllPages<AdminClanRow>((afterId, limit) => {
    const q = client
      .from("clans")
      .select(
        "id, name, description, visibility, max_persons, max_users, owner_id, data_version, created_at, updated_at, person_count",
      )
      .order("id")
      .limit(limit);
    return afterId ? q.gt("id", afterId) : q;
  });
}

export interface ClanManager {
  user_id: string;
  name: string | null;
  email: string | null;
}

/** Người có vai trò quản trị của các dòng họ, gom theo dòng họ (một lượt cho cả trang đang xem). */
export async function listClanManagers(
  clanIds: string[],
  client: Client = defaultClient,
): Promise<Record<string, ClanManager[]>> {
  if (clanIds.length === 0) return {};
  const { data, error } = await client
    .from("clan_members")
    .select("clan_id, user_id")
    .eq("role", "admin")
    .in("clan_id", clanIds);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as { clan_id: string; user_id: string }[];
  const userIds = [...new Set(rows.map((r) => r.user_id))];
  if (userIds.length === 0) return {};
  const [profiles, emails] = await Promise.all([
    client.from("profiles").select("id, display_name").in("id", userIds),
    client.rpc("get_profile_emails", { user_ids: userIds }),
  ]);
  if (profiles.error) throw new Error(profiles.error.message);
  if (emails.error) throw new Error(emails.error.message);
  const nameById = new Map((profiles.data ?? []).map((p) => [p.id, p.display_name]));
  const emailById = new Map(
    (emails.data as { id: string; email: string }[] | null)?.map((e) => [e.id, e.email]) ?? [],
  );
  const out: Record<string, ClanManager[]> = {};
  for (const r of rows) {
    (out[r.clan_id] ??= []).push({
      user_id: r.user_id,
      name: nameById.get(r.user_id) ?? null,
      email: emailById.get(r.user_id) ?? null,
    });
  }
  return out;
}

/** List clan_members for a single user — used to show "what clans is X in". */
export async function listClansForUser(
  userId: string,
  client: Client = defaultClient,
): Promise<Array<{ clan_id: string; clan_name: string; role: string }>> {
  const { data, error } = await client
    .from("clan_members")
    .select("clan_id, role, clan:clans(name)")
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
  return (data ?? []).map(
    (r: { clan_id: string; role: string; clan: { name: string } | null }) => ({
      clan_id: r.clan_id,
      clan_name: r.clan?.name ?? "(?)",
      role: r.role,
    }),
  );
}

export async function updateProfileMaxClans(
  userId: string,
  maxClans: number,
  client: Client = defaultClient,
): Promise<void> {
  const { error } = await client
    .from("profiles")
    .update({ max_clans: maxClans })
    .eq("id", userId);
  if (error) throw new Error(error.message);
}

export async function updateClanLimits(
  clanId: string,
  limits: {
    max_persons?: number;
    max_users?: number;
  },
  client: Client = defaultClient,
): Promise<void> {
  const { error } = await client
    .from("clans")
    .update(limits)
    .eq("id", clanId);
  if (error) throw new Error(error.message);
}

/**
 * Call the admin-action Edge Function. Caller's JWT travels via Supabase's
 * auth header automatically when we go through `client.functions.invoke`.
 *
 * functions.invoke wraps non-2xx responses into a generic FunctionsHttpError
 * that hides the response body's `error` field — we re-read the body so
 * users see the precise reason (e.g. "Cannot perform this action on
 * yourself") instead of the opaque wrapper text.
 */
// ─── Platform-wide DB stats (Health tab) ────────────────────────────

export interface CronJobStatus {
  jobname: string;
  schedule: string;
  active: boolean;
  last_run: {
    status: string;
    start_time: string;
    end_time: string | null;
    return_message: string | null;
  } | null;
}

export interface FailedNotification {
  id: string;
  event_key: string;
  channel: "email" | "sms";
  sent_at: string;
  clan_id: string | null;
  clan_name: string | null;
  user_id: string | null;
  user_email: string | null;
}

export interface PlatformDbStats {
  rows: Record<string, number>;
  sizes_bytes: Record<string, number>;
  rates: {
    persons_24h?: number;
    persons_7d?: number;
    persons_30d?: number;
    clans_7d?: number;
    clans_30d?: number;
    users_7d?: number;
    users_30d?: number;
  };
  states: {
    contributions_pending: number;
    person_links_pending: number;
    share_links_active: number;
    notifications_failed_total: number;
    users_total: number;
    users_suspended: number;
  };
  cron: CronJobStatus[];
  recent_failed_notifications: FailedNotification[];
  generated_at: string;
}

/** Số người dùng hoạt động (chỉ số đếm, không danh tính) — xem migration user_activity_stats. */
export interface UserActivityStats {
  users_total: number;
  /** Chưa từng đăng nhập (tạo tài khoản nhưng không vào lại). */
  never_signed_in: number;
  /** Có hoạt động (truy cập / đăng nhập) trong mốc thời gian. */
  active_24h: number;
  active_7d: number;
  active_30d: number;
  /** Chỉ tính lần ĐĂNG NHẬP; thấp hơn hoạt động vì phiên được giữ. */
  signed_in_7d: number;
  signed_in_30d: number;
  /** Từng hoạt động nhưng đã quá 30 ngày không vào lại. */
  dormant_30d: number;
  members_total: number;
  members_active_30d: number;
  new_30d: number;
  /** Tài khoản mới 30 ngày qua có quay lại sau hơn 1 ngày. */
  new_30d_returned: number;
  suspended: number;
  member_visits_7d: number;
  member_visits_30d: number;
  share_visits_7d: number;
  share_visits_30d: number;
  generated_at: string;
}

export async function getUserActivityStats(
  client: Client = defaultClient,
): Promise<UserActivityStats> {
  const { data, error } = await client.rpc("get_user_activity_stats");
  if (error) throw new Error(error.message);
  return data as unknown as UserActivityStats;
}

export async function clearFailedNotification(
  notificationId: string,
  client: Client = defaultClient,
): Promise<void> {
  const { error } = await client.rpc("clear_failed_notification", {
    p_id: notificationId,
  });
  if (error) throw new Error(error.message);
}

export async function getPlatformDbStats(
  client: Client = defaultClient,
): Promise<PlatformDbStats> {
  const { data, error } = await client.rpc("get_platform_db_stats");
  if (error) throw new Error(error.message);
  return data as unknown as PlatformDbStats;
}

export async function adminAction(
  body: {
    action: "suspend" | "unsuspend" | "signout" | "grant_platform_admin" | "delete";
    target_user_id: string;
    grant?: boolean;
  },
  client: Client = defaultClient,
): Promise<void> {
  const { error } = await client.functions.invoke("admin-action", { body });
  if (!error) return;

  const ctx = (error as { context?: Response }).context;
  if (ctx instanceof Response) {
    try {
      const parsed = await ctx.json();
      if (parsed && typeof parsed.error === "string") {
        throw new Error(parsed.error);
      }
    } catch (e) {
      if (e instanceof Error && e.message) throw e;
    }
  }
  throw new Error(error.message);
}

/**
 * Hard-delete every person + family of a clan (keeps the clan, members
 * and settings). Platform-admin only, irreversible — UI must confirm.
 */
export async function wipeClanDirectory(
  clanId: string,
  client: Client = defaultClient,
): Promise<{ deleted_persons: number; deleted_families: number }> {
  const { data, error } = await client.rpc("admin_wipe_clan_directory", {
    p_clan_id: clanId,
  });
  if (error) throw new Error(error.message);
  return data as unknown as { deleted_persons: number; deleted_families: number };
}
