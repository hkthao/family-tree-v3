import type { SupabaseClient } from "@supabase/supabase-js";

import { supabase as defaultClient } from "@/lib/supabase";
import type { Database } from "@/lib/database.types";

type Client = SupabaseClient<Database>;

export interface ShareLink {
  id: string;
  clan_id: string;
  token: string;
  root_person_id: string | null;
  root_resting_place_id: string | null;
  root_heritage_item_id: string | null;
  scope: string;
  expires_at: string;
  is_revoked: boolean;
  created_at: string;
}

export async function listShareLinks(
  clanId: string,
  client: Client = defaultClient,
): Promise<ShareLink[]> {
  const { data, error } = await client
    .from("share_links")
    .select("id, clan_id, token, root_person_id, root_resting_place_id, root_heritage_item_id, scope, expires_at, is_revoked, created_at")
    .eq("clan_id", clanId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as ShareLink[];
}

export interface ShareLinksPage {
  rows: ShareLink[];
  total: number;
}

export async function listShareLinksPage(
  clanId: string,
  params: { page: number; pageSize: number },
  client: Client = defaultClient,
): Promise<ShareLinksPage> {
  const from = (params.page - 1) * params.pageSize;
  const to = from + params.pageSize - 1;
  const { data, error, count } = await client
    .from("share_links")
    .select(
      "id, clan_id, token, root_person_id, root_resting_place_id, root_heritage_item_id, scope, expires_at, is_revoked, created_at",
      { count: "exact" },
    )
    .eq("clan_id", clanId)
    .order("created_at", { ascending: false })
    .range(from, to);
  if (error) throw new Error(error.message);
  return { rows: (data ?? []) as ShareLink[], total: count ?? 0 };
}

export interface CreateShareLinkInput {
  clan_id: string;
  /** Days from now until link expires. */
  ttlDays: number;
  root_person_id?: string | null;
  root_resting_place_id?: string | null;
  root_heritage_item_id?: string | null;
  scope?: string;
}

/**
 * Make a token using the Web Crypto API (32 url-safe characters).
 * Browser-side generation is fine because the FK + RLS already enforce
 * that only the clan admin can persist this row. Anonymous viewers later
 * present the token to the Edge Function which alone has DB access.
 */
function makeToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  // base64url without padding
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export async function createShareLink(
  input: CreateShareLinkInput,
  client: Client = defaultClient,
): Promise<ShareLink> {
  const expires = new Date(Date.now() + input.ttlDays * 86400_000).toISOString();
  const { data, error } = await client
    .from("share_links")
    .insert({
      clan_id: input.clan_id,
      token: makeToken(),
      root_person_id: input.root_person_id ?? null,
      root_resting_place_id: input.root_resting_place_id ?? null,
      root_heritage_item_id: input.root_heritage_item_id ?? null,
      scope: input.scope ?? "tree_view",
      expires_at: expires,
    })
    .select("id, clan_id, token, root_person_id, root_resting_place_id, root_heritage_item_id, scope, expires_at, is_revoked, created_at")
    .single();
  if (error) throw new Error(error.message);
  return data as ShareLink;
}

/**
 * MỘT chỗ duy nhất quyết định "chia sẻ cái gì → link nào" cho mọi nơi tạo link / QR trong app (QR người, mộ, di sản, Chia sẻ cây,
 * bìa sổ, PDF danh thiếp, Trung tâm chia sẻ). Địa chỉ mở ra do `lib/shareUrls.ts` dựng; máy chủ coi mọi loại link là link xem
 * dòng họ có "trang đích", nên đối tượng chỉ khác nhau ở cột `root_*` và trang đích.
 */
export type ShareTarget =
  | { kind: "tree" }
  | { kind: "person" | "grave" | "heritage"; id: string };

/** Thời hạn mặc định (ngày): link cây ngắn hơn; QR người/mộ/di sản dán, khắc, in nên sống lâu. */
export const SHARE_TTL_DAYS = { tree: 90, entity: 365 } as const;

const TARGET_SCOPE = {
  tree: { scope: "tree_view", col: null },
  person: { scope: "single_person", col: "root_person_id" },
  grave: { scope: "resting_place", col: "root_resting_place_id" },
  heritage: { scope: "heritage_item", col: "root_heritage_item_id" },
} as const;

/** Dữ liệu tạo link cho một đối tượng chia sẻ (dùng chung cho tạo nhanh và Trung tâm chia sẻ). */
export function shareLinkInput(clanId: string, target: ShareTarget, ttlDays?: number): CreateShareLinkInput {
  const m = TARGET_SCOPE[target.kind];
  return {
    clan_id: clanId,
    ttlDays: ttlDays ?? (target.kind === "tree" ? SHARE_TTL_DAYS.tree : SHARE_TTL_DAYS.entity),
    scope: m.scope,
    ...(m.col && target.kind !== "tree" ? { [m.col]: target.id } : {}),
  };
}

const LINK_COLS = "id, clan_id, token, root_person_id, root_resting_place_id, root_heritage_item_id, scope, expires_at, is_revoked, created_at";

/**
 * Link đang còn hiệu lực cho một đối tượng, hoặc tạo mới. Dùng lại cùng token để QR đã in/khắc vẫn quét được.
 * Chia sẻ cây: link cả dòng họ (không root).
 */
export async function getOrCreateShareLink(
  clanId: string,
  target: ShareTarget,
  client: Client = defaultClient,
): Promise<ShareLink> {
  const input = shareLinkInput(clanId, target);
  const m = TARGET_SCOPE[target.kind];
  let q = client
    .from("share_links")
    .select(LINK_COLS)
    .eq("clan_id", clanId)
    .eq("scope", m.scope)
    .eq("is_revoked", false)
    .gt("expires_at", new Date().toISOString());
  q = target.kind === "tree" ? q.is("root_person_id", null) : q.eq(m.col!, target.id);
  const { data: existing, error } = await q.order("created_at", { ascending: false }).limit(1);
  if (error) throw new Error(error.message);
  if (existing && existing.length > 0) return existing[0] as ShareLink;
  return createShareLink(input, client);
}

export async function revokeShareLink(
  linkId: string,
  client: Client = defaultClient,
): Promise<void> {
  const { error } = await client
    .from("share_links")
    .update({ is_revoked: true })
    .eq("id", linkId);
  if (error) throw new Error(error.message);
}

export async function deleteShareLink(
  linkId: string,
  client: Client = defaultClient,
): Promise<void> {
  const { error } = await client.from("share_links").delete().eq("id", linkId);
  if (error) throw new Error(error.message);
}
