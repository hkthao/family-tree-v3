import { describe, expect, it } from "vitest";

import { assertAllowedUrl, isBlockedIp, MAX_BYTES, ProxyError, proxyImage } from "../../../supabase/functions/image-proxy/core";

const PUBLIC = async () => ["93.184.216.34"];
const png = new Uint8Array([137, 80, 78, 71, 1, 2, 3]);
const resp = (body: BodyInit | null, init: ResponseInit = {}) => new Response(body, { status: 200, headers: { "content-type": "image/png" }, ...init });
const deps = (fetchImpl: (u: URL) => Promise<Response>, resolve = PUBLIC) => ({ resolve, fetch: ((u: URL) => fetchImpl(u)) as unknown as typeof fetch });

describe("isBlockedIp", () => {
  it("chặn loopback, riêng tư, link-local/metadata, CGNAT, IPv6 nội bộ; cho IP công cộng", () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "224.0.0.1", "::1", "fe80::1", "fd00::1", "::ffff:10.0.0.1"])
      expect(isBlockedIp(ip), ip).toBe(true);
    for (const ip of ["93.184.216.34", "8.8.8.8", "172.32.0.1", "2606:4700::1"]) expect(isBlockedIp(ip), ip).toBe(false);
  });
});

describe("assertAllowedUrl", () => {
  const ok = (u: string, r = PUBLIC) => assertAllowedUrl(new URL(u), r);
  it("chỉ https, không user:pass, không localhost / IP nội bộ / tên miền trỏ vào IP nội bộ", async () => {
    await expect(ok("http://a.vn/x.jpg")).rejects.toThrow(ProxyError);
    await expect(ok("https://u:p@a.vn/x.jpg")).rejects.toThrow();
    await expect(ok("https://localhost/x.jpg")).rejects.toThrow();
    await expect(ok("https://127.0.0.1/x.jpg")).rejects.toThrow();
    await expect(ok("https://[::1]/x.jpg")).rejects.toThrow();
    await expect(ok("https://metadata.internal/x")).rejects.toThrow();
    await expect(ok("https://evil.example/x.jpg", async () => ["10.0.0.5"])).rejects.toThrow();
    await expect(ok("https://mixed.example/x.jpg", async () => ["93.184.216.34", "192.168.0.1"])).rejects.toThrow();
    await expect(ok("https://a.vn/x.jpg")).resolves.toBeUndefined();
  });
});

describe("proxyImage", () => {
  it("trả bytes + content-type của ảnh", async () => {
    const r = await proxyImage("https://a.vn/x.png", deps(async () => resp(png)));
    expect(r.contentType).toBe("image/png");
    expect(Array.from(r.bytes)).toEqual(Array.from(png));
  });
  it("theo chuyển hướng nhưng kiểm lại từng chặng: chuyển tới IP nội bộ bị chặn", async () => {
    const calls: string[] = [];
    const d = deps(async (u) => {
      calls.push(u.href);
      return u.hostname === "a.vn" ? new Response(null, { status: 302, headers: { location: "https://169.254.169.254/latest/meta-data" } }) : resp(png);
    });
    await expect(proxyImage("https://a.vn/x.png", d)).rejects.toThrow(/không được phép/);
    expect(calls).toEqual(["https://a.vn/x.png"]);
  });
  it("chuyển hướng hợp lệ (cùng site) vẫn lấy được ảnh; quá 3 lần thì từ chối", async () => {
    let n = 0;
    const ok = await proxyImage("https://a.vn/1", deps(async (u) => (u.pathname === "/2" ? resp(png) : new Response(null, { status: 301, headers: { location: "/2" } }))));
    expect(ok.contentType).toBe("image/png");
    const loop = deps(async () => new Response(null, { status: 302, headers: { location: `/${++n}` } }));
    await expect(proxyImage("https://a.vn/0", loop)).rejects.toThrow(/Quá nhiều/);
  });
  it("từ chối: không phải ảnh, SVG, quá lớn, mã lỗi HTTP", async () => {
    await expect(proxyImage("https://a.vn/x", deps(async () => resp("<html>", { headers: { "content-type": "text/html" } })))).rejects.toThrow(/không trả về ảnh/);
    await expect(proxyImage("https://a.vn/x", deps(async () => resp("<svg/>", { headers: { "content-type": "image/svg+xml" } })))).rejects.toThrow(/không trả về ảnh/);
    await expect(proxyImage("https://a.vn/x", deps(async () => resp(png, { headers: { "content-type": "image/png", "content-length": String(MAX_BYTES + 1) } })))).rejects.toThrow(/quá lớn/);
    await expect(proxyImage("https://a.vn/x", deps(async () => resp(null, { status: 404 })))).rejects.toThrow(/404/);
  });
  it("URL rác / quá dài bị từ chối trước khi gọi mạng", async () => {
    let called = false;
    const d = deps(async () => ((called = true), resp(png)));
    await expect(proxyImage("không phải url", d)).rejects.toThrow();
    await expect(proxyImage(`https://a.vn/${"x".repeat(2100)}`, d)).rejects.toThrow(/quá dài/);
    expect(called).toBe(false);
  });
});
