/**
 * Chi tiết một người cho tool get_person (kèm nghề nghiệp & sự kiện khác). Tách riêng, không import gì ngoài kiểu và
 * hằng, để test được mà không dựng cả máy chủ (handler.ts khởi tạo kết nối khi nạp).
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { UUID_RE } from "./proposals.ts";

const PERSON_DETAIL_COLS =
  "id, full_name, courtesy_name, posthumous_name, nickname, gender, is_living, generation, " +
  "birth_date, birth_date_precision, death_date, death_date_precision, birth_place, burial_place, bio, " +
  "birth_lunar_year, birth_lunar_month, birth_lunar_day, birth_lunar_is_leap, " +
  "death_lunar_year, death_lunar_month, death_lunar_day, death_lunar_is_leap, " +
  "death_anniv_lunar_month, death_anniv_lunar_day, death_anniv_lunar_is_leap, " +
  "birth_order, lifespan_years, education, occupation, death_circumstance, branch_id, photo_path, birth_family_id";

export async function getPersonDetail(a: { db: SupabaseClient; clanId: string }, id: string): Promise<string> {
  if (!UUID_RE.test(id)) return "person_id không hợp lệ — lấy id từ search_person.";
  const { data: p, error } = await a.db
    .from("persons")
    .select(PERSON_DETAIL_COLS)
    .eq("clan_id", a.clanId)
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!p) return "Không tìm thấy người này.";
  const rec = p as unknown as Record<string, unknown>;
  const { birth_family_id: _omit, photo_path, ...rest } = rec;
  if (photo_path) (rest as Record<string, unknown>).has_photo = true;
  const out: Record<string, unknown> = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== null && v !== ""));
  // Nghề nghiệp & sự kiện khác (person_facts): chỉ thành viên đọc được (RLS); lỗi/thiếu bảng thì bỏ qua, không làm hỏng get_person.
  const { data: facts, error: factsErr } = await a.db
    .from("person_facts")
    .select("id, tag, fact_type, value, place, from_year, to_year, lunar_year, lunar_month, lunar_day, lunar_is_leap, note")
    .eq("clan_id", a.clanId)
    .eq("person_id", id)
    .order("sort", { ascending: true });
  if (!factsErr && facts?.length) {
    out.facts = (facts as unknown as Record<string, unknown>[]).map((f) =>
      Object.fromEntries(Object.entries(f).filter(([, v]) => v !== null && v !== "" && v !== false)),
    );
  }
  return JSON.stringify(out, null, 2);
}

