/**
 * Gọi `share-view?part=…` cho trang dòng họ (docs/plan-trang-dong-ho.md, mục 3). Cùng kiểu truy cập với
 * fetchShareView: link token (`?token=`) hoặc dòng họ công khai (`?clan=`), không cần đăng nhập.
 */
import { shrinkExternalImage } from "@/lib/imageUrl";
import type { RESTING_PLACE_KIND_LABEL, RESTING_PLACE_STATUS_LABEL } from "./restingPlaces";

export interface SiteAccess {
  token?: string;
  clanId?: string;
}

export type SitePostType = "news" | "event" | "birth" | "death" | "notice";

export interface SitePostItem {
  id: string;
  type: SitePostType;
  title: string;
  excerpt: string;
  /** Ảnh https đầu tiên trong bài (null nếu không có hoặc dòng họ ẩn ảnh). */
  cover: string | null;
  pinned: boolean;
  created_at: string;
  read_minutes: number;
}

export interface SitePage<T> {
  items: T[];
  page: number;
  per: number;
  total: number;
}

export interface SitePost {
  id: string;
  type: SitePostType;
  title: string;
  /** Markdown. */
  body: string;
  pinned: boolean;
  created_at: string;
  updated_at: string;
  read_minutes: number;
  prev: { id: string; title: string } | null;
  next: { id: string; title: string } | null;
}

export interface KhoePayload {
  clan_id: string;
  clan_name: string | null;
  public_tree: boolean;
  /** Dòng họ công khai: khoá share_sections đang bật (để hiện đủ menu trang dòng họ). */
  site_sections?: string[];
  card: { title: string; subtitle: string | null; image_path: string; expires_at: string };
  /** Thiệp chúc gửi một người (kind = greeting). */
  greeting?: { to_name: string | null; from_name: string | null; message: string | null };
}

/** Thiệp khoe /khoe/:token — đọc qua share-view?khoe= (chỉ thiệp còn hạn; lỗi → SitePartError 404). */
export async function fetchKhoe(token: string): Promise<KhoePayload> {
  const base = import.meta.env.VITE_SUPABASE_URL;
  const anon = import.meta.env.VITE_SUPABASE_ANON_KEY;
  const res = await fetch(`${base}/functions/v1/share-view?khoe=${encodeURIComponent(token)}`, { headers: { apikey: anon, Authorization: `Bearer ${anon}` } });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new SitePartError(body.error ?? `share-view error (${res.status})`, res.status);
  }
  return (await res.json()) as KhoePayload;
}

export function sitePartUrl(
  base: string,
  access: SiteAccess,
  part: string,
  params: Record<string, string | number | undefined> = {},
): string {
  const qs = new URLSearchParams();
  if (access.token) qs.set("token", access.token);
  else if (access.clanId) qs.set("clan", access.clanId);
  qs.set("part", part);
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") qs.set(k, String(v));
  return `${base}/functions/v1/share-view?${qs.toString()}`;
}

export async function fetchSitePart<T>(
  access: SiteAccess,
  part: string,
  params: Record<string, string | number | undefined> = {},
): Promise<T> {
  const base = import.meta.env.VITE_SUPABASE_URL;
  const anon = import.meta.env.VITE_SUPABASE_ANON_KEY;
  const res = await fetch(sitePartUrl(base, access, part, params), {
    method: "GET",
    headers: { apikey: anon, Authorization: `Bearer ${anon}` },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new SitePartError(body.error ?? `share-view error (${res.status})`, res.status);
  }
  return (await res.json()) as T;
}

export class SitePartError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export const fetchSitePosts = (a: SiteAccess, p: { page?: number; per?: number; type?: string } = {}) =>
  fetchSitePart<SitePage<SitePostItem>>(a, "posts", p);

export const fetchSitePost = (a: SiteAccess, id: string) => fetchSitePart<SitePost>(a, "post", { id });

/** Số liệu cả dòng họ (payload cây của link có phạm vi chỉ chứa cây con nên không đếm được từ đó). */
export interface SiteStats {
  total: number;
  max_generation: number | null;
  male?: number;
  female?: number;
  living?: number;
  deceased?: number;
  /** [đời, số người] tăng dần theo đời. */
  by_generation?: [number, number][];
  /** Chỉ số gia phả học tổng hợp (chỉ số đếm); null/thiếu khi máy chủ chưa hỗ trợ. */
  genealogy?: {
    lifespan_known: number;
    lived60: number;
    lived70: number;
    lived80: number;
    remarried: number;
    multiple_wives: number;
    died_young: number;
    killed_in_action: number;
    died_in_battle: number;
    missing: number;
    educated: number;
    with_occupation: number;
    marriages: number;
    with_anniversary: number;
  } | null;
}

export interface SiteTimelineRow {
  id: string;
  era: string | null;
  year: number;
  sort_order: number;
  title: string;
  body: string | null;
  icon_key: string | null;
  image_url: string | null;
  context_title: string | null;
  context_body: string | null;
}
export const fetchSiteTimeline = (a: SiteAccess) => fetchSitePart<{ items: SiteTimelineRow[] }>(a, "timeline");

export interface SiteInfo {
  description: string | null;
  origin_place: string | null;
  ancestral_hall: string | null;
  ancestor_anniversary: string | null;
  chief_name: string | null;
}

export interface SiteHeritageItem {
  id: string;
  category: string;
  title: string;
  summary: string | null;
  location_name: string | null;
  built_year: number | null;
  photo_url: string | null;
}

export interface SiteGrave {
  id: string;
  kind: string;
  name: string | null;
  location_name: string | null;
  status: string;
  built_year: number | null;
  /** Chỉ người ĐÃ MẤT. */
  occupants: string[];
}

export interface SiteHonor {
  id: string;
  honoree_name: string;
  category: string;
  amount: number | null;
  note: string | null;
  occurred_on: string | null;
}

/** Link ảnh trả về dạng đường dẫn (không kèm origin) → ghép với địa chỉ Supabase của app. */
export const siteAssetUrl = (u: string | null | undefined): string | null =>
  !u ? null : u.startsWith("/") ? `${import.meta.env.VITE_SUPABASE_URL}${u}` : shrinkExternalImage(u);

export const fetchSiteInfo = (a: SiteAccess) => fetchSitePart<SiteInfo>(a, "info");
export const fetchSiteStats = (a: SiteAccess) => fetchSitePart<SiteStats>(a, "stats");

export const fetchSiteHeritage = async (a: SiteAccess, p: { page?: number; per?: number; category?: string; q?: string } = {}) => {
  const r = await fetchSitePart<SitePage<SiteHeritageItem>>(a, "heritage", p);
  return { ...r, items: r.items.map((h) => ({ ...h, photo_url: siteAssetUrl(h.photo_url) })) };
};

export const fetchSiteGraves = (a: SiteAccess, p: { page?: number; per?: number; kind?: string; q?: string } = {}) =>
  fetchSitePart<SitePage<SiteGrave>>(a, "graves", p);

export interface SiteGraveDetail {
  id: string;
  kind: keyof typeof RESTING_PLACE_KIND_LABEL;
  name: string | null;
  location_name: string | null;
  status: keyof typeof RESTING_PLACE_STATUS_LABEL;
  built_year: number | null;
  material: string | null;
  orientation: string | null;
  notes: string | null;
  updated_at: string;
  cemetery_name: string | null;
  /** Chỉ người ĐÃ MẤT. Không toạ độ / địa chỉ. */
  occupants: { id: string; full_name: string; gender: "M" | "F"; generation: number | null; is_root: boolean; note: string | null }[];
  relocations: { id: string; from_label: string | null; moved_on: string | null; note: string | null }[];
  photos: { id: string; caption: string | null; url: string }[];
}

export const fetchSiteGrave = async (a: SiteAccess, id: string): Promise<SiteGraveDetail> => {
  const r = await fetchSitePart<SiteGraveDetail>(a, "grave", { id });
  return { ...r, photos: r.photos.map((p) => ({ ...p, url: siteAssetUrl(p.url) as string })) };
};

export const fetchSiteHonor = (a: SiteAccess, p: { page?: number; per?: number; category?: string } = {}) =>
  fetchSitePart<SitePage<SiteHonor>>(a, "honor", p);

export const fetchSiteEvents = (a: SiteAccess) =>
  fetchSitePart<{ items: NonNullable<import("./share-view").ShareViewPayload["events"]> }>(a, "events");

export interface SiteOccasionItem {
  id: string;
  offset_days: number;
  time_of_day: string | null;
  category: string;
  title: string;
  note: string | null;
  whole_clan: boolean;
  done: boolean;
  assignee_name: string | null;
}
export interface SiteOccasionPlan {
  id: string;
  kind: string;
  year: number;
  region: string | null;
  anchor_date: string;
  title: string;
  items: SiteOccasionItem[];
}
/** Lịch dịp lễ công khai (chỉ xem): các lịch admin đã bật chia sẻ. */
export const fetchSiteOccasions = (a: SiteAccess) =>
  fetchSitePart<{ plans: SiteOccasionPlan[] }>(a, "occasions");

export interface SiteHeritageDetail {
  id: string;
  category: string;
  title: string;
  summary: string | null;
  body: string | null;
  /** Bài chia đoạn (có tiêu đề); rỗng = dùng `body`. */
  sections?: { heading?: string | null; body: string }[];
  updated_at?: string | null;
  location_name: string | null;
  built_year: number | null;
  photo_urls: string[];
  audios: { url: string; duration_sec: number | null }[];
  videos: { url: string }[];
  people: { full_name: string; gender: "M" | "F"; generation?: number | null; is_root?: boolean; is_living?: boolean; role_note: string | null }[];
}

export const fetchSiteHeritageItem = async (a: SiteAccess, id: string): Promise<SiteHeritageDetail> => {
  const r = await fetchSitePart<SiteHeritageDetail>(a, "heritage_item", { id });
  return {
    ...r,
    photo_urls: r.photo_urls.map((u) => siteAssetUrl(u) as string),
    audios: r.audios.map((x) => ({ ...x, url: siteAssetUrl(x.url) as string })),
  };
};

export interface SiteMap {
  /** Số người theo mã tỉnh. */
  people: Record<string, number>;
  /** Số nơi an nghỉ theo mã tỉnh. */
  graves: Record<string, number>;
  province_names: Record<string, string>;
}

export const fetchSiteMap = (a: SiteAccess) => fetchSitePart<SiteMap>(a, "map");

export interface SiteMosaic {
  title: string;
  description: string | null;
  cols: number;
  slots: number;
  tiles: { position: number; caption: string | null; photo_url: string | null }[];
}

export const fetchSiteMosaic = async (a: SiteAccess): Promise<SiteMosaic | null> => {
  const r = await fetchSitePart<{ mosaic: SiteMosaic | null }>(a, "mosaic");
  return r.mosaic ? { ...r.mosaic, tiles: r.mosaic.tiles.map((t) => ({ ...t, photo_url: siteAssetUrl(t.photo_url) })) } : null;
};

export interface SiteSearchItem {
  kind: "post" | "heritage" | "grave" | "honor";
  id: string;
  title: string;
  sub?: string;
}

export const fetchSiteSearchIndex = (a: SiteAccess) => fetchSitePart<{ items: SiteSearchItem[] }>(a, "search_index");

export interface SitePersonExtras {
  /** true: người còn sống — chỉ có tên + đời. */
  living: boolean;
  id: string;
  full_name?: string;
  generation?: number | null;
  /** false: link này chưa cho xem tiểu sử / nơi chốn / dấu mốc (khoá `profiles`). */
  profile?: boolean;
  courtesy_name?: string | null;
  posthumous_name?: string | null;
  nickname?: string | null;
  birth_place?: string | null;
  burial_place?: string | null;
  education?: string | null;
  occupation?: string | null;
  death_circumstance?: "hy_sinh" | "chet_tran" | "mat_tich" | null;
  bio?: string | null;
  birth_lunar?: { year: number | null; month: number | null; day: number | null };
  death_lunar?: { year: number | null; month: number | null; day: number | null };
  milestones: { year: number; era: string | null; title: string; body: string | null }[];
  posts: { id: string; type: SitePostType; title: string; created_at: string }[];
  heritage: { id: string; category: string; title: string; role_note: string | null }[];
  graves: { id: string; kind: string; name: string | null; location_name: string | null; status: string }[];
}

export const fetchSitePerson = (a: SiteAccess, id: string) => fetchSitePart<SitePersonExtras>(a, "person", { id });
