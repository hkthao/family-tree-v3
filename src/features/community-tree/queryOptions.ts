import { supabase } from "@/lib/supabase";

import { getClanImportPreferences, getStatus, listDescentClaims, listDescentClans } from "./api";

/**
 * Tuỳ chọn riêng cho mọi truy vấn của cây cộng đồng. Cây này là dữ liệu CHUNG, nhiều người sửa liên tục, nên khác với mặc định của app
 * (làm tươi 4 giờ, không tải lại khi mở lại): ở đây dữ liệu coi là cũ sau 15 giây và được tải lại mỗi khi màn hình mở lại.
 * Đặt ở từng truy vấn (không đổi queryClient dùng chung) để không ảnh hưởng chức năng dòng họ.
 */
export const COMMUNITY_QUERY = {
  staleTime: 15_000,
  refetchOnMount: true,
} as const;

export function communityStatusQuery(userId: string | undefined) {
  return {
    queryKey: ["community", "status", userId],
    queryFn: getStatus,
    ...COMMUNITY_QUERY,
  };
}

export function clanImportPreferencesQuery(userId: string | undefined, clanId: string | undefined) {
  return {
    queryKey: ["community", "clan-import-preferences", userId, clanId],
    queryFn: () => getClanImportPreferences(clanId!),
    enabled: !!userId && !!clanId,
    staleTime: 0,
    refetchOnMount: "always",
  } as const;
}

export const clanCommunitySettingsPath = (clanId: string) =>
  `/clans/${clanId}/settings?muc=chung#dai-gia-pha`;

export interface ImportableClan {
  id: string;
  name: string;
  person_count: number | null;
  kind: string;
}

export function importableClansQuery(ownerId: string | undefined) {
  return {
    queryKey: ["community", "importable-clans", ownerId],
    queryFn: async (): Promise<ImportableClan[]> => {
      if (!ownerId) return [];
      const { data, error } = await supabase
        .from("clans")
        .select("id, name, person_count, kind")
        .eq("owner_id", ownerId)
        .eq("visibility", "public")
        .eq("public_show_tree", true)
        .order("name")
        .limit(50);
      if (error) throw new Error(error.message);
      return data ?? [];
    },
    ...COMMUNITY_QUERY,
  };
}


export function descentClaimsQuery(userId: string | undefined) {
  return {
    queryKey: ["community", "descent-claims", userId],
    queryFn: listDescentClaims,
    ...COMMUNITY_QUERY,
  };
}

export function claimableClansQuery(userId: string | undefined) {
  return {
    queryKey: ["community", "descent-clans", userId],
    queryFn: listDescentClans,
    ...COMMUNITY_QUERY,
  };
}
