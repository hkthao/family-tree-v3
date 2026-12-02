/**
 * share-view?khoe=<token>: dữ liệu cho trang thiệp khoe /khoe/:token (docs/plan-thiep-khoe-design.md), trả qua function thay vì
 * để khách đọc thẳng bảng `card_shares`. Chỉ trả thiệp CÒN HẠN; mọi lỗi → 404 trơn (không lộ lý do). Chỉ chứa thứ người tạo đã
 * công khai (tiêu đề, phụ đề, ảnh thiệp, hạn) + tên họ và cờ "họ công khai cây" để trang hiện nút "Xem cây gia phả".
 */

// deno-lint-ignore no-explicit-any
type Sb = any;

export interface KhoePayload {
  clan_id: string;
  clan_name: string | null;
  /** Dòng họ công khai và cho xem cây → trang có nút "Xem cây gia phả". */
  public_tree: boolean;
  /** Dòng họ công khai: các khoá share_sections đang bật, để trang thiệp hiện đủ menu trang dòng họ. Họ riêng tư thì không có. */
  site_sections?: string[];
  card: { title: string; subtitle: string | null; image_path: string; expires_at: string };
  /** Có khi đây là thiệp chúc gửi một người (kind = greeting): trang hiện "Thiệp chúc Tết gửi <người nhận>". */
  greeting?: { to_name: string | null; from_name: string | null; message: string | null };
}

const TOKEN = /^[A-Za-z0-9_-]{16,64}$/;

export async function loadKhoe(sb: Sb, token: string | null): Promise<{ status: 200; body: KhoePayload } | { status: 404; body: { error: string } }> {
  const miss = { status: 404 as const, body: { error: "Không tìm thấy thiệp." } };
  if (!token || !TOKEN.test(token)) return miss;
  const { data: row } = await sb
    .from("card_shares")
    .select("title, subtitle, image_path, clan_id, expires_at, kind, to_name, from_name, message")
    .eq("token", token)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  if (!row) return miss;
  const { data: clan } = await sb.from("clans").select("name, visibility, public_show_tree, share_sections").eq("id", row.clan_id).maybeSingle();
  return {
    status: 200,
    body: {
      clan_id: row.clan_id,
      clan_name: (clan?.name as string | null) ?? null,
      public_tree: clan?.visibility === "public" && !!clan?.public_show_tree,
      ...(clan?.visibility === "public" ? { site_sections: (clan?.share_sections as string[] | null) ?? [] } : {}),
      card: { title: row.title, subtitle: row.subtitle ?? null, image_path: row.image_path, expires_at: row.expires_at },
      ...(row.kind === "greeting" ? { greeting: { to_name: row.to_name ?? null, from_name: row.from_name ?? null, message: row.message ?? null } } : {}),
    },
  };
}
