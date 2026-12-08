/**
 * Chủ đề giao diện cho token admin hệ thống (docs/plan-chu-de-giao-dien.md, mục 2.5b).
 * Cùng bộ kiểm định token và bộ giải với app (src/lib/themes) — không có đường thứ hai. RLS chỉ cho admin hệ thống ghi.
 */

import crypto from "node:crypto";

import sharp, { type OutputInfo } from "sharp";

import { resolveTheme } from "@/lib/themes/resolve";
import {
  hslContrast,
  isValidThemeSlug,
  validateTokens,
} from "@/lib/themes/tokens";
import type { ScheduleRange, Theme, ThemeStatus } from "@/lib/themes/types";

import type { AdminCtx } from "./admin.ts";
import { requireConfirm, UserError, UUID_RE } from "./fields.ts";
import { downloadImage } from "./photo.ts";

type Args = Record<string, unknown>;

const COLS =
  "id, slug, name, name_en, description, status, priority, schedule, tokens, slots, greeting, countdown, version, published_at, updated_at";
const KINDS = ["background", "hero", "corner", "footer", "divider"] as const;
/** Cạnh dài tối đa theo ô; nền 1600, còn lại nhỏ hơn. */
const MAX_EDGE: Record<string, number> = {
  background: 1600,
  hero: 1600,
  corner: 600,
  footer: 1600,
  divider: 1200,
};
const MAX_BYTES = 500 * 1024;

const uuid = (v: unknown, name: string): string => {
  if (typeof v !== "string" || !UUID_RE.test(v))
    throw new UserError(`${name} phải là id (UUID).`);
  return v;
};
const str = (v: unknown, name: string, max: number): string => {
  if (typeof v !== "string" || !v.trim())
    throw new UserError(`${name} là bắt buộc.`);
  if (v.length > max) throw new UserError(`${name} quá dài (tối đa ${max}).`);
  return v.trim();
};
const optStr = (v: unknown, name: string, max: number): string | null =>
  v == null || v === "" ? null : str(v, name, max);

function checkSchedule(v: unknown): ScheduleRange[] {
  if (!Array.isArray(v) || v.length > 12)
    throw new UserError("schedule phải là mảng ≤ 12 khoảng ngày.");
  return v.map((r, i) => {
    const x = r as ScheduleRange;
    const pt = (
      p: { y?: number; m: number; d: number } | undefined,
      n: string,
    ) => {
      if (
        !p ||
        !Number.isInteger(p.m) ||
        p.m < 1 ||
        p.m > 12 ||
        !Number.isInteger(p.d) ||
        p.d < 1 ||
        p.d > 31
      )
        throw new UserError(`schedule[${i}].${n}: cần {m: 1-12, d: 1-31, y?}.`);
      if (
        p.y !== undefined &&
        (!Number.isInteger(p.y) || p.y < 1900 || p.y > 2200)
      )
        throw new UserError(`schedule[${i}].${n}.y không hợp lệ.`);
      return p.y === undefined
        ? { m: p.m, d: p.d }
        : { y: p.y, m: p.m, d: p.d };
    };
    if (x?.calendar !== "solar" && x?.calendar !== "lunar")
      throw new UserError(
        `schedule[${i}].calendar phải là "solar" hoặc "lunar".`,
      );
    if (x.repeat !== undefined && x.repeat !== "once" && x.repeat !== "yearly")
      throw new UserError(`schedule[${i}].repeat phải là once|yearly.`);
    return {
      calendar: x.calendar,
      from: pt(x.from, "from"),
      to: pt(x.to, "to"),
      ...(x.repeat ? { repeat: x.repeat } : {}),
    };
  });
}

const rangeText = (r: ScheduleRange) => {
  const f = (p: ScheduleRange["from"]) =>
    `${p.d}/${p.m}${p.y ? `/${p.y}` : ""}`;
  return `${f(r.from)}→${f(r.to)} ${r.calendar === "lunar" ? "âm" : "dương"}${r.from.y == null || r.repeat === "yearly" ? " hằng năm" : ""}`;
};

interface Row {
  id: string;
  slug: string;
  name: string;
  name_en: string | null;
  description: string | null;
  status: ThemeStatus;
  priority: number;
  schedule: ScheduleRange[];
  tokens: Theme["tokens"];
  slots: Record<string, unknown>;
  greeting: Record<string, unknown>;
  countdown: Record<string, unknown>;
  version: number;
  published_at: string | null;
  updated_at: string;
}
const toTheme = (r: Row): Theme => ({
  id: r.id,
  slug: r.slug,
  name: r.name,
  nameEn: r.name_en,
  status: r.status,
  priority: r.priority,
  schedule: r.schedule ?? [],
  tokens: r.tokens ?? {},
  slots: r.slots ?? {},
  greeting: r.greeting ?? {},
  countdown: r.countdown ?? {},
  version: r.version,
});

async function load(c: AdminCtx, a: Args): Promise<Row> {
  let q = c.db.from("themes").select(COLS);
  if (typeof a.theme_id === "string")
    q = q.eq("id", uuid(a.theme_id, "theme_id"));
  else if (typeof a.slug === "string") q = q.eq("slug", a.slug);
  else throw new UserError("Truyền theme_id hoặc slug.");
  const { data, error } = await q.maybeSingle();
  if (error) throw new UserError(error.message);
  if (!data) throw new UserError("Không tìm thấy chủ đề.");
  return data as Row;
}

export async function listThemes(c: AdminCtx): Promise<string> {
  const { data, error } = await c.db
    .from("themes")
    .select(COLS)
    .order("priority", { ascending: false })
    .order("slug");
  if (error) throw new Error(error.message);
  if (!data?.length) return "Chưa có chủ đề nào.";
  return (data as Row[])
    .map(
      (r) =>
        `${r.id} · ${r.slug} · ${r.name} · ${r.status === "published" ? "ĐÃ ĐĂNG" : r.status === "draft" ? "NHÁP" : "LƯU TRỮ"} · ưu tiên ${r.priority} · v${r.version}\n   lịch: ${r.schedule?.length ? r.schedule.map(rangeText).join("; ") : "(không có — chỉ chọn cố định)"}`,
    )
    .join("\n");
}

export async function getTheme(c: AdminCtx, a: Args): Promise<string> {
  const r = await load(c, a);
  const { data: assets } = await c.db
    .from("theme_assets")
    .select("id, kind, path, width, height, bytes, credit, license, alt")
    .eq("theme_id", r.id)
    .order("kind")
    .order("sort");
  return JSON.stringify({ ...r, assets: assets ?? [] }, null, 1);
}

function patchOf(a: Args, creating: boolean): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (creating) {
    if (!isValidThemeSlug(a.slug))
      throw new UserError(
        'slug phải gồm a-z, 0-9, gạch ngang (2-41 ký tự), vd. "noel".',
      );
    out.slug = a.slug;
    out.name = str(a.name, "name", 80);
  } else if (a.name !== undefined) out.name = str(a.name, "name", 80);
  if (a.name_en !== undefined) out.name_en = optStr(a.name_en, "name_en", 80);
  if (a.description !== undefined)
    out.description = optStr(a.description, "description", 300);
  if (a.priority !== undefined) {
    if (
      !Number.isInteger(a.priority) ||
      (a.priority as number) < 0 ||
      (a.priority as number) > 100
    )
      throw new UserError("priority là số nguyên 0-100.");
    out.priority = a.priority;
  }
  if (a.schedule !== undefined) out.schedule = checkSchedule(a.schedule);
  if (a.tokens !== undefined) {
    const errs = validateTokens(a.tokens);
    if (errs.length)
      throw new UserError(
        `tokens không hợp lệ: ${errs.slice(0, 5).join("; ")}`,
      );
    out.tokens = a.tokens;
  }
  for (const k of ["greeting", "countdown"] as const) {
    if (a[k] !== undefined) {
      if (!a[k] || typeof a[k] !== "object" || Array.isArray(a[k]))
        throw new UserError(`${k} phải là đối tượng.`);
      if (JSON.stringify(a[k]).length > 4000)
        throw new UserError(`${k} quá dài.`);
      out[k] = a[k];
    }
  }
  return out;
}

export async function createTheme(c: AdminCtx, a: Args): Promise<string> {
  const patch = patchOf(a, true);
  const { data, error } = await c.db
    .from("themes")
    .insert({ status: "draft", ...patch })
    .select("id")
    .single();
  if (error)
    throw new UserError(
      error.code === "23505" ? `slug "${a.slug}" đã tồn tại.` : error.message,
    );
  return `Đã tạo chủ đề "${patch.name}" (id ${data.id}) ở dạng NHÁP. Thêm hình bằng admin_set_theme_asset, xem thử bằng admin_preview_theme, rồi admin_publish_theme.`;
}

export async function updateTheme(c: AdminCtx, a: Args): Promise<string> {
  const id = uuid(a.theme_id, "theme_id");
  const { theme_id: _i, slug: _s, ...rest } = a;
  const patch = patchOf(rest, false);
  if (!Object.keys(patch).length)
    throw new UserError("Không có trường nào để ghi.");
  const { data, error } = await c.db
    .from("themes")
    .update(patch)
    .eq("id", id)
    .select("version, status");
  if (error) throw new UserError(error.message);
  if (!data?.length) throw new UserError("Không tìm thấy chủ đề.");
  return `Đã cập nhật (v${data[0].version}${data[0].status === "published" ? ", chủ đề ĐÃ ĐĂNG nên người dùng thấy ngay" : ""}).`;
}

/** Cặp (chữ, nền) phải đạt tương phản AA khi cả hai cùng được chủ đề đặt. */
const PAIRS: [string, string][] = [
  ["foreground", "background"],
  ["card-foreground", "card"],
  ["primary-foreground", "primary"],
  ["muted-foreground", "muted"],
];
export function contrastProblems(tokens: Theme["tokens"]): string[] {
  const out: string[] = [];
  for (const scheme of ["light", "dark"] as const) {
    const m = tokens[scheme];
    if (!m) continue;
    for (const [fg, bg] of PAIRS) {
      if (!m[fg] || !m[bg]) continue;
      const r = hslContrast(m[fg], m[bg]);
      if (r != null && r < 4.5)
        out.push(`${scheme}: ${fg} / ${bg} chỉ ${r.toFixed(1)}:1 (cần ≥ 4.5)`);
    }
  }
  return out;
}

export async function publishTheme(c: AdminCtx, a: Args): Promise<string> {
  const r = await load(c, a);
  const bad = contrastProblems(r.tokens);
  if (bad.length)
    throw new UserError(
      `Không đăng được, tương phản chưa đạt: ${bad.join("; ")}`,
    );
  const { error } = await c.db
    .from("themes")
    .update({ status: "published" })
    .eq("id", r.id);
  if (error) throw new UserError(error.message);
  return `Đã đăng "${r.name}". ${r.schedule.length ? "Dòng họ đang để Tự động sẽ thấy trong lịch: " + r.schedule.map(rangeText).join("; ") : "Chưa có lịch: chỉ dòng họ chọn cố định mới dùng."}`;
}

export async function archiveTheme(c: AdminCtx, a: Args): Promise<string> {
  const r = await load(c, a);
  requireConfirm(a);
  const { error } = await c.db
    .from("themes")
    .update({ status: "archived" })
    .eq("id", r.id);
  if (error) throw new UserError(error.message);
  return `Đã lưu trữ "${r.name}". Dòng họ đang chọn cố định chủ đề này sẽ về giao diện mặc định.`;
}

export async function previewTheme(c: AdminCtx, a: Args): Promise<string> {
  const day =
    a.date === undefined
      ? new Date().toISOString().slice(0, 10)
      : String(a.date).slice(0, 10);
  const date = new Date(`${day}T12:00:00`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(date.getTime()))
    throw new UserError("date phải dạng YYYY-MM-DD.");
  const { data, error } = await c.db
    .from("themes")
    .select(COLS)
    .eq("status", "published");
  if (error) throw new Error(error.message);
  const hit = resolveTheme(
    { mode: "auto" },
    ((data ?? []) as Row[]).map(toTheme),
    date,
  );
  return hit
    ? `Ngày ${day} (dòng họ để Tự động): chủ đề "${hit.name}" (${hit.slug}).`
    : `Ngày ${day} (dòng họ để Tự động): không chủ đề nào → giao diện mặc định.`;
}

async function loadImage(a: Args): Promise<Buffer> {
  const hasUrl = typeof a.image_url === "string" && a.image_url.trim() !== "";
  const hasB64 =
    typeof a.image_base64 === "string" && a.image_base64.trim() !== "";
  if (hasUrl === hasB64)
    throw new UserError("Truyền đúng MỘT trong image_url hoặc image_base64.");
  if (hasUrl) return downloadImage((a.image_url as string).trim());
  const raw = Buffer.from(
    (a.image_base64 as string)
      .replace(/^data:image\/[a-z+]+;base64,/i, "")
      .replace(/\s+/g, ""),
    "base64",
  );
  if (!raw.length || raw.length > 8 * 1024 * 1024)
    throw new UserError("image_base64 rỗng hoặc quá lớn (≤ 8 MB).");
  return raw;
}

/** Nén về WebP ≤ 500 KB, cạnh dài theo ô. */
async function toThemeWebp(
  input: Buffer,
  kind: string,
): Promise<{ buf: Buffer; width: number; height: number }> {
  const edge = MAX_EDGE[kind] ?? 1200;
  for (let quality = 82; ; quality -= 12) {
    let out: { data: Buffer; info: OutputInfo };
    try {
      out = await sharp(input, {
        failOn: "error",
        limitInputPixels: 80_000_000,
      })
        .rotate()
        .resize(edge, edge, { fit: "inside", withoutEnlargement: true })
        .webp({ quality })
        .toBuffer({ resolveWithObject: true });
    } catch {
      throw new UserError("Không đọc được ảnh (chỉ nhận JPEG, PNG, WebP).");
    }
    if (out.data.length <= MAX_BYTES)
      return { buf: out.data, width: out.info.width, height: out.info.height };
    if (quality <= 40)
      throw new UserError(
        "Ảnh vẫn > 500 KB sau khi nén; hãy dùng ảnh nhỏ/đơn giản hơn.",
      );
  }
}

export async function setThemeAsset(c: AdminCtx, a: Args): Promise<string> {
  const r = await load(c, a);
  const kind = a.kind as (typeof KINDS)[number];
  if (!KINDS.includes(kind))
    throw new UserError(`kind phải là: ${KINDS.join(", ")}.`);
  const credit = optStr(a.credit, "credit (nguồn/tác giả)", 300);
  const license = optStr(a.license, "license (giấy phép)", 200);
  const alt = optStr(a.alt, "alt", 200);
  const { buf, width, height } = await toThemeWebp(await loadImage(a), kind);
  const hash = crypto
    .createHash("sha256")
    .update(buf)
    .digest("hex")
    .slice(0, 16);
  const path = `${r.id}/${kind}-${hash}.webp`;
  const up = await c.db.storage
    .from("theme-assets")
    .upload(path, buf, {
      upsert: true,
      contentType: "image/webp",
      cacheControl: "31536000",
    });
  if (up.error) throw new UserError(`Không tải lên được: ${up.error.message}`);
  const { data: asset, error } = await c.db
    .from("theme_assets")
    .insert({
      theme_id: r.id,
      kind,
      path,
      width,
      height,
      bytes: buf.length,
      credit,
      license,
      alt,
    })
    .select("id")
    .single();
  if (error) throw new UserError(error.message);
  // Ô đơn (hero/corner/footer/divider) thay bản cũ; nền (background) cộng dồn vào danh sách `backgrounds`.
  const slots = { ...(r.slots ?? {}) } as Record<string, unknown>;
  if (kind === "background")
    slots.backgrounds = [
      ...((slots.backgrounds as { asset_id: string }[]) ?? []),
      { asset_id: asset.id },
    ];
  else slots[kind] = { asset_id: asset.id };
  const { error: e2 } = await c.db
    .from("themes")
    .update({ slots })
    .eq("id", r.id);
  if (e2) throw new UserError(e2.message);
  return `Đã đặt hình ${kind} cho "${r.name}" (${width}×${height}, ${Math.round(buf.length / 1024)} KB, asset ${asset.id}).`;
}

export const THEME_OPS: Record<
  string,
  (c: AdminCtx, a: Args) => Promise<string>
> = {
  admin_list_themes: (c) => listThemes(c),
  admin_get_theme: getTheme,
  admin_create_theme: createTheme,
  admin_update_theme: updateTheme,
  admin_set_theme_asset: setThemeAsset,
  admin_publish_theme: publishTheme,
  admin_archive_theme: archiveTheme,
  admin_preview_theme: previewTheme,
};
