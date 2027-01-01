#!/usr/bin/env node
/**
 * Sinh trang Chính sách riêng tư + Điều khoản sử dụng TĨNH cho landing (donghoviet.thaohk.com) TỪ CHÍNH nội dung
 * của app (src/pages/PrivacyPolicy.tsx, TermsOfUse.tsx) — một nguồn duy nhất, không lệch nhau. Landing không trỏ sang app:
 * liên kết giữa hai trang là nội bộ, "Liên hệ" thành email, các liên kết vào chức năng của app thành chữ thường.
 *
 * Chạy: `node scripts/build-landing-legal.mjs` (sau khi sửa hai trang TSX). Test src/test/lib/landingLegal.test.ts
 * báo đỏ nếu file đã sinh không khớp nguồn.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://donghoviet.thaohk.com";
const EMAIL = "support@thaohk.com";

const PAGES = [
  {
    src: "src/pages/PrivacyPolicy.tsx",
    out: "landing/chinh-sach-rieng-tu.html",
    path: "/chinh-sach-rieng-tu.html",
    title: "Chính sách riêng tư",
    description:
      "Dòng Họ Việt lưu những dữ liệu nào, dùng vào việc gì, gửi đi đâu, giữ bao lâu và bạn có những quyền gì với dữ liệu của mình.",
  },
  {
    src: "src/pages/TermsOfUse.tsx",
    out: "landing/dieu-khoan-su-dung.html",
    path: "/dieu-khoan-su-dung.html",
    title: "Điều khoản sử dụng",
    description:
      "Quy định khi dùng Dòng Họ Việt: tài khoản, dữ liệu gia phả, nội dung bạn đăng, những điều không được làm và trách nhiệm.",
  },
];

/** JSX của một trang → HTML thuần (chỉ hỗ trợ đúng các dạng đang dùng; gặp dạng lạ thì dừng, đừng đoán). */
function tsxToHtml(src) {
  const updated = src.match(/const UPDATED = "([^"]+)"/)[1];
  const intro = src.match(/\{`(Cập nhật \$\{UPDATED\}[^`]*)`\}/)[1].replace("${UPDATED}", updated);
  const sections = [...src.matchAll(/<Section title="([^"]+)">([\s\S]*?)<\/Section>/g)].map((m) => {
    let h = m[2];
    h = h.replace(/\{" "\}/g, " ");
    // Liên kết nội bộ app → liên kết landing / email / chữ thường.
    h = h.replace(/<Link to="([^"]+)"[^>]*>([\s\S]*?)<\/Link>/g, (_, to, text) => {
      if (to === "/chinh-sach-rieng-tu") return `<a href="/chinh-sach-rieng-tu.html">${text}</a>`;
      if (to === "/dieu-khoan-su-dung") return `<a href="/dieu-khoan-su-dung.html">${text}</a>`;
      if (to === "/lien-he") return `<a href="mailto:${EMAIL}">${text}</a>`;
      return text; // /account … là chức năng trong app: chỉ nhắc tên
    });
    h = h.replace(/ className="[^"]*"/g, "");
    h = h.replace(/\s+/g, " ").replace(/> </g, "><").replace(/\s+<\/a>/g, "</a>").trim();
    if (/[{}]/.test(h)) throw new Error(`JSX lạ trong mục "${m[1]}": ${h.match(/.{0,40}[{}].{0,40}/)[0]}`);
    return `<h2>${m[1]}</h2>\n${h.replace(/(<\/p>|<\/ul>)/g, "$1\n")}`;
  });
  return { intro, body: sections.join("\n") };
}

function shell({ path, title, description, intro, body }) {
  const index = readFileSync(join(root, "landing/index.html"), "utf8");
  const css = index.match(/<style>([\s\S]*?)<\/style>/)[1];
  const themeScript = index.match(/<script>\s*\(function \(\) \{\s*try \{\s*var v = localStorage[\s\S]*?<\/script>/)[0];
  const sprite = index.match(/<svg width="0" height="0"[\s\S]*?<\/svg>/)[0];
  const umami = index.match(/<script defer src="https:\/\/analytics[\s\S]*?<\/script>/)[0];
  // Chân trang và thanh tab của trang chủ, bỏ các nút sang app (trang pháp lý không trỏ sang giapha.thaohk.com).
  const footer = index
    .match(/<footer[\s\S]*?<\/footer>/)[0]
    .replace(/\s*<a [^>]*data-cta="[^"]*"[^>]*>[^<]*<\/a>/g, "")
    .replace(/<span>Ảnh gia đình[^<]*<\/span>/, "<span>Hình hoa: Pngtree</span>");
  const tabbar = index.match(/<nav class="tabbar"[\s\S]*?<\/nav>/)[0].replace(' class="on" aria-current="page"', ' aria-label="Trang chủ"');
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  const url = `${SITE}${path}`;
  const ld = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: `${title} | Dòng Họ Việt`,
    url,
    inLanguage: "vi",
    isPartOf: { "@type": "WebSite", name: "Dòng Họ Việt", url: `${SITE}/` },
  };
  const tab = (p, label) =>
    p === path ? `<strong>${label}</strong>` : `<a href="${p}">${label}</a>`;
  return `<!doctype html>
<html lang="vi">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <meta name="theme-color" content="#7A2230" />
    <link rel="icon" type="image/svg+xml" href="/assets/app-icon.svg" />
    <link rel="apple-touch-icon" sizes="180x180" href="/assets/app-icon-180.png" />
    ${umami}
    <title>${esc(title)} | Dòng Họ Việt</title>
    <meta name="description" content="${esc(description)}" />
    <link rel="canonical" href="${url}" />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="${url}" />
    <meta property="og:site_name" content="Dòng Họ Việt" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:image" content="${SITE}/assets/og-banner.png" />
    <meta property="og:locale" content="vi_VN" />
    <link rel="preload" href="/assets/fonts/be-vietnam-pro-400-vietnamese.woff2" as="font" type="font/woff2" crossorigin />
    <link rel="preload" href="/assets/fonts/be-vietnam-pro-400-latin.woff2" as="font" type="font/woff2" crossorigin />
    <link rel="preload" href="/assets/fonts/noto-serif-400-700-vietnamese.woff2" as="font" type="font/woff2" crossorigin />
    <link rel="preload" href="/assets/fonts/noto-serif-400-700-latin.woff2" as="font" type="font/woff2" crossorigin />
    <link rel="stylesheet" href="/assets/fonts/fonts.css" />
    ${themeScript}
    <style>${css}
.article { max-width: 760px; margin: 0 auto; padding: 2.6rem 1.4rem 1rem; }
.article h1 { font-size: clamp(1.7rem, 4.6vw, 2.4rem); margin-bottom: .8rem; }
.article .meta { font-size: .9rem; color: hsl(var(--muted-fg)); margin-bottom: 1.2rem; }
.article .tabs { display: flex; gap: 1.2rem; margin-bottom: 1.4rem; border-bottom: 1px solid hsl(var(--border)); padding-bottom: .6rem; }
.article h2 { font-size: 1.35rem; margin: 2rem 0 .6rem; }
.article p, .article li { margin-bottom: .75rem; }
.article ul { padding-left: 1.4rem; margin-bottom: 1rem; }
.article a { color: hsl(var(--primary)); text-decoration: underline; text-underline-offset: 3px; }
</style>
    <link rel="stylesheet" href="/assets/theme.css">
    <script type="application/ld+json">
${JSON.stringify(ld, null, 2)}
    </script>
  </head>
  <body>
    ${sprite}
    <header>
      <div class="wrap nav">
        <a class="brand" href="/"><img src="/assets/app-icon.svg" alt="Dòng Họ Việt" /><span>Dòng Họ Việt</span></a>
        <nav class="nav-links">
          <a href="/#cach-dung">Cách dùng</a>
          <a href="/#tinh-nang">Tính năng</a>
          <a href="/lich.html">Lịch âm</a>
          <a href="/#cau-hoi">Hỏi đáp</a>
          <a href="/blog.html">Bài viết</a>
        </nav>
      </div>
    </header>
    <main>
<article class="article">
<h1>${title}</h1>
<nav class="tabs" aria-label="Chính sách và điều khoản">${tab("/chinh-sach-rieng-tu.html", "Chính sách riêng tư")}${tab("/dieu-khoan-su-dung.html", "Điều khoản sử dụng")}</nav>
<p class="meta">${intro}</p>
${body}
</article>
    </main>
    ${footer}
    ${tabbar}
  </body>
</html>
`;
}

/** Trả về { "landing/xxx.html": nộiDung } — để test so với file đã sinh. */
export function build() {
  const out = {};
  for (const p of PAGES) {
    const { intro, body } = tsxToHtml(readFileSync(join(root, p.src), "utf8"));
    out[p.out] = shell({ ...p, intro, body });
  }
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const [f, c] of Object.entries(build())) {
    writeFileSync(join(root, f), c);
    console.log("wrote", f);
  }
}
