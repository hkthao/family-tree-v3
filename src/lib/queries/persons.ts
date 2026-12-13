import type { SupabaseClient } from "@supabase/supabase-js";

import { supabase as defaultClient } from "@/lib/supabase";
import type { Database } from "@/lib/database.types";
import { unaccent } from "@/lib/unaccent";

type Client = SupabaseClient<Database>;

export type DatePrecision = "day" | "month" | "year";

export interface PersonRow {
  id: string;
  full_name: string;
  gender: "M" | "F";
  is_living: boolean;
  is_root: boolean;
  role?: string | null;
  birth_date: string | null;
  birth_date_precision: DatePrecision | null;
  death_date: string | null;
  death_date_precision: DatePrecision | null;
  generation: number | null;
  branch_id: string | null;
  photo_path: string | null;
  /**
   * Metadata thời gian — chỉ có khi đọc bảng `persons` (thành viên).
   * View công khai `persons_public_safe` không phơi các cột này nên
   * khách xem dòng họ công khai sẽ nhận undefined (UI tự ẩn).
   */
  created_at?: string | null;
  updated_at?: string | null;
  /** Chỉ có khi đọc `persons` (thành viên) — để Danh bạ biết hồ sơ người đã mất còn thiếu gì. */
  birth_place?: string | null;
  burial_place?: string | null;
  death_anniv_lunar_month?: number | null;
  death_anniv_lunar_day?: number | null;
}

export type PersonsSource = "persons" | "persons_public_safe";

export interface ListPersonsParams {
  page: number; // 1-based
  pageSize: number;
  search?: string;
  branchId?: string | null;
  generation?: number | null;
  sort?: "name" | "generation" | "birth";
  /**
   * Where to read from. Members + platform admins read the raw table for
   * full data; non-members of a `visibility=public` clan read the view
   * which masks sensitive columns for living persons (plan §4).
   */
  source?: PersonsSource;
}

export interface ListPersonsResult {
  rows: PersonRow[];
  total: number;
  page: number;
  pageSize: number;
}

/**
 * Server-paginated list of persons in a clan.
 *
 * - Search uses ILIKE against full_name_unaccent (Postgres trigram index).
 * - Soft-deleted rows are filtered out.
 * - Caller's RLS guarantees they only see clans they're a member of.
 */
export async function listPersons(
  clanId: string,
  params: ListPersonsParams,
  client: Client = defaultClient,
): Promise<ListPersonsResult> {
  const from = (params.page - 1) * params.pageSize;
  const to = from + params.pageSize - 1;

  const source: PersonsSource = params.source ?? "persons";

  // The public-safe view already filters `deleted_at IS NULL` internally;
  // applying it again would be harmless but ineffective on the view (the
  // column is masked-out → not part of the projection).
  let q =
    source === "persons_public_safe"
      ? client
          .from("persons_public_safe")
          .select(
            "id, full_name, gender, is_living, is_root, role, birth_date, birth_date_precision, death_date, death_date_precision, generation, branch_id, photo_path",
            { count: "exact" },
          )
          .eq("clan_id", clanId)
          .range(from, to)
      : client
          .from("persons")
          .select(
            "id, full_name, gender, is_living, is_root, role, birth_date, birth_date_precision, death_date, death_date_precision, generation, branch_id, photo_path, created_at, updated_at, birth_place, burial_place, death_anniv_lunar_month, death_anniv_lunar_day",
            { count: "exact" },
          )
          .eq("clan_id", clanId)
          .is("deleted_at", null)
          .range(from, to);

  if (params.search && params.search.trim()) {
    const needle = unaccent(params.search);
    // search_text is the concatenated unaccented blob of full_name,
    // courtesy/posthumous/nickname, bio, birth_place, burial_place
    // — typing "Hà Nội" finds anyone born/buried there; typing "Tí"
    // finds every nickname; etc. Trigram GIN index keeps it fast.
    // Falls back to the public-safe view's `full_name_unaccent`
    // when reading from there since that view doesn't expose
    // search_text (masked fields would leak).
    if (source === "persons_public_safe") {
      q = q.ilike("full_name_unaccent", `%${needle}%`);
    } else {
      q = q.ilike("search_text", `%${needle}%`);
    }
  }
  if (params.branchId !== undefined && params.branchId !== null) {
    q = q.eq("branch_id", params.branchId);
  }
  if (params.generation !== undefined && params.generation !== null) {
    q = q.eq("generation", params.generation);
  }

  switch (params.sort ?? "name") {
    case "name":
      q = q.order("full_name_unaccent", { ascending: true });
      break;
    case "generation":
      q = q
        .order("generation", { ascending: true, nullsFirst: false })
        .order("full_name_unaccent", { ascending: true });
      break;
    case "birth":
      q = q
        .order("birth_date", { ascending: true, nullsFirst: false })
        .order("full_name_unaccent", { ascending: true });
      break;
  }

  const { data, error, count } = await q;
  if (error) throw new Error(error.message);

  return {
    rows: (data ?? []) as PersonRow[],
    total: count ?? 0,
    page: params.page,
    pageSize: params.pageSize,
  };
}

/**
 * Return the IDs of every person matching the same filters as
 * listPersons, ignoring pagination. Used by the "Chọn tất cả N kết
 * quả" bulk action in /people so the user can select across pages.
 * Capped at 9999 (same as kinship index) — bigger clans should
 * filter first.
 */
export async function listMatchingPersonIds(
  clanId: string,
  params: Pick<
    ListPersonsParams,
    "search" | "branchId" | "generation" | "source"
  >,
  client: Client = defaultClient,
): Promise<string[]> {
  const MAX_ROWS = 9999;
  const source: PersonsSource = params.source ?? "persons";

  let q =
    source === "persons_public_safe"
      ? client
          .from("persons_public_safe")
          .select("id")
          .eq("clan_id", clanId)
          .range(0, MAX_ROWS)
      : client
          .from("persons")
          .select("id")
          .eq("clan_id", clanId)
          .is("deleted_at", null)
          .range(0, MAX_ROWS);

  if (params.search && params.search.trim()) {
    const needle = unaccent(params.search);
    if (source === "persons_public_safe") {
      q = q.ilike("full_name_unaccent", `%${needle}%`);
    } else {
      q = q.ilike("search_text", `%${needle}%`);
    }
  }
  if (params.branchId !== undefined && params.branchId !== null) {
    q = q.eq("branch_id", params.branchId);
  }
  if (params.generation !== undefined && params.generation !== null) {
    q = q.eq("generation", params.generation);
  }

  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => (r as { id: string }).id);
}

export interface CreatePersonInput {
  clan_id: string;
  full_name: string;
  gender: "M" | "F";
  is_living?: boolean;
  is_root?: boolean;
  role?: string | null;
  birth_date?: string | null;
  birth_date_precision?: DatePrecision | null;
  death_date?: string | null;
  death_date_precision?: DatePrecision | null;
  branch_id?: string | null;
  birth_family_id?: string | null;
  // Extra biographical fields — optional. Mirrors UpdatePersonInput so a
  // "copy" can preserve everything visible in EditPerson in one insert,
  // without a follow-up update.
  bio?: string | null;
  birth_place?: string | null;
  burial_place?: string | null;
  courtesy_name?: string | null;
  posthumous_name?: string | null;
  nickname?: string | null;
  // Lunar calendar columns — set when the user typed the date in
  // lunar mode (tombstones do this), or auto-derived from a full
  // solar day.
  birth_lunar_year?: number | null;
  birth_lunar_month?: number | null;
  birth_lunar_day?: number | null;
  birth_lunar_is_leap?: boolean;
  death_lunar_year?: number | null;
  death_lunar_month?: number | null;
  death_lunar_day?: number | null;
  death_lunar_is_leap?: boolean;
  // Recurring giỗ — month/day in lunar, repeats each year.
  death_anniv_lunar_month?: number | null;
  death_anniv_lunar_day?: number | null;
  death_anniv_lunar_is_leap?: boolean;
  /** Sibling rank ("con thứ mấy"). 1 = oldest, null = unspecified. */
  birth_order?: number | null;
  /** Hưởng thọ (tuổi). Tự ghi cho người đã mất; null = không rõ. */
  lifespan_years?: number | null;
  /** Học vị, đỗ đạt (vd. "Cử nhân", "Tiến sĩ"). */
  education?: string | null;
  /** Nghề nghiệp, chức vụ, truy phong. */
  occupation?: string | null;
  /** Hoàn cảnh mất: hy sinh, chết trận, mất tích. */
  death_circumstance?: "hy_sinh" | "chet_tran" | "mat_tich" | null;
}

export async function createPerson(
  input: CreatePersonInput,
  client: Client = defaultClient,
): Promise<{ id: string }> {
  const { data, error } = await client
    .from("persons")
    .insert({
      clan_id: input.clan_id,
      full_name: input.full_name,
      gender: input.gender,
      is_living: input.is_living ?? true,
      is_root: input.is_root ?? false,
      ...(input.role !== undefined ? { role: input.role } : {}),
      birth_date: input.birth_date ?? null,
      birth_date_precision:
        input.birth_date_precision ?? (input.birth_date ? "day" : null),
      death_date: input.death_date ?? null,
      death_date_precision:
        input.death_date_precision ?? (input.death_date ? "day" : null),
      branch_id: input.branch_id ?? null,
      birth_family_id: input.birth_family_id ?? null,
      bio: input.bio ?? null,
      birth_place: input.birth_place ?? null,
      burial_place: input.burial_place ?? null,
      courtesy_name: input.courtesy_name ?? null,
      posthumous_name: input.posthumous_name ?? null,
      nickname: input.nickname ?? null,
      birth_lunar_year: input.birth_lunar_year ?? null,
      birth_lunar_month: input.birth_lunar_month ?? null,
      birth_lunar_day: input.birth_lunar_day ?? null,
      birth_lunar_is_leap: input.birth_lunar_is_leap ?? false,
      death_lunar_year: input.death_lunar_year ?? null,
      death_lunar_month: input.death_lunar_month ?? null,
      death_lunar_day: input.death_lunar_day ?? null,
      death_lunar_is_leap: input.death_lunar_is_leap ?? false,
      death_anniv_lunar_month: input.death_anniv_lunar_month ?? null,
      death_anniv_lunar_day: input.death_anniv_lunar_day ?? null,
      death_anniv_lunar_is_leap: input.death_anniv_lunar_is_leap ?? false,
      birth_order: input.birth_order ?? null,
      lifespan_years: input.lifespan_years ?? null,
      education: input.education ?? null,
      occupation: input.occupation ?? null,
      death_circumstance: input.death_circumstance ?? null,
    })
    .select("id")
    .single();

  if (error) throw new Error(error.message);
  return { id: data.id };
}

export interface PersonDetail extends PersonRow {
  clan_id: string;
  courtesy_name: string | null;
  posthumous_name: string | null;
  nickname: string | null;
  bio: string | null;
  birth_place: string | null;
  burial_place: string | null;
  photo_path: string | null;
  birth_lunar_year: number | null;
  birth_lunar_month: number | null;
  birth_lunar_day: number | null;
  death_lunar_year: number | null;
  death_lunar_month: number | null;
  death_lunar_day: number | null;
  death_anniv_lunar_month: number | null;
  death_anniv_lunar_day: number | null;
  todo_excluded: boolean;
  birth_order: number | null;
  lifespan_years: number | null;
  /** Chỉ có khi đọc từ bảng gốc (thành viên); view an toàn không có. */
  education?: string | null;
  occupation?: string | null;
  death_circumstance?: "hy_sinh" | "chet_tran" | "mat_tich" | null;
}

// Columns the masked view exposes (subset of raw `persons` — no
// todo_excluded, no full_name_unaccent). Used when reading on
// behalf of a non-member of a public clan.
const DETAIL_COLS_SAFE =
  "id, clan_id, full_name, gender, is_living, is_root, role, birth_date, birth_date_precision, death_date, death_date_precision, generation, branch_id, courtesy_name, posthumous_name, nickname, bio, birth_place, burial_place, photo_path, birth_lunar_year, birth_lunar_month, birth_lunar_day, death_lunar_year, death_lunar_month, death_lunar_day, death_anniv_lunar_month, death_anniv_lunar_day, birth_order, lifespan_years";
// Raw table adds member-only columns (todo_excluded).
const DETAIL_COLS = `${DETAIL_COLS_SAFE}, todo_excluded, education, occupation, death_circumstance`;

export async function getPerson(
  personId: string,
  client: Client = defaultClient,
  source: "persons" | "persons_public_safe" = "persons",
): Promise<PersonDetail | null> {
  // Non-members of a public clan can't see the raw row (RLS); they
  // read the masked view that already gates on clan visibility +
  // blanks living-person personal fields. Caller decides which path
  // via the `source` arg — mirror the Tree / People pattern.
  const query =
    source === "persons_public_safe"
      ? client
          .from("persons_public_safe")
          .select(DETAIL_COLS_SAFE)
          .eq("id", personId)
      : client
          .from("persons")
          .select(DETAIL_COLS)
          .eq("id", personId)
          .is("deleted_at", null);

  const { data, error } = await query.maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  // `todo_excluded` isn't on the safe view; default to false so the
  // PersonDetail "thiếu gì" hint check still works for non-members
  // (the hint itself is already gated on canEdit, so non-members
  // won't see it regardless).
  const detail = data as Partial<PersonDetail> & { id: string };
  return {
    ...detail,
    todo_excluded: detail.todo_excluded ?? false,
  } as PersonDetail;
}

export interface UpdatePersonInput {
  full_name?: string;
  gender?: "M" | "F";
  is_living?: boolean;
  is_root?: boolean;
  role?: string | null;
  birth_date?: string | null;
  birth_date_precision?: DatePrecision | null;
  /** "circa" = ước chừng (vd. năm sinh suy ra theo quy tắc gia phả học). */
  birth_date_qualifier?: "circa" | "before" | "after" | null;
  death_date?: string | null;
  death_date_precision?: DatePrecision | null;
  bio?: string | null;
  birth_place?: string | null;
  burial_place?: string | null;
  courtesy_name?: string | null;
  posthumous_name?: string | null;
  nickname?: string | null;
  photo_path?: string | null;
  /** Birth family — pointing here re-parents the person. Used by
   *  AddParent flow's "new" mode to attach a freshly-created parent
   *  family to the focal. */
  birth_family_id?: string | null;
  /** Skip this person in /todo (no gap surfaces, no badge count). */
  todo_excluded?: boolean;
  /** Sibling rank ("con thứ mấy"). 1 = oldest, null = unspecified. */
  birth_order?: number | null;
  /** Hưởng thọ (tuổi). Tự ghi cho người đã mất; null = không rõ. */
  lifespan_years?: number | null;
  // Lunar columns — write through unchanged when undefined; explicit
  // null means "clear" (e.g., user switched a day-precision solar to
  // year-only so we drop the previously-derived lunar values).
  birth_lunar_year?: number | null;
  birth_lunar_month?: number | null;
  birth_lunar_day?: number | null;
  birth_lunar_is_leap?: boolean;
  death_lunar_year?: number | null;
  death_lunar_month?: number | null;
  death_lunar_day?: number | null;
  death_lunar_is_leap?: boolean;
  death_anniv_lunar_month?: number | null;
  death_anniv_lunar_day?: number | null;
  death_anniv_lunar_is_leap?: boolean;
}

export async function updatePerson(
  personId: string,
  input: UpdatePersonInput,
  client: Client = defaultClient,
): Promise<void> {
  const { error } = await client
    .from("persons")
    .update(input)
    .eq("id", personId);

  if (error) throw new Error(error.message);
}

/**
 * "Delete" a person — the BEFORE DELETE trigger converts this to a
 * soft delete (set deleted_at = now()). The audit log records the
 * before-row so it can be restored via the audit UI later.
 */
export async function deletePerson(
  personId: string,
  client: Client = defaultClient,
): Promise<void> {
  const { error } = await client.from("persons").delete().eq("id", personId);
  if (error) throw new Error(error.message);
}

/**
 * Bulk-update the `branch_id` for a set of persons in one round-trip.
 * Pass `branchId = null` to clear the chi assignment. Each row still
 * fires the audit trigger (one before/after pair per person), so the
 * change is restorable per-person from the audit log.
 */
export async function updatePersonsBranchBulk(
  ids: string[],
  branchId: string | null,
  client: Client = defaultClient,
): Promise<{ updated: number }> {
  if (ids.length === 0) return { updated: 0 };
  const { error, count } = await client
    .from("persons")
    .update({ branch_id: branchId }, { count: "exact" })
    .in("id", ids);
  if (error) throw new Error(error.message);
  return { updated: count ?? 0 };
}

export interface QrExportRow {
  id: string;
  full_name: string;
  courtesy_name: string | null;
  gender: "M" | "F";
  is_living: boolean;
  generation: number | null;
  branch_id: string | null;
  birth_date: string | null;
  death_date: string | null;
}

export interface ListPersonsForQrExportParams {
  branchId?: string | null;
  generationMin?: number | null;
  generationMax?: number | null;
  deceasedOnly?: boolean;
  limit?: number;
}

/**
 * Slim, unpaginated person list shaped for the QR bulk-export page.
 * Hard-capped at `limit` (default 500) so we don't accidentally pull a
 * 5000-person clan into the browser.
 */
export async function listPersonsForQrExport(
  clanId: string,
  params: ListPersonsForQrExportParams = {},
  client: Client = defaultClient,
): Promise<QrExportRow[]> {
  let q = client
    .from("persons")
    .select(
      "id, full_name, courtesy_name, gender, is_living, generation, branch_id, birth_date, death_date",
    )
    .eq("clan_id", clanId)
    .is("deleted_at", null)
    .order("generation", { ascending: true, nullsFirst: false })
    .order("full_name", { ascending: true })
    .limit(params.limit ?? 500);
  if (params.branchId) q = q.eq("branch_id", params.branchId);
  if (params.generationMin !== undefined && params.generationMin !== null) {
    q = q.gte("generation", params.generationMin);
  }
  if (params.generationMax !== undefined && params.generationMax !== null) {
    q = q.lte("generation", params.generationMax);
  }
  if (params.deceasedOnly) q = q.eq("is_living", false);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data ?? []) as QrExportRow[];
}

/** Hậu quả của việc xoá một nhóm người (đếm trước khi xoá, không ghi gì). */
export interface DeletePersonsPreview {
  /** Số người thật sự sẽ bị xoá (còn trong cây, đúng dòng họ). */
  total: number;
  /** Có xoá cả Thuỷ tổ: cây không vẽ được cho tới khi đặt Thuỷ tổ mới. */
  includes_root: boolean;
  /** Người KHÔNG bị xoá nhưng mất hết cha mẹ trên cây (cha mẹ đều nằm trong nhóm xoá). */
  orphaned_children: number;
  /** Số cha/mẹ trong nhóm xoá có con ở lại. */
  parents_with_children_left: number;
}

export async function previewDeletePersons(
  clanId: string,
  ids: string[],
  client: Client = defaultClient,
): Promise<DeletePersonsPreview> {
  if (ids.length === 0) {
    return {
      total: 0,
      includes_root: false,
      orphaned_children: 0,
      parents_with_children_left: 0,
    };
  }
  // Danh sách dài đi trong thân yêu cầu (RPC), không bị giới hạn độ dài địa chỉ như `.in()`.
  const { data, error } = await client.rpc("preview_delete_persons", {
    p_clan: clanId,
    p_ids: ids,
  });
  if (error) throw new Error(error.message);
  return data as unknown as DeletePersonsPreview;
}

/** Số người mỗi lô khi xoá hàng loạt (máy chủ giới hạn 2000; lô nhỏ cho thanh tiến độ mượt và tránh quá thời gian). */
export const BULK_DELETE_CHUNK = 400;

/**
 * Xoá mềm nhiều người, chia lô để hiện tiến độ. Mỗi người vẫn đi qua trigger xoá mềm + nhật ký nên Hoàn tác từ Nhật ký dùng được.
 * Trả số người đã xoá (đếm đúng, khác bản cũ luôn báo 0 vì trigger xoá mềm huỷ DELETE gốc).
 */
export async function deletePersonsBulk(
  clanId: string,
  ids: string[],
  opts: { onProgress?: (done: number, total: number) => void } = {},
  client: Client = defaultClient,
): Promise<{ deleted: number }> {
  const unique = [...new Set(ids)];
  let deleted = 0;
  for (let i = 0; i < unique.length; i += BULK_DELETE_CHUNK) {
    const chunk = unique.slice(i, i + BULK_DELETE_CHUNK);
    const { data, error } = await client.rpc("delete_persons_bulk", {
      p_clan: clanId,
      p_ids: chunk,
    });
    if (error) throw new Error(error.message);
    deleted += (data as number) ?? 0;
    opts.onProgress?.(Math.min(i + chunk.length, unique.length), unique.length);
  }
  return { deleted };
}

/** Dòng họ đã có Thuỷ tổ (`is_root`) chưa — cây chỉ vẽ đúng khi có. Chỉ thành viên đọc được. */
export async function clanHasRoot(
  clanId: string,
  client: Client = defaultClient,
): Promise<boolean> {
  const { count, error } = await client
    .from("persons")
    .select("id", { count: "exact", head: true })
    .eq("clan_id", clanId)
    .eq("is_root", true)
    .is("deleted_at", null);
  if (error) throw new Error(error.message);
  return (count ?? 0) > 0;
}
