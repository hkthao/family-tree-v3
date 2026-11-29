import { useQuery } from "@tanstack/react-query";

import { isClanAdmin } from "@/hooks/useClanContext";
import type { ClanDetail } from "@/lib/queries/clan-detail";
import { getOrCreateShareLink } from "@/lib/queries/share-links";
import { shareLinkUrl } from "@/lib/shareUrls";

/**
 * Địa chỉ TRANG CHIA SẺ của dòng họ (link xem cây, dùng lại link đang còn hạn) để in thành mã QR trên poster / tài liệu.
 * Chỉ quản trị dòng họ tạo được link (RLS), nên người khác nhận null và nơi gọi tự dùng đường dẫn trong app thay thế.
 */
export function useClanShareUrl(clan: Pick<ClanDetail, "id" | "myRole" | "isPlatformAdmin"> | undefined): string | null {
  const admin = !!clan && isClanAdmin(clan);
  const { data } = useQuery({
    queryKey: ["clan-share-url", clan?.id],
    queryFn: () => getOrCreateShareLink(clan!.id, { kind: "tree" }),
    enabled: admin,
    staleTime: 10 * 60 * 1000,
  });
  return data ? shareLinkUrl(window.location.origin, data) : null;
}
