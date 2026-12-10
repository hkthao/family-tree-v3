import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { pickYear, type GFamily, type GPerson } from "@/lib/genealogy/analysis";
import { supabase as defaultClient } from "@/lib/supabase";

type Client = SupabaseClient<Database>;

const FETCH_MAX = 9999;

/**
 * Nạp người + gia đình của một dòng họ ở dạng gọn cho phân tích gia phả học (thống kê, kiểm tra bất thường, ước năm sinh).
 * Chỉ dành cho thành viên (đọc bảng gốc, gồm các cột học vị / nghề nghiệp / hoàn cảnh mất).
 */
export async function getGenealogyAuditData(
  clanId: string,
  client: Client = defaultClient,
): Promise<{ persons: GPerson[]; families: GFamily[] }> {
  const cols =
    "id, full_name, gender, is_living, birth_date, death_date, birth_lunar_year, death_lunar_year, lifespan_years, birth_order, birth_family_id, death_anniv_lunar_month, education, occupation, death_circumstance";
  const [{ data: persons, error: pErr }, { data: families, error: fErr }] =
    await Promise.all([
      client
        .from("persons")
        .select(cols)
        .eq("clan_id", clanId)
        .is("deleted_at", null)
        .range(0, FETCH_MAX),
      client
        .from("families")
        .select("id, husband_id, wife_id, union_type")
        .eq("clan_id", clanId)
        .is("deleted_at", null)
        .range(0, FETCH_MAX),
    ]);
  if (pErr) throw new Error(pErr.message);
  if (fErr) throw new Error(fErr.message);

  return {
    persons: (persons ?? []).map((p) => ({
      id: p.id,
      full_name: p.full_name,
      gender: p.gender as "M" | "F",
      is_living: p.is_living,
      birth_year: pickYear(p.birth_date, p.birth_lunar_year),
      death_year: pickYear(p.death_date, p.death_lunar_year),
      lifespan_years: p.lifespan_years,
      birth_order: p.birth_order,
      birth_family_id: p.birth_family_id,
      death_circumstance: p.death_circumstance as GPerson["death_circumstance"],
      education: p.education,
      occupation: p.occupation,
      has_anniversary: p.death_anniv_lunar_month != null,
    })),
    families: (families ?? []) as GFamily[],
  };
}
