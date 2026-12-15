import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * Giữ cây cộng đồng TÁCH RIÊNG khỏi các chức năng dòng họ (docs/plan-cay-cong-dong.md §3): không đổi hành vi của nhau.
 * Đây là kiểm tra TĨNH trên mã nguồn / migration — vi phạm là test đỏ ngay ở CI, không cần chờ lỗi lộ ra trên máy người dùng.
 */
const ROOT = join(__dirname, "..", "..", "..");
const SRC = join(ROOT, "src");
const FEATURE = join(SRC, "features", "community-tree");

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(name)) out.push(p);
  }
  return out;
}
const read = (p: string) => readFileSync(p, "utf8");
const rel = (p: string) => relative(ROOT, p);

const featureFiles = walk(FEATURE);

describe("cây cộng đồng — một chiều, không ảnh hưởng chức năng dòng họ", () => {
  it("không file nào ngoài thư mục riêng import cây cộng đồng, trừ App.tsx và mục Đại gia phả trong Cài đặt (đều nạp lười)", () => {
    const offenders = walk(SRC)
      .filter((f) => !f.startsWith(FEATURE))
      .filter((f) => !f.includes(`${join("src", "test")}`))
      .filter((f) => /features\/community-tree/.test(read(f)))
      .map(rel);
    // Settings.tsx: ngoại lệ có chủ ý — chủ dòng họ bật / che việc công khai ngay trong Cài đặt của dòng họ.
    const settings = join("src", "pages", "clan", "Settings.tsx");
    expect(offenders.sort()).toEqual([join("src", "App.tsx"), settings]);
    expect(read(join(ROOT, settings))).not.toMatch(
      /^import .* from "@\/features\/community-tree/m,
    );

    const app = read(join(SRC, "App.tsx"));
    // chỉ có dạng import() lười, không import tĩnh
    expect(app).not.toMatch(/^import .* from "@\/features\/community-tree/m);
    expect(app).toMatch(
      /lazy\(\s*\(\)\s*=>\s*import\("@\/features\/community-tree\//,
    );
    // route có sẵn (không còn cờ ẩn) và chỉ được nạp lười
    expect(app).toMatch(/path="\/dai-gia-pha"/);
  });

  it("không dùng trang, truy vấn hay ngữ cảnh của dòng họ", () => {
    const FORBIDDEN = [
      /from "@\/pages\//,
      /from "@\/lib\/queries\//,
      /from "@\/hooks\/useClanContext"/,
      // TreeGuide (bảng "Cách xem") và TreeOptionsPanel (ngăn kéo Tuỳ chọn, bỏ phần xuất) được dùng chung có chủ ý để
      // cây Đại gia phả giống cây 2D.
      /from "@\/components\/tree\/(FanChartView)"/,
    ];
    for (const f of featureFiles) {
      // Ngoại lệ có chủ ý: trang CHỈ XEM dùng lại khung trang chia sẻ dòng họ để người xem không phải học cách mới
      // (khung chỉ nhận dữ liệu qua ngữ cảnh, không truy vấn dòng họ); kiểu dữ liệu của khối cây chỉ import kiểu.
      const src = read(f)
        .replace(/from "@\/pages\/site\/(ClanSiteLayout|siteContext)";/g, ";")
        .replace(/import type [^;]*from "@\/lib\/queries\/share-view";/g, "");
      for (const re of FORBIDDEN) {
        expect(src, `${rel(f)} vi phạm ${re}`).not.toMatch(re);
      }
    }
  });

  it("chỉ import phần chung theo danh sách cho phép (thêm vào danh sách là một quyết định có chủ ý)", () => {
    const ALLOWED = [
      /^@\/components\//,
      /^@\/hooks\/useUrlState$/,
      /^@\/hooks\/useMediaQuery$/, // chỉ hỏi kích thước màn hình (thu gọn cây trên điện thoại).
      /^@\/hooks\/useAuth$/, // Phân vùng bộ nhớ đệm vai trò theo phiên.
      /^@\/lib\/daiGiaPhaAccess$/, // Cổng truy cập và đường dẫn xem lại hướng dẫn.
      /^@\/lib\/onboarding\/(types|useOnboarding)$/, // Kho trạng thái riêng theo mã luồng.
      /^@\/lib\/personRoles$/,
      /^@\/lib\/personRoleText$/,
      /^@\/pages\/site\/(ClanSiteLayout|siteContext)$/, // khung trang chia sẻ, dùng cho trang chỉ xem
      /^@\/lib\/siteSections$/, // chỉ hàm ghép đường dẫn
      /^@\/lib\/queries\/share-view$/, // chỉ kiểu (kiểm ở trên)
      /^@\/lib\/tree\/personRoleCard$/,
      /^@\/lib\/supabase$/,
      // Đọc file Excel / GEDCOM bằng đúng bộ đọc của dòng họ (hàm thuần, không truy vấn gì).
      /^@\/lib\/(excel|importPersons|gedcom\/parse)$/,
      /^@\/lib\/familyChartAdapter$/, // chỉ kiểu F3Datum
      /^@\/lib\/tree\/cardColors$/,
      /^@\/lib\/tree\/tallCard$/,
      // Nút "+N / Thu gọn" và cập nhật cây tại chỗ: chỉ thao tác SVG, dùng chung với cây dòng họ.
      /^@\/lib\/tree\/(moreBadge|inPlace)$/,
      /^@\/lib\/tree\/viewPrefs$/,
      /^@\/lib\/tree\/nameFonts$/,
      /^@\/lib\/tree\/useTreeOrientation$/, // chỉ ĐỌC tuỳ chọn nền cây (phượng / rồng), dùng chung với cây 2D
      /^@\/lib\/utils$/,
      /^@\/lib\/i18n(?:\/lazy)?$/,
      /^@lingui\/(?:core|react)\/macro$/,
      /^\.\//,
      /^react/,
      /^@tanstack\//,
      /^family-chart/,
    ];
    const bad: string[] = [];
    for (const f of featureFiles) {
      for (const m of read(f).matchAll(/from "([^"]+)"/g)) {
        if (!ALLOWED.some((re) => re.test(m[1])))
          bad.push(`${rel(f)} → ${m[1]}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("không ghi vào kho trình duyệt dùng chung (localStorage / sessionStorage / cookie)", () => {
    for (const f of featureFiles) {
      expect(read(f), rel(f)).not.toMatch(
        /(localStorage|sessionStorage)\s*\.\s*(setItem|removeItem|clear)|document\.cookie\s*=/,
      );
    }
  });

  it('khoá truy vấn đều bắt đầu bằng "community" (không đè bộ nhớ đệm của dòng họ)', () => {
    for (const f of featureFiles) {
      for (const m of read(f).matchAll(/queryKey:\s*\[\s*"([^"]+)"/g)) {
        expect(m[1], rel(f)).toBe("community");
      }
    }
  });

  it("migration chỉ đụng tới đối tượng community_*; không sửa bảng, RLS, trigger hay hàm của hệ thống cũ", () => {
    const dir = join(ROOT, "supabase", "migrations");
    const files = readdirSync(dir).filter((n) =>
      /community_tree_(p\d|perf)|community_descent_claims/.test(n),
    );
    expect(files.length).toBeGreaterThanOrEqual(2);
    const sql = files
      .map((n) => read(join(dir, n)))
      .join("\n")
      .split("\n")
      .filter((l) => !l.trim().startsWith("--"))
      .join("\n");

    // mọi CREATE / ALTER / DROP / POLICY / TRIGGER / INDEX ON … phải nhắm vào community_*
    const targets = [
      ...sql.matchAll(
        /\b(?:create(?:\s+or\s+replace)?\s+(?:table|function|index(?:\s+if\s+not\s+exists)?\s+\w+\s+on)|alter\s+table|drop\s+(?:table|function)(?:\s+if\s+exists)?|revoke\s+all\s+on\s+function|grant\s+execute\s+on\s+function)\s+(?:if\s+not\s+exists\s+)?(public\.)?([a-z_]+)/gi,
      ),
    ].map((m) => m[2]);
    expect(targets.length).toBeGreaterThan(10);
    for (const t of targets)
      expect(t, `đối tượng ngoài khối community_: ${t}`).toMatch(/^community_/);

    expect(sql).not.toMatch(
      /create\s+policy|create\s+(?:or\s+replace\s+)?trigger|alter\s+table\s+public\.(?!community_)/i,
    );
    expect(sql).not.toMatch(/create\s+or\s+replace\s+function\s+public\.community_eras\s*\(/i);
    // chỉ ĐỌC bảng ngoài khối qua hàm kiểm quyền có sẵn
    expect(sql).not.toMatch(
      /\b(?:insert\s+into|update|delete\s+from)\s+public\.(?!community_)/i,
    );
  });
});
