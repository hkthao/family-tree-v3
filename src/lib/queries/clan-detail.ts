import type { SupabaseClient } from "@supabase/supabase-js";

import { supabase as defaultClient } from "@/lib/supabase";
import type { Database } from "@/lib/database.types";

type Client = SupabaseClient<Database>;

export interface ClanDetail {
  id: string;
  name: string;
  /** Số người trong danh bạ. */
  person_count: number;
  description: string | null;
  visibility: "private" | "public";
  /** 'historical' = dòng họ lịch sử (gia phả vua chúa, quý tộc, quan lại…) có trích dẫn nguồn. */
  kind: "family" | "historical";
  historical_category: "royal" | "noble" | "official" | "military" | null;
  /** Viền avatar chung của cả dòng họ (xem AvatarFrame). */
  avatar_frame: string | null;
  hide_living_for_nonmembers: boolean;
  hide_photos_in_share: boolean;
  /** Người đã mất: hiện thêm ngày giỗ + tuổi thọ (cây + sổ PDF). */
  display_death_details: boolean;
  /** Người sống: hiện đầy đủ ngày-tháng-năm sinh (sổ PDF; ô trên cây chỉ ghi năm). */
  display_living_full_dob: boolean;
  /** Số đời mặc định khi mở Cây gia phả: 3 / 4 / 5 / 8; 0 = tất cả. */
  tree_default_depth: number;
  /** Link chia sẻ được xem thêm thông tin người còn sống (ngày sinh). */
  share_show_living: boolean;
  /** Chủ đề của dòng họ: "auto" = theo lịch của chủ đề, "fixed" = luôn dùng theme_id, "off" = giao diện mặc định. */
  theme_mode: "auto" | "fixed" | "off";
  theme_id: string | null;
  /** Nền trong chủ đề: null = không hình, "none", id hình tải lên hoặc "builtin:<id>". */
  theme_background: string | null;
  /**
   * Offset hiển thị "Đời N" — 0 (mặc định) = Thuỷ tổ là Đời 1;
   * 1 = Thuỷ tổ là Đời 0. DB vẫn lưu generation thực (1-based).
   */
  generation_offset: number;
  /** Người xem công khai (đăng nhập, không phải thành viên) được xem phần nào.
   *  Chỉ có hiệu lực khi visibility='public'. */
  public_show_tree: boolean;
  /** Các phần cho xem ngoài cây (clans.share_sections): với dòng họ công khai là phần người xem công khai đọc được. */
  share_sections: string[];
  max_persons: number;
  max_users: number;
  data_version: number;
  owner_id: string | null;
  /** Key tính năng phụ đang TẮT cho dòng họ này (opt-out). Rỗng = bật hết. */
  disabled_features: string[];
  /** Caller's role in this clan, derived from clan_members. */
  myRole: "admin" | "editor" | "viewer" | null;
  /**
   * True when the caller has profiles.is_platform_admin = true. Treated as
   * effective admin for every clan in UI gates; the underlying RLS helpers
   * already grant the access, this surfaces it so pages can render the
   * admin-only controls without re-fetching the profile.
   */
  isPlatformAdmin: boolean;
}

/**
 * Fetch one clan + caller's role. Returns null if the caller has no access
 * (RLS hides the row, so the query simply returns empty).
 */
export async function getClanDetail(
  clanId: string,
  userId: string,
  client: Client = defaultClient,
): Promise<ClanDetail | null> {
  const [
    { data: clan, error: clanErr },
    { data: membership },
    { data: profile },
  ] = await Promise.all([
    client
      .from("clans")
      .select(
        "id, name, person_count, description, visibility, kind, historical_category, avatar_frame, hide_living_for_nonmembers, hide_photos_in_share, display_death_details, display_living_full_dob, tree_default_depth, share_show_living, theme_mode, theme_id, theme_background, generation_offset, public_show_tree, share_sections, max_persons, max_users, data_version, owner_id, disabled_features",
      )
      .eq("id", clanId)
      .maybeSingle(),
    client
      .from("clan_members")
      .select("role")
      .eq("clan_id", clanId)
      .eq("user_id", userId)
      .maybeSingle(),
    client
      .from("profiles")
      .select("is_platform_admin")
      .eq("id", userId)
      .maybeSingle(),
  ]);

  if (clanErr) throw new Error(clanErr.message);
  if (!clan) return null;

  return {
    ...clan,
    visibility: clan.visibility as ClanDetail["visibility"],
    kind: clan.kind as ClanDetail["kind"],
    theme_mode: clan.theme_mode === "off" || clan.theme_mode === "fixed" ? clan.theme_mode : "auto",
    theme_id: clan.theme_id ?? null,
    theme_background: clan.theme_background ?? null,
    historical_category: clan.historical_category as ClanDetail["historical_category"],
    myRole: (membership?.role as ClanDetail["myRole"]) ?? null,
    isPlatformAdmin: !!profile?.is_platform_admin,
  };
}
