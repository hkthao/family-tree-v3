/**
 * image-proxy — lõi thuần (không import Deno-only) để test được bằng vitest.
 *
 * Vì sao có: xuất sổ gia phả PDF cần NHÚNG ảnh, và trình duyệt chỉ đọc được ảnh của site khác khi site đó gửi header CORS.
 * Ảnh link ngoài (cổng thông tin nhà nước, báo, họ tộc…) hầu hết KHÔNG có CORS → ảnh biến mất khỏi PDF. Hàm này tải hộ ảnh
 * ở phía máy chủ rồi trả lại cho trình duyệt đã đăng nhập.
 *
 * An toàn (đây là "máy tải URL hộ" nên phải chặt):
 *  - chỉ https; chặn IP literal / tên miền trỏ vào địa chỉ nội bộ (loopback, riêng tư, link-local, CGNAT, metadata cloud);
 *  - theo chuyển hướng tối đa 3 lần, kiểm lại MỌI chặng;
 *  - chỉ nhận Content-Type ảnh (không SVG), tối đa 8 MB, hết giờ sau 10 giây;
 *  - gateway bắt buộc JWT (config.toml verify_jwt = true).
 */

export const MAX_BYTES = 8 * 1024 * 1024;
export const MAX_REDIRECTS = 3;
export const TIMEOUT_MS = 10_000;

export class ProxyError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

/** true nếu địa chỉ IP thuộc dải không được phép gọi từ máy chủ. */
export function isBlockedIp(ip: string): boolean {
  const v = ip.toLowerCase();
  if (v.includes(":")) {
    if (v === "::" || v === "::1") return true;
    if (v.startsWith("fe8") || v.startsWith("fe9") || v.startsWith("fea") || v.startsWith("feb")) return true; // fe80::/10
    if (v.startsWith("fc") || v.startsWith("fd")) return true; // fc00::/7
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(v);
    if (mapped) return isBlockedIp(mapped[1]);
    return false;
  }
  const p = v.split(".").map(Number);
  if (p.length !== 4 || p.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [a, b] = p;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) || // CGNAT
    (a === 169 && b === 254) || // link-local + metadata cloud
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224 // multicast + reserved
  );
}

const IP_LITERAL = /^(\[?[0-9a-f:]+\]?|\d+\.\d+\.\d+\.\d+)$/i;

export interface ProxyDeps {
  /** Phân giải tên miền → danh sách IP (A + AAAA). */
  resolve: (host: string) => Promise<string[]>;
  fetch: typeof fetch;
}

/** Kiểm tra một chặng URL; ném ProxyError nếu không được phép. */
export async function assertAllowedUrl(url: URL, resolve: ProxyDeps["resolve"]): Promise<void> {
  if (url.protocol !== "https:") throw new ProxyError("Chỉ nhận liên kết https.");
  if (url.username || url.password) throw new ProxyError("Liên kết không hợp lệ.");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".internal") || host.endsWith(".local"))
    throw new ProxyError("Địa chỉ không được phép.", 403);
  if (IP_LITERAL.test(url.hostname)) {
    if (isBlockedIp(host)) throw new ProxyError("Địa chỉ không được phép.", 403);
    return;
  }
  let ips: string[] = [];
  try {
    ips = await resolve(host);
  } catch {
    throw new ProxyError("Không phân giải được tên miền ảnh.", 502);
  }
  if (!ips.length) throw new ProxyError("Không phân giải được tên miền ảnh.", 502);
  if (ips.some(isBlockedIp)) throw new ProxyError("Địa chỉ không được phép.", 403);
}

export interface ProxyResult {
  contentType: string;
  bytes: Uint8Array;
}

export async function proxyImage(rawUrl: string, deps: ProxyDeps): Promise<ProxyResult> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new ProxyError("Liên kết không hợp lệ.");
  }
  if (rawUrl.length > 2000) throw new ProxyError("Liên kết quá dài.");

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertAllowedUrl(url, deps.resolve);
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
    let res: Response;
    try {
      res = await deps.fetch(url, {
        redirect: "manual",
        signal: ctl.signal,
        headers: { "User-Agent": "dong-ho-viet-image-proxy/1", Accept: "image/jpeg,image/png,image/webp,image/gif,*/*;q=0.1" },
      });
    } catch {
      clearTimeout(timer);
      throw new ProxyError("Không tải được ảnh (hết giờ hoặc bị từ chối).", 502);
    }
    if (res.status >= 300 && res.status < 400) {
      clearTimeout(timer);
      const loc = res.headers.get("location");
      if (!loc) throw new ProxyError("Chuyển hướng không hợp lệ.", 502);
      url = new URL(loc, url);
      continue;
    }
    if (res.status !== 200) {
      clearTimeout(timer);
      throw new ProxyError(`Máy chủ ảnh trả về ${res.status}.`, 502);
    }
    const type = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    if (!type.startsWith("image/") || type === "image/svg+xml") {
      clearTimeout(timer);
      await res.body?.cancel();
      throw new ProxyError("Liên kết không trả về ảnh hợp lệ.", 415);
    }
    const declared = Number(res.headers.get("content-length") ?? 0);
    if (declared > MAX_BYTES) {
      clearTimeout(timer);
      await res.body?.cancel();
      throw new ProxyError("Ảnh quá lớn (tối đa 8 MB).", 413);
    }
    const reader = res.body?.getReader();
    if (!reader) {
      clearTimeout(timer);
      throw new ProxyError("Không đọc được ảnh.", 502);
    }
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > MAX_BYTES) {
          await reader.cancel();
          throw new ProxyError("Ảnh quá lớn (tối đa 8 MB).", 413);
        }
        chunks.push(value);
      }
    } finally {
      clearTimeout(timer);
    }
    const bytes = new Uint8Array(size);
    let off = 0;
    for (const c of chunks) {
      bytes.set(c, off);
      off += c.length;
    }
    return { contentType: type, bytes };
  }
  throw new ProxyError("Quá nhiều lần chuyển hướng.", 502);
}
