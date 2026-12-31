import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useConfirm } from "@/components/ConfirmDialog";
import { friendlyError } from "@/components/ErrorState";
import { useToast } from "@/components/Toast";
import { DividedList } from "@/components/DividedList";
import { ListItemRow } from "@/components/ListItemRow";
import { IconTrash } from "@/components/icons";
import { currentIntlTag } from "@/lib/i18n";
import { listCalendarAppTokens, revokeCalendarAppToken } from "@/lib/queries/calendar-app-tokens";

import { t } from "@lingui/core/macro";

/** Các máy đang cho app Lịch Họ Việt đọc lịch dòng họ; thu hồi từng máy. */
export function CalendarAppConnections({ clanId, userId, open }: { clanId: string; userId: string; open: boolean }) {
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const key = ["calendar-app-tokens", clanId, userId];
  const { data: tokens } = useQuery({
    queryKey: key,
    queryFn: () => listCalendarAppTokens(clanId, userId),
    enabled: open,
  });
  const revoke = useMutation({
    mutationFn: (id: string) => revokeCalendarAppToken(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: key });
      toast.success(t`Đã thu hồi quyền của app Lịch`);
    },
    onError: (e) => toast.error(t`Không thu hồi được`, { description: friendlyError(e) }),
  });
  if (!tokens?.length) return null;
  const date = (iso: string) => new Date(iso).toLocaleDateString(currentIntlTag());
  const revokeToken = async (id: string) => {
    const ok = await confirm({
      title: t`Bạn có chắc muốn thu hồi quyền của app Lịch?`,
      description: t`Máy đó ngừng cập nhật ngày giỗ và sự kiện.`,
      confirmLabel: t`Thu hồi`,
      destructive: true,
    });
    if (ok) revoke.mutate(id);
  };

  return (
    <section className="space-y-2 border-t pt-4">
      <h3 className="text-sm font-semibold">{t`App Lịch Họ Việt đang kết nối`}</h3>
      <DividedList as="ul" inset="text" className="border">
        {tokens.map((tk) => (
          <ListItemRow key={tk.id} label={t`Thao tác với kết nối app Lịch`} actions={[
            { label: t`Thu hồi`, icon: <IconTrash />, disabled: revoke.isPending, onSelect: () => void revokeToken(tk.id) },
          ]} className="p-3 text-sm">
            <span className="min-w-0">
              {t`Kết nối ngày ${date(tk.created_at)}`}
              <span className="block text-xs text-muted-foreground">
                {tk.last_used_at ? t`Dùng gần nhất ${date(tk.last_used_at)}` : t`Chưa dùng`}
              </span>
            </span>
          </ListItemRow>
        ))}
      </DividedList>
    </section>
  );
}
