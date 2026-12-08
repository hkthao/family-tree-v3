/**
 * Chủ đề giao diện (docs/plan-chu-de-giao-dien.md). Dữ liệu nằm trong bảng `themes` do admin hệ thống quản lý;
 * mã chỉ giữ bộ giải (resolve.ts), bộ áp (css.ts) và một chủ đề gốc dự phòng (builtin.ts).
 */
export type ThemeStatus = "draft" | "published" | "archived";
export type ThemeMode = "auto" | "fixed" | "off";
export type ThemeScheme = "light" | "dark";

/** Một khoảng ngày bật chủ đề. Có `y` ở cả hai đầu = chỉ chạy đúng khoảng năm đó; không có = lặp hằng năm. */
export interface ScheduleRange {
  calendar: "solar" | "lunar";
  from: { y?: number; m: number; d: number };
  to: { y?: number; m: number; d: number };
  repeat?: "once" | "yearly";
}

export type ThemeTokenMap = Record<string, string>;

export interface Theme {
  id: string;
  slug: string;
  name: string;
  nameEn?: string | null;
  status: ThemeStatus;
  /** Cao hơn thắng khi hai chủ đề cùng trong lịch. */
  priority: number;
  schedule: ScheduleRange[];
  tokens: Partial<Record<ThemeScheme, ThemeTokenMap>>;
  slots: Record<string, unknown>;
  greeting: Record<string, unknown>;
  countdown: Record<string, unknown>;
  version: number;
}

/** Cách dòng họ chọn chủ đề (clans.theme_mode / theme_id). */
export interface ClanThemeChoice {
  mode: ThemeMode;
  /** Chỉ dùng khi mode = "fixed". */
  themeId?: string | null;
}
