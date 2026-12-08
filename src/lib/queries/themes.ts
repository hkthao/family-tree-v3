import type { SupabaseClient } from "@supabase/supabase-js";

import { supabase as defaultClient } from "@/lib/supabase";
import { sanitizeTokens } from "@/lib/themes/tokens";
import type { ScheduleRange, Theme, ThemeStatus } from "@/lib/themes/types";

/**
 * Bảng `themes` chưa nằm trong database.types.ts (file sinh tự động) nên dùng client không gắn kiểu cho riêng bảng này.
 * Khách (anon) đọc được chủ đề ĐÃ ĐĂNG nhờ RLS; admin hệ thống thấy cả nháp.
 */
type Client = SupabaseClient;
const COLS =
  "id, slug, name, name_en, status, priority, schedule, tokens, slots, greeting, countdown, version";

interface ThemeRow {
  id: string;
  slug: string;
  name: string;
  name_en: string | null;
  status: ThemeStatus;
  priority: number;
  schedule: unknown;
  tokens: { light?: unknown; dark?: unknown } | null;
  slots: Record<string, unknown> | null;
  greeting: Record<string, unknown> | null;
  countdown: Record<string, unknown> | null;
  version: number;
}

const isRange = (r: unknown): r is ScheduleRange => {
  if (!r || typeof r !== "object") return false;
  const x = r as ScheduleRange;
  const pt = (p: unknown) =>
    !!p &&
    typeof p === "object" &&
    Number.isInteger((p as { m: number }).m) &&
    Number.isInteger((p as { d: number }).d);
  return (
    (x.calendar === "solar" || x.calendar === "lunar") && pt(x.from) && pt(x.to)
  );
};

/** Dòng DB → Theme, bỏ token / khoảng ngày không hợp lệ (DB đã chặn, đây là lớp phòng thủ thứ hai). */
export function themeFromRow(r: ThemeRow): Theme {
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    nameEn: r.name_en,
    status: r.status,
    priority: r.priority ?? 0,
    schedule: Array.isArray(r.schedule) ? r.schedule.filter(isRange) : [],
    tokens: {
      light: sanitizeTokens(r.tokens?.light),
      dark: sanitizeTokens(r.tokens?.dark),
    },
    slots: r.slots ?? {},
    greeting: r.greeting ?? {},
    countdown: r.countdown ?? {},
    version: r.version ?? 1,
  };
}

/** Các chủ đề đã đăng (mọi người đọc được, kể cả khách xem trang chia sẻ). */
export async function listPublishedThemes(
  client: Client = defaultClient as unknown as Client,
): Promise<Theme[]> {
  const { data, error } = await client
    .from("themes")
    .select(COLS)
    .eq("status", "published")
    .order("priority", { ascending: false });
  if (error) throw new Error(error.message);
  return ((data ?? []) as unknown as ThemeRow[]).map(themeFromRow);
}

/** Hàng đầy đủ cho màn quản trị (thêm mô tả, ngày đăng). */
export interface AdminThemeRow extends ThemeRow {
  description: string | null;
  published_at: string | null;
  updated_at: string;
}
const ADMIN_COLS = `${COLS}, description, published_at, updated_at`;

/** Mọi chủ đề, kể cả nháp / lưu trữ — chỉ admin hệ thống đọc được (RLS). */
export async function listThemesForAdmin(
  client: Client = defaultClient as unknown as Client,
): Promise<AdminThemeRow[]> {
  const { data, error } = await client
    .from("themes")
    .select(ADMIN_COLS)
    .order("priority", { ascending: false })
    .order("slug");
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as AdminThemeRow[];
}

export interface ThemeDraft {
  name?: string;
  name_en?: string | null;
  description?: string | null;
  priority?: number;
  schedule?: ScheduleRange[];
  tokens?: { light: Record<string, string>; dark: Record<string, string> };
  status?: ThemeStatus;
}

export async function createThemeAdmin(
  slug: string,
  name: string,
  client: Client = defaultClient as unknown as Client,
): Promise<string> {
  const { data, error } = await client
    .from("themes")
    .insert({ slug, name, status: "draft" })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return (data as { id: string }).id;
}

export async function updateThemeAdmin(
  id: string,
  draft: ThemeDraft,
  client: Client = defaultClient as unknown as Client,
): Promise<void> {
  const { error } = await client.from("themes").update(draft).eq("id", id);
  if (error) throw new Error(error.message);
}

/** Hình đã tải lên của các chủ đề đã đăng: id → đường dẫn trong bucket `theme-assets`. */
export async function listPublishedThemeAssets(
  client: Client = defaultClient as unknown as Client,
): Promise<Record<string, { path: string; kind: string; themeId: string }>> {
  const { data, error } = await client
    .from("theme_assets")
    .select("id, theme_id, kind, path")
    .order("sort");
  if (error) throw new Error(error.message);
  const out: Record<string, { path: string; kind: string; themeId: string }> =
    {};
  for (const r of (data ?? []) as {
    id: string;
    theme_id: string;
    kind: string;
    path: string;
  }[])
    out[r.id] = { path: r.path, kind: r.kind, themeId: r.theme_id };
  return out;
}
