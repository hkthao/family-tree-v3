// image-proxy — tải hộ ảnh link ngoài cho trình duyệt đã đăng nhập (xuất sổ gia phả PDF cần nhúng ảnh mà site ngoài không gửi CORS).
// Lõi + các lớp an toàn ở core.ts. JWT bắt buộc (config.toml: verify_jwt = true).
import { CORS, err, preflight } from "../_shared/cors.ts";
import { ProxyError, proxyImage } from "./core.ts";

async function resolve(host: string): Promise<string[]> {
  const out: string[] = [];
  for (const type of ["A", "AAAA"] as const) {
    try {
      out.push(...(await Deno.resolveDns(host, type)));
    } catch {
      /* không có bản ghi loại này */
    }
  }
  return out;
}

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

/** Chỉ người ĐÃ ĐĂNG NHẬP (phiên người dùng thật). Khoá anon công khai cũng là JWT hợp lệ với gateway nên phải kiểm thêm ở đây. */
async function isSignedInUser(req: Request): Promise<boolean> {
  const auth = req.headers.get("authorization");
  if (!auth) return false;
  try {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { Authorization: auth, apikey: ANON_KEY } });
    if (!r.ok) return false;
    const u = await r.json();
    return typeof u?.id === "string";
  } catch {
    return false;
  }
}

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  if (req.method !== "POST") return err("Method not allowed", 405);
  if (!(await isSignedInUser(req))) return err("Cần đăng nhập.", 401);
  let url = "";
  try {
    const body = await req.json();
    url = typeof body?.url === "string" ? body.url : "";
  } catch {
    return err("Body không hợp lệ.");
  }
  if (!url) return err("Thiếu url.");
  try {
    const r = await proxyImage(url, { resolve, fetch });
    return new Response(r.bytes, {
      status: 200,
      headers: { ...CORS, "Content-Type": r.contentType, "Cache-Control": "private, max-age=3600" },
    });
  } catch (e) {
    if (e instanceof ProxyError) return err(e.message, e.status);
    return err("Không tải được ảnh.", 502);
  }
});
