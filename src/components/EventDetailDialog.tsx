import { useMutation } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import { useConfirm } from "@/components/ConfirmDialog";
import { useToast } from "@/components/Toast";
import { FilterDrawer } from "@/components/FilterDrawer";
import { IconCalendar, IconChevronRight, IconMapPin, IconSparkles, IconTrash, IconUser } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { useOpenKhoeDesigner } from "@/lib/cards/khoeSeed";
import { lazyMessages } from "@/lib/i18n/lazy";
import { eventWhenText } from "@/lib/eventWhen";
import { deleteEvent, type EventRow } from "@/lib/queries/events";

import { msg, t } from "@lingui/core/macro";

const EVENT_TYPE_LABEL: Record<string, string> = lazyMessages({
  custom: msg`Sự kiện`,
  reunion: msg`Họp họ`,
  memorial: msg`Giỗ chung`,
  tomb_visit: msg`Tảo mộ / Chạp họ`,
}) as Record<string, string>;

export function EventDetailDialog({ open, onClose, event, clanId, onDeleted }: {
  open: boolean;
  onClose: () => void;
  event: EventRow | null;
  clanId: string;
  /** Có thì hiện nút xoá (người được sửa dòng họ); gọi sau khi xoá xong. */
  onDeleted?: () => void;
}) {
  const openDesigner = useOpenKhoeDesigner();
  const confirm = useConfirm();
  const toast = useToast();
  const remove = useMutation({
    mutationFn: (target: EventRow) => deleteEvent(target.id),
    onSuccess: (_d, target) => {
      onClose();
      onDeleted?.();
      toast.success(t`Đã xoá sự kiện "${target.title}"`);
    },
    onError: (e) => toast.error(t`Không xoá được`, { description: (e as Error).message }),
  });
  if (!event) return null;
  const cardDate = eventWhenText(event, { lunarLabel: t`Âm lịch`, withYearly: false });
  return (
    <FilterDrawer
      open={open}
      onClose={onClose}
      title={t`Chi tiết sự kiện`} subtitle={t`Ngày, người liên quan.`}
      presentation="dialog"
      footer={
        <div className="flex w-full gap-2">
          {onDeleted && (
            <Button
              variant="destructive-outline"
              className="whitespace-nowrap"
              disabled={remove.isPending}
              onClick={async () => {
                const ok = await confirm({
                  title: t`Bạn có chắc muốn xoá sự kiện "${event.title}"?`,
                  confirmLabel: t`Xoá`,
                  destructive: true,
                });
                if (ok) remove.mutate(event);
              }}
            >
              <IconTrash className="size-4" />{t`Xoá`}
            </Button>
          )}
          <Button className="flex-1 whitespace-nowrap" onClick={() => openDesigner(clanId, {
            initialTitle: event.title,
            initialExcerpt: event.notes ?? "",
            dateText: cardDate,
            defaultGenre: "event",
          })}>
            <IconSparkles className="size-4" />{t`Tạo thiệp chia sẻ`}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <h3 className="break-words text-xl font-semibold">{event.title}</h3>
        {event.notes && <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{event.notes}</p>}
        <div className="divide-y rounded-2xl border px-3">
          <DetailRow icon={<IconCalendar />} label={t`Loại`} value={EVENT_TYPE_LABEL[event.event_type] ?? t`Sự kiện`} />
          <DetailRow icon={<IconCalendar />} label={t`Ngày`} value={cardDate} />
          <DetailRow icon={<IconCalendar />} label={t`Lặp lại`} value={event.is_yearly ? t`Hằng năm` : t`Không lặp lại`} />
        </div>
        {event.related_person_id && <Link to={`/clans/${clanId}/people/${event.related_person_id}`} onClick={onClose} className="flex min-h-11 items-center gap-2 text-sm hover:text-primary"><IconUser className="size-4 shrink-0" />{t`Người liên quan`}<IconChevronRight className="ml-auto size-4" /></Link>}
        {event.resting_place_id && <Link to={`/clans/${clanId}/graves/${event.resting_place_id}`} onClick={onClose} className="flex min-h-11 items-center gap-2 text-sm hover:text-primary"><IconMapPin className="size-4 shrink-0" />{t`Nơi an nghỉ liên quan`}<IconChevronRight className="ml-auto size-4" /></Link>}
      </div>
    </FilterDrawer>
  );
}

function DetailRow({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return <div className="flex min-h-12 items-center gap-2 text-sm"><span className="text-muted-foreground [&_svg]:size-4">{icon}</span><span className="text-muted-foreground">{label}</span><span className="ml-auto text-right">{value}</span></div>;
}
