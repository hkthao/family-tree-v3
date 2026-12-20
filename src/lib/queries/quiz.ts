import { isFeatureEnabled } from "@/lib/clanFeatures";
import { spouseIndex } from "@/lib/kinship";
import type { QuizData } from "@/lib/quiz/generate";
import { supabase } from "@/lib/supabase";

const MAX = 9999;

/** Dữ liệu sinh câu hỏi, đọc bằng quyền của người đang đăng nhập (RLS). */
export async function getQuizData(clanId: string, disabled: string[] = []): Promise<QuizData> {
  const on = (key: "graves" | "heritage" | "honor") => isFeatureEnabled(disabled, key);
  const [pq, fq, rq, oq, bq, brq, hq, hoq, mq, eq] = await Promise.all([
    supabase
      .from("persons")
      .select("id, full_name, gender, birth_date, birth_family_id, birth_order, generation, is_living, is_root, death_anniv_lunar_month, death_anniv_lunar_day, branch_id, courtesy_name, posthumous_name, nickname, birth_place, occupation, education, death_date")
      .eq("clan_id", clanId)
      .is("deleted_at", null)
      .range(0, MAX),
    supabase.from("families").select("id, husband_id, wife_id").eq("clan_id", clanId).is("deleted_at", null).range(0, MAX),
    supabase.from("resting_places").select("id, location_name, address").eq("clan_id", clanId).is("deleted_at", null).range(0, MAX),
    supabase.from("resting_place_occupants").select("person_id, resting_place_id").eq("clan_id", clanId).range(0, MAX),
    supabase.from("clan_book_texts").select("origin_place, ancestral_hall, chief_name, compiled_year").eq("clan_id", clanId).maybeSingle(),
    supabase.from("branches").select("id, name, head_person_id, ancestral_house").eq("clan_id", clanId).is("deleted_at", null),
    supabase.from("heritage_items").select("id, title, built_year, location_name, address").eq("clan_id", clanId).eq("status", "active").is("deleted_at", null),
    supabase.from("honor_entries").select("id, person_id, category, occurred_on").eq("clan_id", clanId).is("deleted_at", null),
    supabase.from("clan_timeline_milestones").select("id, title, year").eq("clan_id", clanId).eq("on_clan", true),
    supabase.from("events").select("id, title, lunar_day, lunar_month, related_person_id").eq("clan_id", clanId),
  ]);
  if (pq.error) throw new Error(pq.error.message);
  if (fq.error) throw new Error(fq.error.message);

  const families = fq.data ?? [];
  const familyById = new Map(families.map((f) => [f.id, f]));
  const spouses = spouseIndex(families);
  // Mộ phần và chữ trong phả có thể bị tắt hoặc không được xem: khi đó chỉ bỏ mảng câu hỏi ấy.
  // Không lấy tên mộ vì thường chứa tên người, lộ đáp án.
  const placeById = new Map((rq.data ?? []).map((r) => [r.id, (r.location_name || r.address || "").trim()]));
  const book = bq.data;

  return {
    persons: (pq.data ?? []).map((p) => {
      const fam = p.birth_family_id ? familyById.get(p.birth_family_id) : null;
      return {
        id: p.id,
        full_name: p.full_name,
        gender: p.gender as "M" | "F",
        birth_year: p.birth_date ? Number(p.birth_date.slice(0, 4)) : null,
        birth_order: p.birth_order,
        father_id: fam?.husband_id ?? null,
        mother_id: fam?.wife_id ?? null,
        spouse_ids: spouses.get(p.id),
        generation: p.generation,
        is_living: p.is_living,
        is_root: p.is_root,
        gio_month: p.death_anniv_lunar_month,
        gio_day: p.death_anniv_lunar_day,
        branch_id: p.branch_id,
        courtesy_name: p.courtesy_name,
        posthumous_name: p.posthumous_name,
        nickname: p.nickname,
        birth_place: p.birth_place,
        occupation: p.occupation,
        education: p.education,
        death_year: p.death_date ? Number(p.death_date.slice(0, 4)) : null,
      };
    }),
    graves: (on("graves") ? (oq.data ?? []) : []).flatMap((o) => {
      const place = placeById.get(o.resting_place_id);
      return place && o.person_id ? [{ person_id: o.person_id, place }] : [];
    }),
    book: {
      origin_place: book?.origin_place?.trim() || null,
      ancestral_hall: book?.ancestral_hall?.trim() || null,
      chief_name: book?.chief_name?.trim() || null,
      compiled_year: Number(book?.compiled_year) || null,
    },
    branches: brq.data ?? [],
    heritage: (on("heritage") ? (hq.data ?? []) : []).map((h) => ({
      id: h.id,
      title: h.title,
      built_year: h.built_year,
      location: (h.location_name || h.address || "").trim() || null,
    })),
    honors: (on("honor") ? (hoq.data ?? []) : []).flatMap((h) =>
      h.person_id ? [{ id: h.id, person_id: h.person_id, category: h.category, year: h.occurred_on ? Number(h.occurred_on.slice(0, 4)) : null }] : [],
    ),
    milestones: mq.data ?? [],
    // Sự kiện gắn với một người (giỗ, sinh nhật) đã có mảng riêng hoặc là chuyện riêng tư.
    events: (eq.data ?? []).flatMap((e) =>
      !e.related_person_id && e.lunar_day && e.lunar_month ? [{ id: e.id, title: e.title, lunar_day: e.lunar_day, lunar_month: e.lunar_month }] : [],
    ),
  };
}
