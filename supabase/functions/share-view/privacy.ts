/**
 * Quy tắc người còn sống / trẻ em khi xem công khai hoặc qua link chia sẻ. `showLiving` = clans.share_show_living
 * (mặc định tắt). Không import Deno-only nên test được bằng vitest.
 */

export interface LivingFields {
  is_living: boolean;
  birth_date?: string | null;
  birth_lunar_year?: number | null;
}

/** Chắc chắn đã đủ 16 tuổi. Không rõ năm sinh thì coi như CHƯA (có thể là trẻ em). */
export function knownAdult(p: LivingFields, now = new Date()): boolean {
  const year = p.birth_date ? Number(p.birth_date.slice(0, 4)) : (p.birth_lunar_year ?? null);
  return year != null && now.getFullYear() - year > 16;
}

/** Được hiện ảnh, ngày sinh, thành tích của người này không. */
export function canShowPerson(p: LivingFields, showLiving: boolean): boolean {
  return !p.is_living || (showLiving && knownAdult(p));
}

/** Bỏ ảnh / video nhúng trong bài viết (markdown, HTML và khối ```heritage-video). */
export function stripMedia(body: string | null): string {
  return (body ?? "")
    .replace(/```heritage-video[\s\S]*?```/g, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/<(img|video|iframe)\b[^>]*>(?:<\/\1>)?/gi, "");
}
