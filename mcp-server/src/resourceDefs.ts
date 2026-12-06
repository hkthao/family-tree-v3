/**
 * Khai báo CRUD cho các mục "ngoài cây gia phả" của dòng họ: Bảng tin, Phòng ký ức, Ảnh ghép, Di sản, Mộ phần,
 * Quỹ họ, Bảng vàng (+ số liệu Bản đồ). CHỈ dữ liệu, không import gì ngoài kiểu — test được độc lập (xem specs.ts).
 *
 * Mỗi "tài nguyên" khai báo các trường một lần; `resourceSpecs()` sinh schema tool (list/create/update/delete) và
 * `resources.ts` dùng CHÍNH khai báo này để kiểm đầu vào và ghi. Thêm một trường = sửa đúng một chỗ.
 *
 * Quyền: mọi lệnh ghi chạy bằng JWT của chủ token nên RLS của app áp dụng nguyên (đa số mục cần quyền biên tập/quản trị
 * dòng họ). Chỉ gói `write`/`admin` ghi được; tool đọc dùng cho mọi gói.
 */

import type { McpToolSpec } from "./specs.ts";

export type FieldDef =
  | { k: "str"; max: number; req?: boolean; d?: string }
  | { k: "enum"; v: readonly string[]; req?: boolean; d?: string }
  | { k: "int"; min: number; max: number; req?: boolean; d?: string }
  | { k: "num"; min: number; max?: number; gt?: boolean; req?: boolean; d?: string }
  | { k: "bool"; d?: string }
  | { k: "date"; req?: boolean; d?: string }
  | { k: "person"; req?: boolean; d?: string }
  | { k: "uuid"; req?: boolean; d?: string }
  | { k: "url"; max: number; d?: string }
  /** Hình của mốc dòng thời gian: link https HOẶC `lib:<id>` (cảnh minh hoạ trong thư viện của app). */
  | { k: "image"; max: number; d?: string };

export interface ResourceDef {
  /** Tên số ít trong tên tool: create_<key>, update_<key>, delete_<key>. */
  key: string;
  /** Tên số nhiều: list_<plural>. */
  plural: string;
  table: string;
  /** Mô tả ngắn (tiếng Anh) cho AI. */
  label: string;
  /** Xoá mềm bằng cột `deleted_at` (true) hay xoá hẳn (false). */
  soft: boolean;
  /** Cột sắp xếp danh sách: [cột, tăng dần?]. */
  order: [string, boolean][];
  /** Cột tìm theo chữ (ilike) cho tham số `q`. */
  searchCol?: string;
  /** Trường enum dùng làm bộ lọc của list_*. */
  filters?: string[];
  fields: Record<string, FieldDef>;
  /** Cột có sẵn khi đọc (ngoài `id` và các trường ở `fields`). */
  extraCols?: string[];
  /** Không sinh tool create_* / delete_* chung (có bản riêng ở resources.ts). */
  customCreate?: boolean;
  customDelete?: boolean;
  /** Mô tả thêm cho tool tạo. */
  createHint?: string;
  /** Tham số THÊM (không phải cột) cho create_/update_ — vd. fill_context của mốc dòng thời gian. Khoá phải có trong `metaKeys`. */
  extraProps?: Record<string, unknown>;
  metaKeys?: string[];
  /** Cột chỉ ghi qua tool riêng, không có trong update chung (vd show_on_dashboard). */
  needs?: "write";
}

const PROVINCE = { k: "str", max: 20, d: "Province code (leave unset if unknown)" } as const;
const WARD = { k: "str", max: 20, d: "Ward/commune code" } as const;
const LAT = { k: "num", min: -90, max: 90, d: "Latitude" } as const;
const LNG = { k: "num", min: -180, max: 180, d: "Longitude" } as const;
const YEAR = { k: "int", min: 1, max: 2100, d: "Year built" } as const;

/** Hình minh hoạ của mốc dòng thời gian — PHẢI trùng bộ icon của app (src/components/timeline/TimelineIcon.tsx; có test đối chiếu). */
export const TIMELINE_ICONS = [
  "tree",
  "cradle",
  "family",
  "candle",
  "citadel",
  "scroll",
  "sword",
  "boat",
  "banner",
  "book",
  "rice",
  "bicycle",
  "radio",
  "phone",
  "ring",
] as const;

/** Tag của mục nghề nghiệp & sự kiện khác (person_facts). Cố ý KHÔNG có IDNO (số định danh): app không thu thập. Trùng CHECK của bảng. */
export const PERSON_FACT_TAGS = [
  "OCCU", "RESI", "EDUC", "RELI", "NATI", "PROP", "CAST", "DSCR", "NCHI",
  "CHR", "BAPM", "CREM", "EMIG", "IMMI", "NATU", "GRAD", "RETI", "PROB", "WILL", "CENS", "EVEN",
] as const;

export const RESOURCES: ResourceDef[] = [
  {
    key: "occasion_plan",
    plural: "occasion_plans",
    table: "occasion_plans",
    label:
      "Occasion plan (Lịch dịp lễ): a clan's checklist for a holiday (Tết, giỗ, Thanh minh, Vu Lan, Trung thu, Noel, custom). Create the plan, then fill it with create_occasion_item. Each item is dated as an offset in days from anchor_date",
    soft: false,
    order: [["anchor_date", false]],
    searchCol: "title",
    filters: ["kind"],
    extraCols: ["created_at"],
    customCreate: true,
    fields: {
      kind: { k: "enum", v: ["tet", "gio", "thanh_minh", "vu_lan", "trung_thu", "noel", "tuy_chinh"], req: true, d: "Occasion type" },
      year: { k: "int", min: 2000, max: 2100, req: true, d: "Solar year the occasion falls in" },
      region: { k: "enum", v: ["bac", "trung", "nam"], d: "Region customs (Bắc / Trung / Nam); optional" },
      anchor_date: { k: "date", req: true, d: "Main day, YYYY-MM-DD (solar). Item offsets count from it, e.g. mùng 1 Tết" },
      title: { k: "str", max: 120, req: true, d: 'e.g. "Tết Đinh Mùi 2027"' },
      public: { k: "bool", d: "Show read-only on the public clan page (also needs the clan's share section 'occasions' on)" },
    },
  },
  {
    key: "occasion_item",
    plural: "occasion_items",
    table: "occasion_items",
    label: "Task of an occasion plan (Việc trong lịch dịp lễ): offered, cooked, bought, cleaned, visited… Day = plan.anchor_date + offset_days",
    soft: false,
    order: [["offset_days", true], ["sort", true]],
    searchCol: "title",
    filters: ["plan_id", "category"],
    extraCols: ["done_at", "created_at"],
    fields: {
      plan_id: { k: "uuid", req: true, d: "Plan id from list_occasion_plans" },
      offset_days: { k: "int", min: -120, max: 120, req: true, d: "Days from the plan's anchor_date (negative = before)" },
      title: { k: "str", max: 200, req: true },
      category: { k: "enum", v: ["cung", "nau", "mua", "don_dep", "tham", "kieng", "khac"], d: "cung offering, nau cooking, mua shopping, don_dep cleaning, tham visiting, kieng taboo, khac other" },
      time_of_day: { k: "str", max: 5, d: "HH:MM, optional" },
      note: { k: "str", max: 1000 },
      whole_clan: { k: "bool", d: "Whole clan does it together" },
      assignee_person_id: { k: "person", d: "Person in charge (optional)" },
      done: { k: "bool", d: "Mark done / not done" },
      sort: { k: "int", min: 0, max: 9999, d: "Order within the same day" },
    },
  },
  {
    key: "honor_entry",
    plural: "honor_entries",
    table: "honor_entries",
    label: "Honor-board entry (Bảng vàng công đức): a contribution or achievement recorded for a person",
    soft: true,
    order: [["occurred_on", false], ["created_at", false]],
    searchCol: "honoree_name",
    filters: ["category"],
    extraCols: ["created_at"],
    fields: {
      honoree_name: { k: "str", max: 200, req: true, d: "Name of the person being honored" },
      category: { k: "enum", v: ["donation_money", "donation_labor", "academic", "other"], req: true },
      amount: { k: "num", min: 0, d: "Amount in VND (donation_money)" },
      note: { k: "str", max: 2000 },
      occurred_on: { k: "date", d: "YYYY-MM-DD" },
      person_id: { k: "person", d: "Link to a person in the tree (optional)" },
    },
  },
  {
    key: "fund_transaction",
    plural: "fund_transactions",
    table: "fund_transactions",
    label: "Clan fund transaction (Quỹ họ ledger): money in or out. Every change is audit-logged by the app",
    soft: true,
    order: [["occurred_on", false], ["created_at", false]],
    searchCol: "note",
    filters: ["direction"],
    extraCols: ["created_at"],
    fields: {
      direction: { k: "enum", v: ["in", "out"], req: true, d: "in = money received, out = money spent" },
      amount: { k: "num", min: 0, gt: true, req: true, d: "Amount in VND, > 0" },
      fund: { k: "str", max: 100, req: true, d: "Fund name, e.g. \"Quỹ khuyến học\"" },
      category: { k: "str", max: 100 },
      occurred_on: { k: "date", d: "YYYY-MM-DD; defaults to today" },
      note: { k: "str", max: 2000 },
    },
  },
  {
    key: "heritage_item",
    plural: "heritage_items",
    table: "heritage_items",
    label: "Clan heritage item (Di sản): ancestral hall, custom, story or artifact",
    soft: true,
    order: [["sort", true], ["created_at", false]],
    searchCol: "title",
    filters: ["category", "status"],
    extraCols: ["created_at"],
    fields: {
      category: { k: "enum", v: ["place", "custom", "story", "artifact"], req: true },
      title: { k: "str", max: 300, req: true },
      summary: { k: "str", max: 1000 },
      body: { k: "str", max: 50000, d: "Full text in Markdown (## headings, - lists, 1. numbered lists, > quotes, **bold**; separate paragraphs with a blank line; no HTML, no images — add photos with add_heritage_photo). Plain text still works." },
      location_name: { k: "str", max: 300 },
      address: { k: "str", max: 500 },
      latitude: LAT,
      longitude: LNG,
      built_year: YEAR,
      status: { k: "enum", v: ["active", "draft", "archived"] },
      province_code: PROVINCE,
      ward_code: WARD,
    },
  },
  {
    key: "resting_place",
    plural: "resting_places",
    table: "resting_places",
    label: "Resting place (Mộ phần & tro cốt): a grave, ashes temple, columbarium…",
    soft: true,
    order: [["created_at", false]],
    searchCol: "name",
    filters: ["kind", "status"],
    extraCols: ["created_at"],
    fields: {
      kind: { k: "enum", v: ["grave", "ashes_temple", "columbarium", "scattered", "other"], req: true },
      name: { k: "str", max: 300 },
      location_name: { k: "str", max: 300 },
      location_detail: { k: "str", max: 1000, d: "How to find it" },
      address: { k: "str", max: 500 },
      latitude: LAT,
      longitude: LNG,
      orientation: { k: "str", max: 100 },
      status: { k: "enum", v: ["existing", "relocated", "lost"] },
      built_year: YEAR,
      material: { k: "str", max: 200 },
      notes: { k: "str", max: 5000, d: "Markdown (## headings, - lists, > quotes, **bold**; blank line between paragraphs; no HTML)" },
      province_code: PROVINCE,
      ward_code: WARD,
    },
  },
  {
    key: "post",
    plural: "posts",
    table: "clan_posts",
    label: "Clan bulletin post (Bảng tin): news, event, birth, death or notice",
    soft: false,
    order: [["pinned", false], ["created_at", false]],
    searchCol: "title",
    filters: ["type", "status"],
    extraCols: ["status", "pinned", "author_id", "created_at"],
    customCreate: true,
    customDelete: true,
    fields: {
      type: { k: "enum", v: ["news", "event", "birth", "death", "notice"], req: true },
      title: { k: "str", max: 200, d: "Post title. Recommended: if empty, the first line of the body is shown as the title" },
      body: { k: "str", max: 20000, req: true, d: "Post body in Markdown (## headings, - lists, > quotes, **bold**, ![alt](https://…) images; no HTML). The first https image is used as the cover. Plain text still works." },
      person_id: { k: "person", d: "Related person (optional)" },
      event_id: { k: "uuid", d: "Related event id from list_events (optional)" },
      event_date: { k: "date", d: "YYYY-MM-DD, for event posts" },
    },
  },
  {
    key: "memory_room",
    plural: "memory_rooms",
    table: "memory_rooms",
    label: "Memory room (Phòng ký ức): a 3D photo gallery. Fill it with add_memory_room_item",
    soft: true,
    order: [["sort", true], ["created_at", false]],
    searchCol: "name",
    extraCols: ["created_at"],
    fields: {
      name: { k: "str", max: 200, req: true },
      description: { k: "str", max: 2000 },
      theme: { k: "str", max: 40, d: "Visual theme id, default \"white\"" },
      cover_image_url: { k: "url", max: 1000, d: "https image link" },
    },
  },
  {
    key: "mosaic",
    plural: "mosaics",
    table: "clan_mosaics",
    label: "Photo mosaic (Ảnh ghép): each member contributes one tile. Members add tiles in the app; here you manage the mosaic and moderate tiles",
    soft: false,
    order: [["created_at", false]],
    searchCol: "title",
    filters: ["status"],
    extraCols: ["show_on_dashboard", "created_at"],
    customDelete: false,
    fields: {
      title: { k: "str", max: 200, req: true },
      description: { k: "str", max: 2000 },
      status: { k: "enum", v: ["open", "closed"], d: "open = members can still add tiles" },
      max_per_member: { k: "int", min: 1, max: 50 },
      cols: { k: "int", min: 2, max: 12, d: "Grid columns" },
      slots: { k: "int", min: 4, max: 150, d: "Total tiles" },
    },
  },
  {
    key: "timeline_milestone",
    plural: "timeline_milestones",
    table: "clan_timeline_milestones",
    label:
      "Timeline milestone (Dòng thời gian): one dated event on the clan poster and/or a person's life timeline. Same structure either way — person_id attaches it to a person; on_clan says whether it also appears on the clan poster",
    soft: false,
    order: [["year", true], ["sort_order", true]],
    searchCol: "title",
    filters: ["person_id", "on_clan"],
    extraCols: ["source_key"],
    metaKeys: ["fill_context", "hide_context"],
    extraProps: {
      fill_context: { type: "boolean", description: "true = copy the era note of the year's historical period (title + points) into the milestone. Use list_timeline_library to see eras" },
      hide_context: { type: "boolean", description: "true = hide the era note card for this milestone" },
    },
    createHint:
      "Clan-level overview milestone: leave person_id unset (on_clan defaults true). Detailed life event of a person: pass person_id and on_clan=false (it then shows only on that person's page unless the user wants it on the clan poster).",
    fields: {
      year: { k: "int", min: -3000, max: 9999, req: true, d: "Year (negative = BC)" },
      title: { k: "str", max: 200, req: true, d: "Short headline shown on the poster" },
      body: { k: "str", max: 2000, d: "Longer description (plain text)" },
      era: { k: "str", max: 40, d: 'Can chi of the year, e.g. "Nhâm Thìn" (optional)' },
      sort_order: { k: "int", min: 0, max: 999, d: "Order within the same year (smaller first)" },
      icon_key: { k: "enum", v: TIMELINE_ICONS, d: "Illustration icon" },
      person_id: { k: "person", d: "Person this milestone is about (optional)" },
      on_clan: { k: "bool", d: "Show on the clan timeline poster (default true; use false for a person's detailed events)" },
      image_url: { k: "image", max: 500, d: "Picture: an https link, or `lib:<scene-id>` for a ready-made illustration (ids from list_timeline_library). Overrides the person's photo on the poster" },
      context_title: { k: "str", max: 200, d: "Era note title shown beside the milestone (custom). Leave both context fields unset for the default era of the year" },
      context_body: { k: "str", max: 1000, d: "Era note points, ONE POINT PER LINE (max 6 lines, 160 chars each)" },
    },
  },
  {
    key: "person_fact",
    plural: "person_facts",
    table: "person_facts",
    label:
      "Occupation & other life facts of ONE person (Nghề nghiệp & sự kiện khác): occupation, residence, education, religion, cremation, emigration, will… each with a year range and/or a LUNAR date. PRIVATE: only clan members can read these (never shown on public pages). Birth, death and burial are NOT stored here — they are fields of the person",
    soft: false,
    order: [["person_id", true], ["sort", true]],
    searchCol: "value",
    filters: ["person_id", "tag"],
    extraCols: ["created_at"],
    createHint:
      "Pass person_id (from search_person), tag, and only what the family actually remembers: value (e.g. \"Giáo viên tiểu học\"), place, from_year/to_year (YEARS only — elders often remember just the year), or a lunar date (lunar_day + lunar_month, optional lunar_year; lunar_is_leap for a leap month). Never guess a date: leave unknown parts unset. For tag EVEN put the event's name in fact_type.",
    fields: {
      person_id: { k: "person", req: true, d: "Person this fact is about (from search_person)" },
      tag: {
        k: "enum",
        v: PERSON_FACT_TAGS,
        req: true,
        d: "OCCU occupation, RESI residence, EDUC education, RELI religion, NATI ethnicity/nationality, PROP property, CAST social class, DSCR description, NCHI number of children, CHR christening, BAPM baptism, CREM cremation, EMIG emigration, IMMI immigration, NATU naturalisation, GRAD graduation, RETI retirement, PROB probate, WILL will, CENS census, EVEN any other event",
      },
      fact_type: { k: "str", max: 100, d: "Name of the event — mainly for tag EVEN (e.g. \"Lập chi\")" },
      value: { k: "str", max: 500, d: 'What it is, e.g. "Giáo viên tiểu học", "Phật giáo", "Cử nhân Sư phạm"' },
      place: { k: "str", max: 300, d: "Where (free text, as the family says it)" },
      from_year: { k: "int", min: 1, max: 9999, d: "Start year, or the single year" },
      to_year: { k: "int", min: 1, max: 9999, d: "End year; must not be before from_year" },
      lunar_year: { k: "int", min: 1, max: 9999, d: "Lunar year, if remembered" },
      lunar_month: { k: "int", min: 1, max: 12, d: "Lunar month 1–12" },
      lunar_day: { k: "int", min: 1, max: 30, d: "Lunar day 1–30; needs lunar_month" },
      lunar_is_leap: { k: "bool", d: "Leap lunar month; needs lunar_month" },
      note: { k: "str", max: 2000, d: "Free note" },
      sort: { k: "int", min: 0, max: 9999, d: "Order among this person's facts (smaller first)" },
    },
  },
];

const obj = (properties: Record<string, unknown>, required: string[] = []) => ({
  type: "object",
  properties,
  required,
  additionalProperties: false,
});

function jsonType(f: FieldDef): Record<string, unknown> {
  const d = f.d ? { description: f.d } : {};
  switch (f.k) {
    case "str":
    case "url":
    case "image":
      return { type: "string", maxLength: f.max, ...d };
    case "enum":
      return { type: "string", enum: [...f.v], ...d };
    case "int":
      return { type: "integer", minimum: f.min, maximum: f.max, ...d };
    case "num":
      return { type: "number", minimum: f.min, ...(f.max !== undefined ? { maximum: f.max } : {}), ...d };
    case "bool":
      return { type: "boolean", ...d };
    case "date":
      return { type: "string", description: f.d ?? "YYYY-MM-DD" };
    case "person":
    case "uuid":
      return { type: "string", description: f.d ?? "id (UUID)" };
  }
}

/** Cho phép null (xoá trống) với trường không bắt buộc khi cập nhật. */
function nullable(schema: Record<string, unknown>): Record<string, unknown> {
  const t = schema.type as string;
  return { ...schema, type: [t, "null"] };
}

const cap = (s: string) => s.replace(/_/g, " ");

export function resourceSpecs(): McpToolSpec[] {
  const out: McpToolSpec[] = [];
  for (const r of RESOURCES) {
    const filterProps: Record<string, unknown> = {};
    for (const f of r.filters ?? []) filterProps[f] = jsonType(r.fields[f] ?? { k: "str", max: 50 });
    out.push({
      name: `list_${r.plural}`,
      needs: "read",
      description:
        `List ${cap(r.plural)}: ${r.label}. Newest/most relevant first. Pass id to read ONE item in full (list rows truncate long text).`,
      inputSchema: obj({
        id: { type: "string", description: "Return only this item, full text" },
        ...(r.searchCol ? { q: { type: "string", description: `Search ${r.searchCol}` } } : {}),
        ...filterProps,
        limit: { type: "integer", minimum: 1, maximum: 50 },
        offset: { type: "integer", minimum: 0 },
      }),
    });
    if (!r.customCreate) {
      out.push({
        name: `create_${r.key}`,
        needs: "write",
        description: `Create a ${cap(r.key)}. ${r.createHint ?? ""}`.trim(),
        inputSchema: obj(
          { ...Object.fromEntries(Object.entries(r.fields).map(([k, f]) => [k, jsonType(f)])), ...(r.extraProps ?? {}) },
          Object.entries(r.fields).filter(([, f]) => "req" in f && f.req).map(([k]) => k),
        ),
      });
    }
    out.push({
      name: `update_${r.key}`,
      needs: "write",
      description: `Change a ${cap(r.key)}; only the fields you pass change (null clears optional ones).`,
      inputSchema: obj(
        {
          [`${r.key}_id`]: { type: "string", description: `Id from list_${r.plural}` },
          ...Object.fromEntries(Object.entries(r.fields).map(([k, f]) => [k, "req" in f && f.req ? jsonType(f) : nullable(jsonType(f))])),
          ...(r.extraProps ?? {}),
        },
        [`${r.key}_id`],
      ),
    });
    if (!r.customDelete) {
      out.push({
        name: `delete_${r.key}`,
        needs: "write",
        description: `${r.soft ? "Soft-delete" : "Delete"} a ${cap(r.key)}. confirm=true only after the user explicitly asked.`,
        inputSchema: obj({ [`${r.key}_id`]: { type: "string" }, confirm: { type: "boolean" } }, [`${r.key}_id`, "confirm"]),
      });
    }
  }
  return out;
}

const id = (d: string) => ({ type: "string", description: d });

/** Tool riêng (không sinh chung được): bài đăng, mục con, thống kê, quỹ, bản đồ. */
export const EXTRA_SPECS: McpToolSpec[] = [
  // Lịch dịp lễ
  {
    name: "create_occasion_plan",
    needs: "write",
    description:
      "Create an occasion plan (Lịch dịp lễ) for a holiday such as Tết, giỗ, Vu Lan. It starts empty: add tasks with create_occasion_item. Needs clan editor/admin rights.",
    inputSchema: obj(
      Object.fromEntries(Object.entries(RESOURCES.find((r) => r.key === "occasion_plan")!.fields).map(([k, f]) => [k, jsonType(f)])),
      ["kind", "year", "anchor_date", "title"],
    ),
  },
  // Bảng tin
  {
    name: "create_post",
    needs: "write",
    description:
      "Publish a bulletin post (body is Markdown; give it a title). Clan admins publish immediately; other members' posts go to the moderation queue (status pending) until an admin publishes them.",
    inputSchema: obj(
      Object.fromEntries(Object.entries(RESOURCES.find((r) => r.key === "post")!.fields).map(([k, f]) => [k, jsonType(f)])),
      ["type", "body"],
    ),
  },
  {
    name: "moderate_post",
    needs: "write",
    description: "Moderate a bulletin post (clan admin only): publish a pending post, hide/reject, unhide, pin or unpin.",
    inputSchema: obj(
      { post_id: id("Id from list_posts"), action: { type: "string", enum: ["publish", "reject", "hide", "unhide", "pin", "unpin"] }, note: { type: "string", maxLength: 500 } },
      ["post_id", "action"],
    ),
  },
  {
    name: "delete_post",
    needs: "write",
    description: "Remove a post from the bulletin (it is hidden, not erased, and the moderation log keeps it). Clan admin only. confirm=true only after the user explicitly asked.",
    inputSchema: obj({ post_id: id("Id from list_posts"), confirm: { type: "boolean" } }, ["post_id", "confirm"]),
  },
  // Quỹ họ
  {
    name: "fund_summary",
    needs: "read",
    description: "Clan fund totals: money in, out and balance, overall and per fund. Optional date range on occurred_on.",
    inputSchema: obj({ from: { type: "string", description: "YYYY-MM-DD" }, to: { type: "string", description: "YYYY-MM-DD" } }),
  },
  // Di sản
  {
    name: "add_heritage_person",
    needs: "write",
    description: "Link a person from the tree to a heritage item (e.g. who built or is remembered by it).",
    inputSchema: obj({ heritage_item_id: id("Id from list_heritage_items"), person_id: id("Person id from search_person"), role_note: { type: "string", maxLength: 300 } }, ["heritage_item_id", "person_id"]),
  },
  {
    name: "remove_heritage_person",
    needs: "write",
    description: "Unlink a person from a heritage item. confirm=true only after the user explicitly asked.",
    inputSchema: obj({ heritage_item_id: id("Id from list_heritage_items"), person_id: id("Person id"), confirm: { type: "boolean" } }, ["heritage_item_id", "person_id", "confirm"]),
  },
  // Mộ phần
  {
    name: "add_resting_place_occupant",
    needs: "write",
    description: "Record that a person rests at this resting place.",
    inputSchema: obj({ resting_place_id: id("Id from list_resting_places"), person_id: id("Person id from search_person"), note: { type: "string", maxLength: 300 } }, ["resting_place_id", "person_id"]),
  },
  {
    name: "remove_resting_place_occupant",
    needs: "write",
    description: "Remove a person from a resting place's occupants. confirm=true only after the user explicitly asked.",
    inputSchema: obj({ resting_place_id: id("Id from list_resting_places"), person_id: id("Person id"), confirm: { type: "boolean" } }, ["resting_place_id", "person_id", "confirm"]),
  },
  {
    name: "add_resting_place_relocation",
    needs: "write",
    description: "Log that a grave was moved (from where, when). Also set status=relocated with update_resting_place if appropriate.",
    inputSchema: obj(
      { resting_place_id: id("Id from list_resting_places"), from_label: { type: "string", maxLength: 300, description: "Where it was before" }, moved_on: { type: "string", description: "YYYY-MM-DD" }, note: { type: "string", maxLength: 1000 } },
      ["resting_place_id"],
    ),
  },
  {
    name: "list_resting_place_occupants",
    needs: "read",
    description: "Who rests at a resting place, with their names.",
    inputSchema: obj({ resting_place_id: id("Id from list_resting_places") }, ["resting_place_id"]),
  },
  // Phòng ký ức
  // Ảnh Di sản / Mộ phần — CHỈ link https, không upload
  {
    name: "list_heritage_photos",
    needs: "read",
    description: "Photos of a heritage item (external https links only) and which one is the cover.",
    inputSchema: obj({ heritage_item_id: id("Id from list_heritage_items") }, ["heritage_item_id"]),
  },
  {
    name: "add_heritage_photo",
    needs: "write",
    description: "Add a photo to a heritage item from an https image link. Files cannot be uploaded through MCP — only links. The link is CHECKED (it must really load as an image; dead, guessed or web-page links are refused) — only pass a direct image URL you have actually seen, never invent one.",
    inputSchema: obj(
      { heritage_item_id: id("Id from list_heritage_items"), image_url: { type: "string", maxLength: 1000, description: "https link to the image" }, caption: { type: "string", maxLength: 300 }, as_cover: { type: "boolean", description: "Make it the cover photo" } },
      ["heritage_item_id", "image_url"],
    ),
  },
  {
    name: "remove_heritage_photo",
    needs: "write",
    description: "Remove a photo from a heritage item. confirm=true only after the user explicitly asked.",
    inputSchema: obj({ media_id: id("Id from list_heritage_photos"), confirm: { type: "boolean" } }, ["media_id", "confirm"]),
  },
  {
    name: "list_resting_place_photos",
    needs: "read",
    description: "Photos of a resting place (https links).",
    inputSchema: obj({ resting_place_id: id("Id from list_resting_places") }, ["resting_place_id"]),
  },
  {
    name: "add_resting_place_photo",
    needs: "write",
    description: "Add a photo to a resting place from an https image link. Files cannot be uploaded through MCP — only links. The link is CHECKED (it must really load as an image; dead, guessed or web-page links are refused) — only pass a direct image URL you have actually seen, never invent one.",
    inputSchema: obj(
      { resting_place_id: id("Id from list_resting_places"), image_url: { type: "string", maxLength: 1000, description: "https link to the image" }, caption: { type: "string", maxLength: 300 } },
      ["resting_place_id", "image_url"],
    ),
  },
  {
    name: "remove_resting_place_photo",
    needs: "write",
    description: "Remove a photo from a resting place. confirm=true only after the user explicitly asked.",
    inputSchema: obj({ photo_id: id("Id from list_resting_place_photos"), confirm: { type: "boolean" } }, ["photo_id", "confirm"]),
  },
  {
    name: "list_memory_room_items",
    needs: "read",
    description: "Frames in a memory room: photos (of a member or a https link) and 3D models.",
    inputSchema: obj({ memory_room_id: id("Id from list_memory_rooms") }, ["memory_room_id"]),
  },
  {
    name: "add_memory_room_item",
    needs: "write",
    description:
      "Add a frame to a memory room. kind=photo needs person_id (uses that member's photo) or image_url (https link that must really load as an image — checked, never invent one); kind=model needs model_url (https link to a GLB/GLTF).",
    inputSchema: obj(
      {
        memory_room_id: id("Id from list_memory_rooms"),
        kind: { type: "string", enum: ["photo", "model"] },
        person_id: id("Member whose photo to show (photo)"),
        image_url: { type: "string", maxLength: 1000, description: "https link (photo)" },
        model_url: { type: "string", maxLength: 1000, description: "https link (model)" },
        caption: { type: "string", maxLength: 300 },
        subtitle: { type: "string", maxLength: 300 },
      },
      ["memory_room_id", "kind"],
    ),
  },
  {
    name: "update_memory_room_item",
    needs: "write",
    description: "Change a frame's caption/subtitle (null clears).",
    inputSchema: obj({ item_id: id("Id from list_memory_room_items"), caption: { type: ["string", "null"], maxLength: 300 }, subtitle: { type: ["string", "null"], maxLength: 300 } }, ["item_id"]),
  },
  {
    name: "remove_memory_room_item",
    needs: "write",
    description: "Remove a frame from a memory room. confirm=true only after the user explicitly asked.",
    inputSchema: obj({ item_id: id("Id from list_memory_room_items"), confirm: { type: "boolean" } }, ["item_id", "confirm"]),
  },
  // Ảnh ghép
  {
    name: "set_mosaic_dashboard",
    needs: "write",
    description: "Show (or stop showing) this mosaic on the clan Overview page. Only one mosaic is shown at a time.",
    inputSchema: obj({ mosaic_id: id("Id from list_mosaics"), on: { type: "boolean" } }, ["mosaic_id", "on"]),
  },
  {
    name: "list_mosaic_tiles",
    needs: "read",
    description: "Tiles contributed to a mosaic, with who added them and moderation status.",
    inputSchema: obj({ mosaic_id: id("Id from list_mosaics") }, ["mosaic_id"]),
  },
  {
    name: "set_mosaic_tile_status",
    needs: "write",
    description: "Approve or hide a mosaic tile (moderation).",
    inputSchema: obj({ tile_id: id("Id from list_mosaic_tiles"), status: { type: "string", enum: ["approved", "hidden"] } }, ["tile_id", "status"]),
  },
  {
    name: "delete_mosaic_tile",
    needs: "write",
    description: "Delete a mosaic tile. confirm=true only after the user explicitly asked.",
    inputSchema: obj({ tile_id: id("Id from list_mosaic_tiles"), confirm: { type: "boolean" } }, ["tile_id", "confirm"]),
  },
  // Dòng thời gian một người (cùng kho với dòng thời gian dòng họ — xem thêm list_timeline_milestones)
  {
    name: "get_person_timeline",
    needs: "read",
    description:
      "A person's life timeline (Dòng thời gian): dated milestones shown on their profile, oldest first (id, year, era, title, body, on_clan). Same store as the clan timeline (list_timeline_milestones). Empty means none saved yet (the app then shows lines parsed from the biography). Note: the app also shows automatic READ-ONLY life events on a person page (birth, children born, parents\' deaths, death) computed from the profile — they are not stored and do not appear here.",
    inputSchema: obj({ person_id: id("Person id from search_person") }, ["person_id"]),
  },
  {
    name: "set_person_timeline",
    needs: "write",
    description:
      "Write a person's life timeline. mode=append (default) adds entries after the existing ones; mode=replace swaps the person's own entries (those NOT shown on the clan poster) for `entries` (pass [] to clear) and needs confirm=true when such entries already exist — only after the user explicitly asked. Each entry needs `title` and/or `body` (if only body is given, the app derives the headline from it). Entries are shown sorted by year; same-year entries keep the order given.",
    inputSchema: obj(
      {
        person_id: id("Person id from search_person"),
        entries: {
          type: "array",
          maxItems: 100,
          items: obj(
            {
              year: { type: "integer", minimum: -3000, maximum: 9999, description: "Year (negative = BC)" },
              era: { type: "string", maxLength: 40, description: "Can chi of the year, e.g. \"Nhâm Thìn\" (optional)" },
              title: { type: "string", maxLength: 200, description: "Short headline (optional if body is given)" },
              body: { type: "string", maxLength: 2000, description: "What happened" },
              on_clan: { type: "boolean", description: "Also show on the clan timeline poster (default false)" },
              icon_key: { type: "string", enum: [...TIMELINE_ICONS], description: "Illustration icon (default: scroll)" },
              image_url: { type: "string", maxLength: 500, description: "https image link or `lib:<scene-id>` (see list_timeline_library); optional — the app picks an illustration when unset" },
              context_title: { type: "string", maxLength: 200, description: "Custom era note title (optional; unset = default era of the year)" },
              context_body: { type: "string", maxLength: 1000, description: "Era note points, one per line (optional)" },
              hide_context: { type: "boolean", description: "Hide the era note card" },
            },
            ["year"],
          ),
        },
        mode: { type: "string", enum: ["append", "replace"] },
        confirm: { type: "boolean" },
      },
      ["person_id", "entries"],
    ),
  },
  {
    name: "list_timeline_library",
    needs: "read",
    description:
      "Options for timeline milestones: the HISTORICAL ERAS (id, years, title, bullet points — the 'bối cảnh' note shown beside a milestone; fill_context copies the one covering the milestone's year), the ready-made ILLUSTRATION scenes usable as image_url `lib:<id>` (with their icon), and ready-made milestone TEMPLATES (title/body/icon) for common family events. Call before choosing context / image.",
    inputSchema: obj({ year: { type: "integer", minimum: -3000, maximum: 9999, description: "Optional: only the era covering this year" } }),
  },
  // Liên kết dòng họ (person_links): nối một người của họ này với dòng họ khác (thông gia / tổ tiên – hậu duệ / họ hàng)
  {
    name: "list_clan_links",
    needs: "read",
    description:
      "Links between THIS clan and other clans (Liên kết dòng họ): in-law (same_person), ancestor_of / descendant_of, or related. Each row: id, direction (outgoing = this clan proposed, incoming = another clan proposed), type, status (pending/confirmed/revoked), this clan's person, the other clan id, note. Names of other clans are only given for confirmed links (see get_clan_link).",
    inputSchema: obj({
      status: { type: "string", enum: ["pending", "confirmed", "revoked"], description: "Filter by status" },
      limit: { type: "integer", minimum: 1, maximum: 50 },
    }),
  },
  {
    name: "get_clan_link",
    needs: "read",
    description:
      "One link in full. For a CONFIRMED link also returns who is on the other side (clan name and person; living people of a clan that hides them are masked). Pending links created by this clan show the invite token to give to the other clan's admin.",
    inputSchema: obj({ link_id: id("Id from list_clan_links") }, ["link_id"]),
  },
  {
    name: "create_clan_link",
    needs: "write",
    description:
      "PROPOSE a link from one of this clan's people to another clan (clan admin only). Creates a pending link and returns an invite token: give it to the OTHER clan's admin, who confirms it in the app (Liên kết dòng họ → nhập mã) or with create_clan_link_from_token. Nothing is linked until they confirm. link_type: same_person (in-law: the same person also exists in the other clan), ancestor_of / descendant_of (the other side is an ancestor / descendant of this person), related (relatives, see note).",
    inputSchema: obj(
      {
        person_id: id("This clan's person (from search_person)"),
        link_type: { type: "string", enum: ["same_person", "ancestor_of", "descendant_of", "related"] },
        person_b_name_hint: { type: "string", maxLength: 200, description: "Who the person is on the other side (hint for their admin)" },
        note: { type: "string", maxLength: 1000 },
      },
      ["person_id"],
    ),
  },
  {
    name: "create_clan_link_from_token",
    needs: "write",
    description:
      "CONFIRM an invite token that another clan's admin gave you, linking one of THIS clan's people to it (clan admin only). Use when this clan is the receiving side.",
    inputSchema: obj(
      { token: { type: "string", minLength: 8, maxLength: 200, description: "Invite token from the other clan" }, person_id: id("This clan's person to link (from search_person)") },
      ["token", "person_id"],
    ),
  },
  {
    name: "set_clan_link_status",
    needs: "write",
    description:
      "Accept an INCOMING pending link that another clan proposed directly to this clan (clan admin only): status=confirmed.",
    inputSchema: obj({ link_id: id("Id from list_clan_links (direction incoming, status pending)"), status: { type: "string", enum: ["confirmed"] } }, ["link_id", "status"]),
  },
  {
    name: "delete_clan_link",
    needs: "write",
    description:
      "Remove a link: a still-pending link this clan proposed is deleted; a confirmed link is marked revoked (kept for the audit trail). Clan admin only. confirm=true only after the user explicitly asked.",
    inputSchema: obj({ link_id: id("Id from list_clan_links"), confirm: { type: "boolean" } }, ["link_id", "confirm"]),
  },
  // Bản đồ
  {
    name: "map_stats",
    needs: "read",
    description: "Map overview: counts of people, graves and heritage by province code, plus how many have no province yet. No names or addresses.",
    inputSchema: obj({ include_deceased: { type: "boolean", description: "Include deceased people in the people layer (default true)" } }),
  },
];
