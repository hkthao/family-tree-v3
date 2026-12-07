/**
 * Trang dòng họ (docs/plan-trang-dong-ho.md): trang nào hiện, menu dựng thế nào.
 *
 * Nguồn duy nhất là `clans.share_sections` (cùng hệ cờ với ShareSectionsCard). Cây gia phả luôn có; Cùng góp
 * phụ thuộc quyền đóng góp của link chứ không phải một khoá. `events` là khoá mới sẽ thêm ở bước migration.
 */

export type SiteSectionKey = "info" | "board" | "map" | "heritage" | "graves" | "honor" | "mosaic" | "events" | "profiles" | "occasions" | "timeline";

export type SitePageKey =
  | "home"
  | "board"
  | "tree"
  | "events"
  /** Dòng thời gian (poster dòng họ, chỉ xem). */
  | "timeline"
  /** Lịch dịp lễ công khai (chỉ xem). */
  | "occasions"
  | "heritage"
  | "graves"
  | "honor"
  | "contribute"
  /** Hồ sơ một người (`nguoi/:id`): không có trong menu, đi tới từ cây / tìm kiếm. */
  | "person"
  /** Thiệp khoe `/khoe/:token`: trang một mục trong khung dòng họ, không nằm trong menu đầy đủ. */
  | "card";

/** Nhóm menu thả xuống (gọn thanh menu): trang nào thuộc nhóm nào, theo thứ tự hiển thị. */
export type SiteGroupId = "events" | "heritage";
export const SITE_GROUPS: { id: SiteGroupId; pages: SitePageKey[] }[] = [
  { id: "events", pages: ["events", "occasions"] },
  { id: "heritage", pages: ["heritage", "timeline", "graves", "honor"] },
];

/** Trang → khoá bắt buộc bật (null = luôn có). `contribute` xử lý riêng theo quyền của link. */
const PAGE_SECTION: Record<SitePageKey, SiteSectionKey | null> = {
  home: null,
  board: "board",
  tree: null,
  events: "events",
  timeline: "timeline",
  occasions: "occasions",
  heritage: "heritage",
  graves: "graves",
  honor: "honor",
  contribute: null,
  person: null,
  card: null,
};

export function isPageVisible(
  page: SitePageKey,
  sections: readonly string[],
  opts: { canContribute?: boolean } = {},
): boolean {
  if (page === "contribute") return !!opts.canContribute;
  const need = PAGE_SECTION[page];
  return need === null || sections.includes(need);
}

export type SiteMenuEntry =
  | { kind: "page"; page: SitePageKey }
  | { kind: "group"; id: SiteGroupId; pages: SitePageKey[] };

/**
 * Menu: Trang chủ · Bảng tin · Cây · [Sự kiện ▾ giỗ, dịp lễ] · [Di sản ▾ di sản, dòng thời gian, mộ phần, bảng vàng] · Cùng góp.
 * Trang tắt thì bỏ; nhóm còn 1 trang thì hiện thẳng trang đó, hết trang thì bỏ nhóm.
 */
export function buildSiteMenu(
  sections: readonly string[],
  opts: { canContribute?: boolean } = {},
): SiteMenuEntry[] {
  const vis = (p: SitePageKey) => isPageVisible(p, sections, opts);
  const out: SiteMenuEntry[] = [];
  for (const p of ["home", "board", "tree"] as const) if (vis(p)) out.push({ kind: "page", page: p });
  for (const g of SITE_GROUPS) {
    const pages = g.pages.filter(vis);
    if (pages.length === 1) out.push({ kind: "page", page: pages[0] });
    else if (pages.length > 1) out.push({ kind: "group", id: g.id, pages });
  }
  if (vis("contribute")) out.push({ kind: "page", page: "contribute" });
  return out;
}

/** Scope của link/payload mà trang dòng họ dùng được (link xem cây và link mời góp); QR mộ / di sản / một người thì không. */
export const SITE_SCOPES = ["tree_view", "contribute"] as const;
export const isSiteScope = (scope: string | undefined): boolean => !!scope && (SITE_SCOPES as readonly string[]).includes(scope);

/** Đoạn đường dẫn của từng trang, tính từ gốc (`/share/:token` hoặc `/xem/clans/:id`). Trang chủ = rỗng. */
export const SITE_PAGE_PATH: Record<SitePageKey, string> = {
  home: "",
  board: "bang-tin",
  tree: "cay",
  events: "su-kien",
  timeline: "dong-thoi-gian",
  occasions: "lich-dip-le",
  heritage: "di-san",
  graves: "mo-phan",
  honor: "bang-vang",
  contribute: "cung-gop",
  person: "nguoi",
  card: "thiep",
};

export function sitePagePath(base: string, page: SitePageKey, id?: string): string {
  const seg = SITE_PAGE_PATH[page];
  const tail = [seg, id].filter(Boolean).join("/");
  return tail ? `${base}/${tail}` : base;
}

/** Trang ứng với một đường dẫn con (sau `base`), hoặc null nếu không khớp trang nào. */
export function sitePageFromSub(sub: string): SitePageKey | null {
  const first = sub.replace(/^\/+/, "").split("/")[0] ?? "";
  const hit = (Object.keys(SITE_PAGE_PATH) as SitePageKey[]).find((k) => SITE_PAGE_PATH[k] === first);
  return hit ?? null;
}

