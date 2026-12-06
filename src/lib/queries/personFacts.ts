import type { SupabaseClient } from "@supabase/supabase-js";

import { formatLunarAnniversary, formatLunarDate } from "@/lib/lunarDate";
import { supabase as defaultClient } from "@/lib/supabase";

import { t } from "@lingui/core/macro";

/**
 * Bảng `person_facts` chưa nằm trong database.types.ts (file sinh tự động, chạy `npm run db:types` khi đồng bộ với
 * DB sạch) nên dùng client không gắn kiểu cho riêng bảng này, như lib/queries/timeline.ts.
 *
 * RIÊNG TƯ: chỉ thành viên dòng họ đọc được (RLS). Không dùng ở trang chia sẻ công khai.
 */
type Client = SupabaseClient;
const TABLE = "person_facts";
const COLS = "id, clan_id, person_id, tag, fact_type, value, place, from_year, to_year, lunar_year, lunar_month, lunar_day, lunar_is_leap, note, sort";

/** Tag GEDCOM mà app lưu (không có `IDNO`: app không thu thập số định danh). */
export const FACT_TAGS = [
  "OCCU", "RESI", "EDUC", "RELI", "NATI", "PROP", "CAST", "DSCR", "NCHI",
  "CHR", "BAPM", "CREM", "EMIG", "IMMI", "NATU", "GRAD", "RETI", "PROB", "WILL", "CENS", "EVEN",
] as const;
export type FactTag = (typeof FACT_TAGS)[number];

/** Nhãn loại; hàm để `t` được gọi lúc hiển thị (đúng ngôn ngữ đang chọn). */
export function factLabel(tag: string): string {
  switch (tag) {
    case "OCCU": return t`Nghề nghiệp`;
    case "RESI": return t`Nơi ở`;
    case "EDUC": return t`Học vấn`;
    case "RELI": return t`Tôn giáo`;
    case "NATI": return t`Dân tộc / quốc tịch`;
    case "PROP": return t`Tài sản`;
    case "CAST": return t`Thành phần`;
    case "DSCR": return t`Đặc điểm`;
    case "NCHI": return t`Số con`;
    case "CHR": return t`Lễ rửa tội`;
    case "BAPM": return t`Lễ báp-têm`;
    case "CREM": return t`Hoả táng`;
    case "EMIG": return t`Di cư đi`;
    case "IMMI": return t`Nhập cư`;
    case "NATU": return t`Nhập quốc tịch`;
    case "GRAD": return t`Tốt nghiệp`;
    case "RETI": return t`Nghỉ hưu`;
    case "PROB": return t`Chứng thực di chúc`;
    case "WILL": return t`Di chúc`;
    case "CENS": return t`Điều tra dân số`;
    default: return t`Sự kiện khác`;
  }
}

/** Loại có giá trị là nội dung chính (nghề, tôn giáo…); các loại còn lại là sự kiện, nội dung phụ. */
export const ATTRIBUTE_TAGS: ReadonlySet<string> = new Set(["OCCU", "RESI", "EDUC", "RELI", "NATI", "PROP", "CAST", "DSCR", "NCHI"]);

export interface PersonFactRow {
  id: string;
  clan_id: string;
  person_id: string;
  tag: FactTag;
  fact_type: string | null;
  value: string | null;
  place: string | null;
  from_year: number | null;
  to_year: number | null;
  /** Ngày âm lịch (tuỳ chọn): người lớn tuổi thường chỉ nhớ năm hoặc ngày âm. Chỉ có năm, hoặc năm + tháng, đều được. */
  lunar_year: number | null;
  lunar_month: number | null;
  lunar_day: number | null;
  lunar_is_leap: boolean;
  note: string | null;
  sort: number;
}

export type PersonFactInput = Omit<PersonFactRow, "id" | "clan_id" | "person_id" | "sort"> & { sort?: number };

export async function listPersonFacts(
  clanId: string,
  personId: string,
  client: Client = defaultClient as unknown as Client,
): Promise<PersonFactRow[]> {
  const { data, error } = await client
    .from(TABLE)
    .select(COLS)
    .eq("clan_id", clanId)
    .eq("person_id", personId)
    .order("sort", { ascending: true })
    .order("from_year", { ascending: true, nullsFirst: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as PersonFactRow[];
}

export async function createPersonFact(
  clanId: string,
  personId: string,
  input: PersonFactInput,
  client: Client = defaultClient as unknown as Client,
): Promise<void> {
  const { error } = await client.from(TABLE).insert({ clan_id: clanId, person_id: personId, ...input });
  if (error) throw new Error(error.message);
}

export async function updatePersonFact(
  id: string,
  input: PersonFactInput,
  client: Client = defaultClient as unknown as Client,
): Promise<void> {
  const { error } = await client.from(TABLE).update(input).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function deletePersonFact(id: string, client: Client = defaultClient as unknown as Client): Promise<void> {
  const { error } = await client.from(TABLE).delete().eq("id", id);
  if (error) throw new Error(error.message);
}

/** Khoảng năm hiển thị: "1428–1433", "từ 1440", "đến 1500", "1450". */
export function yearsLabel(from: number | null, to: number | null): string {
  if (from && to) return from === to ? String(from) : `${from}–${to}`;
  if (from) return t`từ ${from}`;
  if (to) return t`đến ${to}`;
  return "";
}

/** Ngày âm hiển thị: "15/4 nhuận ÂL — năm Canh Thân" khi có năm; chỉ tháng/ngày thì "15/4 âm lịch". */
export function lunarLabel(r: Pick<PersonFactRow, "lunar_year" | "lunar_month" | "lunar_day" | "lunar_is_leap">): string {
  if (r.lunar_year) {
    return formatLunarDate({ year: r.lunar_year, month: r.lunar_month ?? undefined, day: r.lunar_day ?? undefined, isLeap: r.lunar_is_leap });
  }
  return formatLunarAnniversary({ month: r.lunar_month ?? undefined, day: r.lunar_day ?? undefined, isLeap: r.lunar_is_leap });
}
