/**
 * Công cụ MCP cho ĐẠI GIA PHẢ (cây gia phả chung của người Việt) — chỉ token gói `admin` (admin hệ thống).
 *
 * Mọi tool gọi RPC `community_*` bằng JWT của chủ token (một admin hệ thống thật), nên kiểm quyền / giới hạn / che người còn
 * sống do máy chủ làm, không phải ở đây. Việc dựng hàng loạt dùng community_admin_upsert_nodes: khoá `key` do AI đặt và ổn
 * định, nên chạy lại không nhân đôi. Ghi chú: năm trước Công nguyên không lưu được (năm phải 1–2100) — ghi niên đại vào `source`.
 */

import { requireConfirm, UserError, UUID_RE } from "./fields.ts";
import type { AdminCtx } from "./admin.ts";

type Args = Record<string, unknown>;

const uuid = (v: unknown, name: string): string => {
  if (typeof v !== "string" || !UUID_RE.test(v))
    throw new UserError(`${name} phải là id (UUID).`);
  return v;
};
const clampInt = (v: unknown, d: number, lo: number, hi: number) =>
  Math.min(Math.max(Number.isInteger(v) ? (v as number) : d, lo), hi);

async function rpc<T = unknown>(
  c: AdminCtx,
  fn: string,
  args?: Record<string, unknown>,
): Promise<T> {
  const { data, error } = await c.db.rpc(fn, args);
  if (error) throw new UserError(error.message);
  return data as T;
}

interface P {
  id: string;
  full_name: string;
  gender: "M" | "F";
  birth_year: number | null;
  death_year: number | null;
  birth_place: string | null;
  source: string | null;
  is_living?: boolean;
  hidden?: boolean;
  locked?: boolean;
  children_count?: number;
  parent_count?: number;
  origin_clan?: string | null;
}
interface Win {
  center: string;
  truncated: boolean;
  persons: P[];
  parents: Array<{
    child_id: string;
    parent_id: string;
    role: "father" | "mother";
  }>;
  spouses: Array<{ a_id: string; b_id: string }>;
}

const years = (p: { birth_year: number | null; death_year: number | null }) =>
  `${p.birth_year ?? "?"}–${p.death_year ?? "?"}`;
const line = (p: P) =>
  `${p.gender === "M" ? "♂" : "♀"} ${p.full_name} (${years(p)}) [${p.id.slice(0, 8)}]${p.locked ? " 🔒" : ""}${p.hidden ? " (ẩn)" : ""}${p.source ? "" : " ⚠chưa nguồn"}`;

export async function dgpOverview(c: AdminCtx): Promise<string> {
  const rootId = await rpc<string | null>(c, "community_root");
  const heads = await rpc<{ total: number; items: P[] }>(
    c,
    "community_branch_heads",
    { p_query: null, p_limit: 40, p_offset: 0, p_gender: null, p_sort: "moi" },
  );
  let rootLine = "Chưa đặt người gốc (admin_dgp_set_root).";
  if (rootId) {
    const w = await rpc<Win>(c, "community_window", {
      p_center: rootId,
      p_up: 1,
      p_down: 1,
      p_limit: 40,
    });
    const r = w.persons.find((p) => p.id === rootId);
    rootLine = r
      ? `Người gốc: ${line(r)} · id đầy đủ ${rootId}`
      : `Người gốc id ${rootId}`;
  }
  const rows = heads.items.map(
    (h) =>
      `- ${line(h)} · id ${h.id}${(h.children_count ?? 0) ? ` · ${h.children_count} con` : ""}`,
  );
  return `${rootLine}\nĐầu nhánh (người chưa có cha mẹ): ${heads.total}${heads.total > rows.length ? ` (hiện ${rows.length} mới nhất)` : ""}\n${rows.join("\n")}`;
}

export async function dgpSearch(c: AdminCtx, a: Args): Promise<string> {
  const q = typeof a.q === "string" ? a.q.trim() : "";
  if (q.length < 2) throw new UserError("q cần ít nhất 2 ký tự.");
  const gender = a.gender === "M" || a.gender === "F" ? a.gender : null;
  const r = await rpc<{ total: number; items: P[] }>(c, "community_search", {
    p_query: q,
    p_limit: clampInt(a.limit, 20, 1, 50),
    p_offset: 0,
    p_gender: gender,
    p_sort: "ten",
  });
  if (!r.items.length) return `Không có ai khớp "${q}".`;
  return `${r.total} kết quả (hiện ${r.items.length}):\n${r.items.map((p) => `${line(p)} · id ${p.id}`).join("\n")}`;
}

export async function dgpTree(c: AdminCtx, a: Args): Promise<string> {
  const id = uuid(a.person_id, "person_id");
  const up = clampInt(a.up, 2, 0, 8);
  const down = clampInt(a.down, 3, 0, 8);
  const w = await rpc<Win>(c, "community_window", {
    p_center: id,
    p_up: up,
    p_down: down,
    p_limit: 300,
  });
  const by = new Map(w.persons.map((p) => [p.id, p]));
  const kids = new Map<string, string[]>();
  const pars = new Map<string, string[]>();
  for (const l of w.parents) {
    (kids.get(l.parent_id) ?? kids.set(l.parent_id, []).get(l.parent_id)!).push(
      l.child_id,
    );
    (pars.get(l.child_id) ?? pars.set(l.child_id, []).get(l.child_id)!).push(
      l.parent_id,
    );
  }
  const sp = new Map<string, string[]>();
  for (const s of w.spouses) {
    (sp.get(s.a_id) ?? sp.set(s.a_id, []).get(s.a_id)!).push(s.b_id);
    (sp.get(s.b_id) ?? sp.set(s.b_id, []).get(s.b_id)!).push(s.a_id);
  }
  const out: string[] = [];
  // tổ tiên (lên tới `up` đời)
  const anc: string[] = [];
  let layer = [id];
  for (let i = 0; i < up; i++) {
    const next = [...new Set(layer.flatMap((x) => pars.get(x) ?? []))];
    for (const x of next)
      anc.push(
        `${"  ".repeat(0)}↑${i + 1}: ${by.has(x) ? line(by.get(x)!) : x}`,
      );
    layer = next;
  }
  if (anc.length) out.push("Tổ tiên:", ...anc, "");
  const seen = new Set<string>();
  const walk = (x: string, d: number) => {
    const p = by.get(x);
    if (!p || seen.has(x)) return;
    seen.add(x);
    const spouses = (sp.get(x) ?? [])
      .map((s) => by.get(s))
      .filter(Boolean) as P[];
    out.push(
      `${"  ".repeat(d)}${line(p)}${spouses.length ? ` ⚭ ${spouses.map((s) => `${s.full_name} [${s.id.slice(0, 8)}]`).join(", ")}` : ""}${(p.children_count ?? 0) > (kids.get(x)?.length ?? 0) ? ` +${(p.children_count ?? 0) - (kids.get(x)?.length ?? 0)} con chưa hiện` : ""}`,
    );
    for (const k of kids.get(x) ?? []) walk(k, d + 1);
  };
  walk(id, 0);
  if (w.truncated) out.push("(cây rất lớn nên chỉ hiện một phần)");
  out.push("", "Id rút gọn 8 ký tự; dùng admin_dgp_search để lấy id đầy đủ.");
  return out.join("\n");
}

export async function dgpUpsert(c: AdminCtx, a: Args): Promise<string> {
  if (!Array.isArray(a.nodes) || a.nodes.length === 0 || a.nodes.length > 500)
    throw new UserError("nodes phải là mảng 1–500 phần tử.");
  const r = await rpc<{
    created: number;
    updated: number;
    links: number;
    ids: Record<string, string>;
    errors: Array<{ key: string; error: string }>;
  }>(c, "community_admin_upsert_nodes", {
    p_nodes: a.nodes,
    p_lock: a.lock !== false,
  });
  const idLines = Object.entries(r.ids).map(([k, v]) => `${k} → ${v}`);
  const err = r.errors.map((e) => `- ${e.key}: ${e.error}`);
  return [
    `Tạo ${r.created}, cập nhật ${r.updated}, nối ${r.links} quan hệ.`,
    err.length
      ? `LỖI (${err.length}) — các nút khác vẫn được áp dụng:\n${err.join("\n")}`
      : "Không có lỗi.",
    "",
    "Khoá → id:",
    ...idLines,
  ].join("\n");
}

export async function dgpEdit(c: AdminCtx, a: Args): Promise<string> {
  const id = uuid(a.person_id, "person_id");
  if (typeof a.patch !== "object" || a.patch === null || Array.isArray(a.patch))
    throw new UserError("patch phải là object.");
  await rpc(c, "community_edit_person", {
    p_id: id,
    p_patch: a.patch,
    p_reason: typeof a.reason === "string" ? a.reason : null,
  });
  return "Đã sửa (có ghi lịch sử, hoàn tác được trong app).";
}

export async function dgpLink(c: AdminCtx, a: Args): Promise<string> {
  const kind = a.kind;
  if (kind !== "parent" && kind !== "spouse")
    throw new UserError('kind phải là "parent" hoặc "spouse".');
  const r = await rpc<{ applied: boolean }>(c, "community_link_propose", {
    p_kind: kind,
    p_a: uuid(a.a, "a"),
    p_b: uuid(a.b, "b"),
    p_note: typeof a.note === "string" ? a.note : null,
  });
  return r.applied ? "Đã nối." : "Đã gửi đề xuất nối (chưa áp dụng).";
}

export async function dgpUnlink(c: AdminCtx, a: Args): Promise<string> {
  requireConfirm(a);
  const kind = a.kind;
  if (kind !== "father" && kind !== "mother" && kind !== "spouse")
    throw new UserError('kind phải là "father", "mother" hoặc "spouse".');
  const n = await rpc<number>(c, "community_admin_unlink", {
    p_kind: kind,
    p_a: uuid(a.a, "a"),
    p_b: kind === "spouse" ? uuid(a.b, "b") : null,
  });
  return n ? "Đã gỡ liên kết." : "Không có liên kết nào để gỡ.";
}

export async function dgpDelete(c: AdminCtx, a: Args): Promise<string> {
  const reason = requireConfirm(a);
  await rpc(c, "community_admin_delete_person", {
    p_id: uuid(a.person_id, "person_id"),
    p_reason: reason,
    p_detach: a.detach === true,
  });
  return "Đã xoá (xoá mềm).";
}

export async function dgpSetRoot(c: AdminCtx, a: Args): Promise<string> {
  const id = a.person_id === null ? null : uuid(a.person_id, "person_id");
  await rpc(c, "community_set_root", { p_person: id });
  return id
    ? "Đã đặt người gốc của cây mặc định."
    : "Đã bỏ người gốc (cây quay về nút gốc ảo).";
}

export async function dgpSetRoles(c: AdminCtx, a: Args): Promise<string> {
  if (!Array.isArray(a.items) || a.items.length > 500)
    throw new UserError("items phải là mảng tối đa 500 mục.");
  const result = await rpc<{
    applied: number;
    errors: { index: number; id?: string; key?: string; error: string }[];
  }>(c, "community_admin_set_roles", { p_items: a.items });
  return [
    `Đã xử lý ${result.applied} mục.`,
    ...result.errors.map(
      ({ index, id, key, error }) =>
        `Mục ${index + 1} (${id ?? key ?? "thiếu id/key"}): ${error}`,
    ),
  ].join("\n");
}

export async function dgpLock(c: AdminCtx, a: Args): Promise<string> {
  await rpc(c, "community_set_lock", {
    p_id: uuid(a.person_id, "person_id"),
    p_locked: a.locked !== false,
  });
  return a.locked === false
    ? "Đã mở khoá dữ kiện."
    : "Đã khoá dữ kiện (cần có nguồn).";
}

export async function dgpMerge(c: AdminCtx, a: Args): Promise<string> {
  const reason = requireConfirm(a);
  await rpc(c, "community_merge", {
    p_keep: uuid(a.keep_id, "keep_id"),
    p_dup: uuid(a.duplicate_id, "duplicate_id"),
    p_reason: reason,
  });
  return "Đã gộp bản trùng vào bản giữ lại (hoàn tác được trong app).";
}

export async function dgpImportClan(c: AdminCtx, a: Args): Promise<string> {
  const r = await rpc<Record<string, number>>(c, "community_import_clan", {
    p_clan: uuid(a.clan_id, "clan_id"),
  });
  return `Đã đưa dòng họ vào Đại gia phả: ${r.imported} người, ${r.parent_links} quan hệ cha mẹ, ${r.spouse_links} vợ chồng; bỏ qua ${r.skipped_living} người còn sống, ${r.skipped_other} khác.`;
}

export async function dgpSyncClan(c: AdminCtx, a: Args): Promise<string> {
  const r = await rpc<Record<string, number>>(c, "community_sync_origin", {
    p_clan: a.clan_id === undefined ? null : uuid(a.clan_id, "clan_id"),
  });
  return `Đồng bộ từ danh bạ dòng họ: ${r.updated} cập nhật, ${r.retired} đã rút khỏi danh bạ, ${r.hidden} bị ẩn.`;
}

export async function dgpQueue(c: AdminCtx, a: Args): Promise<string> {
  const r = await rpc<{
    total: number;
    items: Array<P & { report_count?: number; reasons?: string[] }>;
  }>(c, "community_mod_queue", {
    p_limit: clampInt(a.limit, 20, 1, 50),
    p_offset: Math.max(
      Number.isInteger(a.offset) ? (a.offset as number) : 0,
      0,
    ),
  });
  if (!r.items?.length) return "Hàng chờ xử lý trống.";
  return `${r.total} mục:\n${r.items.map((p) => `${line(p)} · id ${p.id}${p.report_count ? ` · ${p.report_count} báo cáo` : ""}${p.reasons?.length ? ` · ${p.reasons.join(",")}` : ""}`).join("\n")}`;
}

export async function dgpResolve(c: AdminCtx, a: Args): Promise<string> {
  if (a.action !== "hide" && a.action !== "restore" && a.action !== "dismiss")
    throw new UserError('action phải là "hide", "restore" hoặc "dismiss".');
  await rpc(c, "community_mod_resolve", {
    p_person: uuid(a.person_id, "person_id"),
    p_action: a.action,
  });
  return `Đã xử lý (${a.action}).`;
}

export const COMMUNITY_OPS: Record<
  string,
  (c: AdminCtx, a: Args) => Promise<string>
> = {
  admin_dgp_overview: (c) => dgpOverview(c),
  admin_dgp_search: dgpSearch,
  admin_dgp_tree: dgpTree,
  admin_dgp_upsert: dgpUpsert,
  admin_dgp_edit: dgpEdit,
  admin_dgp_link: dgpLink,
  admin_dgp_unlink: dgpUnlink,
  admin_dgp_delete: dgpDelete,
  admin_dgp_set_root: dgpSetRoot,
  admin_dgp_set_roles: dgpSetRoles,
  admin_dgp_lock: dgpLock,
  admin_dgp_merge: dgpMerge,
  admin_dgp_import_clan: dgpImportClan,
  admin_dgp_sync_clan: dgpSyncClan,
  admin_dgp_queue: dgpQueue,
  admin_dgp_resolve: dgpResolve,
};
