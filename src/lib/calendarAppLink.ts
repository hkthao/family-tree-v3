/**
 * Nối app Lịch Họ Việt: app chuyển người dùng tới `/ket-noi-lich`, họ đăng nhập rồi bấm "Cho phép",
 * trang này trả về app một token riêng chỉ đọc được lịch (Edge Function `calendar-api`).
 */

const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);
const STATE_RE = /^[A-Za-z0-9_-]{16,128}$/;

export interface AppLinkRequest {
  redirectUri: URL;
  state: string;
}

/**
 * Chỉ gửi token tới địa chỉ app đã khai trong `VITE_CALENDAR_APP_ORIGINS` (cách nhau bằng dấu phẩy).
 * App cài trên máy tính nhận kết quả ở cổng tạm `http://127.0.0.1:<cổng>/` (RFC 8252): kết quả không rời
 * máy người dùng. Địa chỉ loopback dạng khác chỉ được nhận khi đang chạy dev.
 */
export function parseAppLinkRequest(
  search: URLSearchParams,
  allowedOrigins: string,
  dev: boolean,
): AppLinkRequest | null {
  const state = search.get("state") ?? "";
  if (!STATE_RE.test(state)) return null;
  let url: URL;
  try {
    url = new URL(search.get("redirect_uri") ?? "");
  } catch {
    return null;
  }
  if (url.username || url.password) return null;
  const allowed = allowedOrigins
    .split(",")
    .map((o) => o.trim().replace(/\/$/, ""))
    .filter(Boolean);
  const local = dev && LOOPBACK.has(url.hostname) && url.protocol === "http:";
  const desktop =
    url.protocol === "http:" &&
    url.hostname === "127.0.0.1" &&
    url.port !== "" &&
    url.pathname === "/";
  if (!local && !desktop && !(url.protocol === "https:" && allowed.includes(url.origin)))
    return null;
  return { redirectUri: url, state };
}

/** Kết quả đặt sau dấu # để không lên máy chủ nào và không nằm trong nhật ký truy cập. */
export function appReturnUrl(
  req: AppLinkRequest,
  result:
    | { error: "access_denied" }
    | { token: string; api: string; clan: string; clanId: string; role: string },
): string {
  const params = new URLSearchParams({ state: req.state, ...result });
  return `${req.redirectUri.origin}${req.redirectUri.pathname}#ket-noi&${params.toString()}`;
}
