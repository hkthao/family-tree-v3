import { useQuery } from "@tanstack/react-query";

import { IconClock, IconCopy } from "@/components/icons";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { effectiveRole, useClanContext } from "@/hooks/useClanContext";
import { supabase } from "@/lib/supabase";
import { daysLeft } from "@/pages/KhoeCard";

import { t } from "@lingui/core/macro";

interface SentRow {
  id: string;
  token: string;
  to_name: string | null;
  message: string | null;
  view_count: number;
  expires_at: string;
  created_at: string;
}

/** Tab "Đã gửi": các thiệp chúc Tết mình đã tạo (gửi cho ai, còn hạn mấy ngày, đã mở mấy lần) và nút sao chép lại link. */
export default function TetSentCards() {
  const { clan } = useClanContext();
  const { user } = useAuth();
  const toast = useToast();
  const isMember = effectiveRole(clan) !== null;
  const q = useQuery({
    queryKey: ["tet-sent-cards", clan.id, user?.id],
    enabled: !!user?.id && isMember,
    queryFn: async (): Promise<SentRow[]> => {
      const { data, error } = await supabase
        .from("card_shares")
        .select(
          "id, token, to_name, message, view_count, expires_at, created_at",
        )
        .eq("clan_id", clan.id)
        .eq("created_by", user!.id)
        .eq("kind", "greeting")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw new Error(error.message);
      return (data ?? []) as SentRow[];
    },
  });

  if (!isMember)
    return (
      <p className="text-sm text-muted-foreground">
        {t`Bạn cần là thành viên dòng họ để xem thiệp đã gửi.`}
      </p>
    );
  if (q.isLoading)
    return <p className="text-muted-foreground">{t`Đang tải…`}</p>;
  if (q.isError)
    return (
      <p className="text-sm text-destructive">{(q.error as Error).message}</p>
    );
  const rows = q.data ?? [];
  if (rows.length === 0)
    return (
      <p className="text-sm text-muted-foreground">
        {t`Bạn chưa tạo thiệp nào. Vào tab “Gửi thiệp”, chọn người nhận rồi bấm “Sao chép link”.`}
      </p>
    );

  async function copy(token: string) {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/khoe/${token}`,
      );
      toast.success(t`Đã sao chép link thiệp.`);
    } catch {
      toast.error(t`Không sao chép được`);
    }
  }

  return (
    <ul className="space-y-2">
      {rows.map((r) => {
        const left = daysLeft(r.expires_at);
        const expired = left <= 0;
        return (
          <li
            key={r.id}
            className="flex items-start gap-3 rounded-lg border bg-card p-3"
          >
            <div className="min-w-0 flex-1">
              <div className="font-medium">
                {r.to_name ? t`Gửi ${r.to_name}` : t`Thiệp chúc Tết`}
              </div>
              {r.message && (
                <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                  {r.message}
                </p>
              )}
              <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                <span>
                  {new Date(r.created_at).toLocaleDateString("vi-VN")}
                </span>
                <span className="inline-flex items-center gap-1">
                  <IconClock className="h-3.5 w-3.5" />
                  {expired ? t`Đã hết hạn` : t`Còn ${left} ngày`}
                </span>
                <span>{t`${r.view_count} lượt mở`}</span>
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              className="shrink-0"
              disabled={expired}
              aria-label={t`Sao chép link`}
              title={t`Sao chép link`}
              onClick={() => void copy(r.token)}
            >
              <IconCopy className="h-4 w-4" />
            </Button>
          </li>
        );
      })}
    </ul>
  );
}
