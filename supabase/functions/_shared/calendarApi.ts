// Dữ liệu trả cho app Lịch Họ Việt. Không import gì để vitest của repo test trực tiếp được.
// Ngày giỗ và sự kiện âm lịch giữ nguyên âm; app tự đổi sang dương.

export interface ApiPerson {
  id: string;
  full_name: string;
  generation: number | null;
  branch_id: string | null;
  is_living: boolean | null;
  birth_date: string | null;
  birth_date_precision: string | null;
  death_anniv_lunar_month: number | null;
  death_anniv_lunar_day: number | null;
  death_anniv_lunar_is_leap: boolean | null;
}
export interface ApiCustomEvent {
  id: string;
  title: string;
  date_solar: string | null;
  lunar_year: number | null;
  lunar_month: number | null;
  lunar_day: number | null;
  lunar_is_leap: boolean | null;
  is_yearly: boolean;
  created_at: string | null;
}
export interface ApiEvent {
  id: string;
  type: "gio" | "birthday" | "event";
  title: string;
  calendar: "lunar" | "solar";
  month: number;
  day: number;
  leap?: boolean;
  year?: number;
  /** Sự kiện một lần không ghi năm: lần đầu kể từ ngày tạo. */
  since?: string;
  yearly: boolean;
  generation?: number;
  branch?: string;
  url?: string;
}

const ISO = /^(\d{4})-(\d{2})-(\d{2})/;

export function buildCalendarPayload(input: {
  clan: { id: string; name: string; generation_offset: number | null };
  role: string;
  persons: ApiPerson[];
  branches: { id: string; name: string }[];
  events: ApiCustomEvent[];
  appBaseUrl: string;
}) {
  const { clan, persons } = input;
  const branchName = new Map(input.branches.map((b) => [b.id, b.name]));
  const offset = clan.generation_offset ?? 0;
  const events: ApiEvent[] = [];

  for (const p of persons) {
    const about = {
      ...(p.generation ? { generation: p.generation - offset } : {}),
      ...(p.branch_id && branchName.has(p.branch_id) ? { branch: branchName.get(p.branch_id)! } : {}),
      url: `${input.appBaseUrl}/clans/${clan.id}/people/${p.id}`,
    };
    // Chỉ biết năm hoặc tháng thì ngày lưu là số giữ chỗ (01), không phải sinh nhật.
    const exact = !p.birth_date_precision || p.birth_date_precision === "day";
    const born = p.is_living && exact ? ISO.exec(p.birth_date ?? "") : null;
    if (born) {
      events.push({ id: `birthday-${p.id}`, type: "birthday", title: `Sinh nhật ${p.full_name}`, calendar: "solar", month: Number(born[2]), day: Number(born[3]), year: Number(born[1]), yearly: true, ...about });
    }
    if (!p.is_living && p.death_anniv_lunar_month && p.death_anniv_lunar_day) {
      events.push({ id: `gio-${p.id}`, type: "gio", title: `Giỗ ${p.full_name}`, calendar: "lunar", month: p.death_anniv_lunar_month, day: p.death_anniv_lunar_day, leap: !!p.death_anniv_lunar_is_leap, yearly: true, ...about });
    }
  }

  for (const e of input.events) {
    const base = { id: `event-${e.id}`, type: "event" as const, title: e.title, yearly: e.is_yearly };
    const solar = ISO.exec(e.date_solar ?? "");
    if (solar) {
      events.push({ ...base, calendar: "solar", month: Number(solar[2]), day: Number(solar[3]), year: Number(solar[1]) });
    } else if (e.lunar_month && e.lunar_day) {
      events.push({ ...base, calendar: "lunar", month: e.lunar_month, day: e.lunar_day, leap: !!e.lunar_is_leap, ...(e.lunar_year ? { year: e.lunar_year } : {}), ...(!e.is_yearly && !e.lunar_year && e.created_at ? { since: e.created_at.slice(0, 10) } : {}) });
    }
  }

  return { version: 1, clan: { id: clan.id, name: clan.name }, role: input.role, events };
}
