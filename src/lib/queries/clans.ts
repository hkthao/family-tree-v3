import { msg } from "@lingui/core/macro";
import { lazyMessages } from "@/lib/i18n/lazy";
import type { SupabaseClient } from "@supabase/supabase-js";

import { supabase as defaultClient } from "@/lib/supabase";
import type { Database } from "@/lib/database.types";
import { unaccent } from "@/lib/unaccent";

type Client = SupabaseClient<Database>;

export interface ClanSummary {
  id: string;
  name: string;
  description: string | null;
  visibility: "private" | "public";
  max_persons: number;
  max_users: number;
  owner_id: string | null;
  person_count: number;
  /** Offset hiển thị đời (0 mặc định; 1 = Thủy tổ là Đời 0). */
  generation_offset: number;
  /** ISO timestamp — ngày tạo dòng họ. */
  created_at: string;
  /** ISO timestamp — lần cập nhật gần nhất (cây hoặc cài đặt thay đổi). */
  updated_at: string;
  /** null on community-list rows where the caller is not a member. */
  role: "admin" | "editor" | "viewer" | null;
}

export type ClanSizeBucket = "tiny" | "small" | "medium" | "large";

/**
 * Inclusive size ranges for the community filter. Single source of truth
 * so the UI label and the query predicate can't drift.
 */
export const CLAN_SIZE_BUCKETS: Record<
  ClanSizeBucket,
  { label: string; min: number; max: number | null }
> = lazyMessages({
  tiny: { label: msg`Mới khởi tạo (<5)`, min: 0, max: 4 },
  small: { label: msg`Nhỏ (5–19)`, min: 5, max: 19 },
  medium: { label: msg`Vừa (20–49)`, min: 20, max: 49 },
  large: { label: msg`Lớn (≥50)`, min: 50, max: null },
}) as unknown as Record<
  ClanSizeBucket,
  { label: string; min: number; max: number | null }
>;

export type ClanSort = "quality" | "members" | "name" | "newest" | "updated";

export type ClanVisibilityFilter = "public" | "private";

export const CLAN_SORT_LABEL: Record<ClanSort, string> = lazyMessages({
  quality: msg`Chất lượng hồ sơ (cao → thấp)`,
  members: msg`Số thành viên (nhiều → ít)`,
  name: msg`Tên (A → Z)`,
  newest: msg`Mới tạo`,
  updated: msg`Cập nhật gần đây`,
}) as unknown as Record<ClanSort, string>;

export interface ListClansParams {
  page: number; // 1-based
  pageSize: number;
  search?: string;
  sizeBucket?: ClanSizeBucket | null;
  /** Tiêu chí sắp xếp; mặc định theo điểm chất lượng hồ sơ (cao → thấp). */
  sort?: ClanSort;
  /** Lọc theo chế độ hiển thị; bỏ trống = tất cả. */
  visibility?: ClanVisibilityFilter | null;
}

/** Cột + chiều sắp xếp theo tiêu chí. */
function sortColumn(sort: ClanSort | undefined): {
  col: string;
  ascending: boolean;
} {
  switch (sort) {
    case "name":
      return { col: "name_unaccent", ascending: true };
    case "newest":
      return { col: "created_at", ascending: false };
    case "updated":
      return { col: "updated_at", ascending: false };
    case "members":
      return { col: "person_count", ascending: false };
    case "quality":
    default:
      return { col: "quality_score", ascending: false };
  }
}

export interface ListClansResult {
  rows: ClanSummary[];
  total: number;
  page: number;
  pageSize: number;
}

const COLS =
  "id, name, description, visibility, max_persons, max_users, owner_id, person_count, generation_offset, created_at, updated_at";

async function isPlatformAdmin(
  userId: string,
  client: Client,
): Promise<boolean> {
  const { data, error } = await client
    .from("profiles")
    .select("is_platform_admin")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return !!data?.is_platform_admin;
}

/**
 * "Của tôi" — clans where the caller has an explicit clan_members row.
 *
 * Platform admin behaves the same: their "Của tôi" is whatever they
 * actually own/joined, NOT every clan in the system. They use the
 * "Cộng đồng" tab to browse the rest.
 */
export async function listMyClans(
  userId: string,
  params: ListClansParams,
  client: Client = defaultClient,
): Promise<ListClansResult> {
  const from = (params.page - 1) * params.pageSize;
  const to = from + params.pageSize - 1;

  // Lấy clan_id + vai trò của caller. Query clans TRỰC TIẾP (thay vì embed
  // qua clan_members) để sắp xếp được theo cột của clans (person_count…) +
  // phân trang phía server.
  const { data: mem, error: memErr } = await client
    .from("clan_members")
    .select("clan_id, role")
    .eq("user_id", userId);
  if (memErr) throw new Error(memErr.message);
  const ids = (mem ?? []).map((m) => m.clan_id);
  const roleById = new Map(
    (mem ?? []).map((m) => [m.clan_id, m.role as ClanSummary["role"]]),
  );
  if (ids.length === 0) {
    return { rows: [], total: 0, page: params.page, pageSize: params.pageSize };
  }

  const sort = sortColumn(params.sort);
  let q = client
    .from("clans")
    .select(COLS, { count: "exact" })
    .in("id", ids)
    // Gia phả lịch sử (do quản trị viên dựng) có tab riêng; không để chúng lấn át danh sách dòng họ của chính người dùng.
    .neq("kind", "historical")
    .order(sort.col, { ascending: sort.ascending })
    .order("person_count", { ascending: false })
    .order("name_unaccent", { ascending: true })
    .order("id", { ascending: true })
    .range(from, to);

  if (params.visibility) q = q.eq("visibility", params.visibility);

  if (params.search?.trim()) {
    q = q.ilike("name_unaccent", `%${unaccent(params.search)}%`);
  }

  const { data, error, count } = await q;
  if (error) throw new Error(error.message);

  const rows = (data ?? []).map((c) => ({
    ...(c as Omit<ClanSummary, "role">),
    role: roleById.get((c as { id: string }).id) ?? null,
  }));
  return {
    rows,
    total: count ?? 0,
    page: params.page,
    pageSize: params.pageSize,
  };
}

/**
 * "Cộng đồng" — public clans the caller can SEE but isn't a member of.
 * Plus every clan when the caller is a platform admin (they can see
 * private clans too).
 */
export async function listCommunityClans(
  userId: string,
  params: ListClansParams,
  client: Client = defaultClient,
): Promise<ListClansResult> {
  const from = (params.page - 1) * params.pageSize;
  const to = from + params.pageSize - 1;
  const pa = await isPlatformAdmin(userId, client);

  // Get the ids the caller is already a member of so we can subtract them.
  const { data: mem, error: memErr } = await client
    .from("clan_members")
    .select("clan_id")
    .eq("user_id", userId);
  if (memErr) throw new Error(memErr.message);
  const memberIds = (mem ?? []).map((r) => r.clan_id);

  const sort = sortColumn(params.sort);
  let q = client
    .from("clans")
    .select(COLS, { count: "exact" })
    .order(sort.col, { ascending: sort.ascending })
    .order("person_count", { ascending: false })
    .order("name_unaccent", { ascending: true })
    .order("id", { ascending: true })
    .range(from, to);

  // Platform admin sees every non-member clan (public + private).
  // Everyone else sees only public non-member clans.
  if (!pa) q = q.eq("visibility", "public");
  else if (params.visibility) q = q.eq("visibility", params.visibility);
  // Dòng họ lịch sử có mục riêng ("Gia phả lịch sử"), không vào bảng xếp hạng.
  q = q.eq("kind", "family");

  if (memberIds.length > 0) {
    q = q.not("id", "in", `(${memberIds.join(",")})`);
  }

  if (params.search?.trim()) {
    const needle = `%${unaccent(params.search)}%`;
    q = q.ilike("name_unaccent", needle);
  }

  if (params.sizeBucket && Object.prototype.hasOwnProperty.call(CLAN_SIZE_BUCKETS, params.sizeBucket)) {
    const b = CLAN_SIZE_BUCKETS[params.sizeBucket];
    q = q.gte("person_count", b.min);
    if (b.max !== null) q = q.lte("person_count", b.max);
  }

  const { data, error, count } = await q;
  if (error) throw new Error(error.message);
  return {
    rows: (data ?? []).map((c) => ({
      ...(c as Omit<ClanSummary, "role">),
      role: null,
    })),
    total: count ?? 0,
    page: params.page,
    pageSize: params.pageSize,
  };
}

/** Số liệu xếp hạng/huy hiệu chất lượng theo dòng họ (batch). */
export interface ClanLeaderboardStat {
  max_generation: number | null;
  persons_total: number;
  persons_with_birth: number;
  persons_30d: number;
}

/**
 * Gom số liệu (số đời, % có năm sinh, tăng trưởng 30 ngày) cho một loạt
 * dòng họ trong 1 round-trip — dùng cho huy hiệu chất lượng ở danh sách.
 * RPC security-definer chỉ trả số liệu tổng hợp cho họ caller được xem.
 */
export async function getClansLeaderboardStats(
  clanIds: string[],
  client: Client = defaultClient,
): Promise<Map<string, ClanLeaderboardStat>> {
  const out = new Map<string, ClanLeaderboardStat>();
  if (clanIds.length === 0) return out;
  const { data, error } = await client.rpc("get_clans_leaderboard_stats", {
    p_clan_ids: clanIds,
  });
  if (error) throw new Error(error.message);
  for (const r of data ?? []) {
    out.set(r.clan_id, {
      max_generation: r.max_generation,
      persons_total: r.persons_total,
      persons_with_birth: r.persons_with_birth,
      persons_30d: r.persons_30d,
    });
  }
  return out;
}

/** Một dòng họ đối tác đã kết thông gia. */
export interface InlawLinkedClan {
  clan_id: string;
  clan_name: string;
}

/**
 * Các dòng họ đã kết thông gia (person_links confirmed) cho một loạt clan —
 * 1 round-trip. Trả Map<clanId, danh sách dòng họ đối tác (distinct)>.
 */
export async function getClansInlawLinks(
  clanIds: string[],
  client: Client = defaultClient,
): Promise<Map<string, InlawLinkedClan[]>> {
  const out = new Map<string, InlawLinkedClan[]>();
  if (clanIds.length === 0) return out;
  const { data, error } = await client.rpc("get_clans_inlaw_links", {
    p_clan_ids: clanIds,
  });
  if (error) throw new Error(error.message);
  for (const r of data ?? []) {
    const arr = out.get(r.clan_id) ?? [];
    arr.push({ clan_id: r.linked_clan_id, clan_name: r.linked_clan_name });
    out.set(r.clan_id, arr);
  }
  return out;
}

export interface CreateClanInput {
  name: string;
  description?: string;
  visibility?: "private" | "public";
  avatar_frame?: string | null;
  /** 1 = Thủy tổ là Đời 0. */
  generation_offset?: number;
  hide_photos_in_share?: boolean;
  display_death_details?: boolean;
  display_living_full_dob?: boolean;
  tree_default_depth?: number;
  share_show_living?: boolean;
  public_show_tree?: boolean;
}

export async function createClan(
  input: CreateClanInput,
  ownerId: string,
  client: Client = defaultClient,
): Promise<{ id: string }> {
  const { data, error } = await client
    .from("clans")
    .insert({
      name: input.name,
      description: input.description ?? null,
      visibility: input.visibility ?? "private",
      owner_id: ownerId,
      ...(input.avatar_frame !== undefined && {
        avatar_frame: input.avatar_frame,
      }),
      ...(input.generation_offset !== undefined && {
        generation_offset: input.generation_offset,
      }),
      ...(input.hide_photos_in_share !== undefined && {
        hide_photos_in_share: input.hide_photos_in_share,
      }),
      ...(input.display_death_details !== undefined && {
        display_death_details: input.display_death_details,
      }),
      ...(input.display_living_full_dob !== undefined && {
        display_living_full_dob: input.display_living_full_dob,
      }),
      ...(input.share_show_living !== undefined && {
        share_show_living: input.share_show_living,
      }),
      ...(input.tree_default_depth !== undefined && {
        tree_default_depth: input.tree_default_depth,
      }),
      ...(input.public_show_tree !== undefined && {
        public_show_tree: input.public_show_tree,
      }),
    })
    .select("id")
    .single();

  if (error) throw new Error(error.message);
  return { id: data.id };
}
