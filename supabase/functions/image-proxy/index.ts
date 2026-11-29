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

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  if (req.method !== "POST") return err("Method not allowed", 405);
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
