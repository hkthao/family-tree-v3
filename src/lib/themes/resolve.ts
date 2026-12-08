import { activeRange, spanDays } from "./schedule";
import type { ClanThemeChoice, Theme } from "./types";

/**
 * Chủ đề đang hiệu lực của một dòng họ tại `date` — MỘT hàm duy nhất cho app và trang chia sẻ.
 *  - mode "off"   → null (giao diện mặc định)
 *  - mode "fixed" → chủ đề đã chọn, bất kể lịch (nếu còn đăng); không có → null
 *  - mode "auto"  → trong các chủ đề ĐÃ ĐĂNG đang trong lịch, ưu tiên cao hơn thắng; hoà thì khoảng ngày ngắn hơn; hoà nữa thì slug.
 *                   Không chủ đề nào trong lịch → null (hết khoảng ngày tự về mặc định).
 * Chủ đề nháp / lưu trữ không bao giờ được chọn.
 */
export function resolveTheme(
  choice: ClanThemeChoice,
  themes: Theme[],
  date: Date,
): Theme | null {
  const live = themes.filter((t) => t.status === "published");
  if (choice.mode === "off") return null;
  if (choice.mode === "fixed")
    return live.find((t) => t.id === choice.themeId) ?? null;

  let best: { theme: Theme; span: number } | null = null;
  for (const t of live) {
    const r = activeRange(t.schedule, date);
    if (!r) continue;
    const span = spanDays(r);
    if (
      !best ||
      t.priority > best.theme.priority ||
      (t.priority === best.theme.priority &&
        (span < best.span || (span === best.span && t.slug < best.theme.slug)))
    ) {
      best = { theme: t, span };
    }
  }
  return best?.theme ?? null;
}
