import { useQuery } from "@tanstack/react-query";
import { t } from "@lingui/core/macro";

import { useAuth } from "@/hooks/useAuth";
import { listClanMembers } from "@/lib/queries/members";
import { queryKeys } from "@/lib/queries/keys";

/** Tên hiển thị của người đăng / bình luận theo user_id. Người đã rời họ hoặc chưa tải xong: "Thành viên", không lộ mã. */
export function useMemberName(clanId: string) {
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const { data } = useQuery({
    queryKey: queryKeys.clanMembers(clanId, userId),
    queryFn: () => listClanMembers(clanId),
    enabled: !!clanId && !!userId,
    staleTime: 30_000,
  });
  return (authorId: string) =>
    data?.find((member) => member.user_id === authorId)?.display_name?.trim() || t`Thành viên`;
}
