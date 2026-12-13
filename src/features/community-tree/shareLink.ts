/** Trang chỉ xem của Đại gia phả: ai có link cũng xem được, không cần đăng nhập. */
export const COMMUNITY_SHARE_PATH = "/xem/dai-gia-pha";

export function communityShareUrl(personId?: string | null): string {
  const url = new URL(COMMUNITY_SHARE_PATH, window.location.origin);
  if (personId) url.searchParams.set("p", personId);
  return url.toString();
}
