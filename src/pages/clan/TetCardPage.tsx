import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";

import { effectiveRole, useClanContext } from "@/hooks/useClanContext";
import { parseGreetingDesign } from "@/lib/cards/greetingDesign";
import { supabase } from "@/lib/supabase";
import TetCardEditor from "@/pages/clan/TetCardEditor";

import { t } from "@lingui/core/macro";

/**
 * Trang riêng của trình thiết kế thiệp: `/clans/:id/thiep/new` (tạo) và `/clans/:id/thiep/:cardId/edit` (sửa, nạp lại thiết kế đã lưu).
 * Nằm ngoài khung tab của hub Thiệp để có đủ không gian; nút "Danh sách thiệp" quay về hub.
 */
export default function TetCardPage() {
  const { clan } = useClanContext();
  const { cardId } = useParams<{ cardId: string }>();
  const isMember = effectiveRole(clan) !== null;

  const q = useQuery({
    queryKey: ["tet-card", clan.id, cardId],
    enabled: !!cardId && isMember,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("card_shares")
        .select("id, token, design, to_person_id, message")
        .eq("id", cardId!)
        .eq("clan_id", clan.id)
        .eq("kind", "greeting")
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data as { id: string; token: string; design: unknown; to_person_id: string | null; message: string | null } | null;
    },
  });

  let body;
  if (!cardId) {
    body = <TetCardEditor />;
  } else if (q.isLoading) {
    body = <p className="text-muted-foreground">{t`Đang tải…`}</p>;
  } else if (q.isError || !q.data) {
    body = (
      <p className="text-sm text-muted-foreground">
        {q.isError ? (q.error as Error).message : t`Không tìm thấy thiệp này (có thể đã bị xoá hoặc hết hạn).`}
      </p>
    );
  } else {
    // key: đổi thiệp thì dựng lại trình thiết kế với thiết kế của thiệp đó.
    body = (
      <TetCardEditor
        key={q.data.id}
        cardId={q.data.id}
        token={q.data.token}
        initial={parseGreetingDesign(q.data.design, { toId: q.data.to_person_id ?? "" })}
      />
    );
  }

  return <div>{body}</div>;
}
