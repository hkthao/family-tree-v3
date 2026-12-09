import { lockBodyScroll } from "@/lib/scrollLock";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";

import {
  IconMapPin,
  IconSparkles,
  IconUser,
  IconX,
} from "@/components/icons";
import { EventDetailBody } from "@/components/EventDetailBody";
import { ShareCardDialog } from "@/components/ShareCardDialog";
import { Button } from "@/components/ui/button";
import { eventWhenText } from "@/lib/eventWhen";
import type { EventRow } from "@/lib/queries/events";

import { t } from "@lingui/core/macro";
import { msg } from "@lingui/core/macro";
import { lazyMessages } from "@/lib/i18n/lazy";
const EVENT_TYPE_LABEL: Record<string, string> = lazyMessages({
  custom: msg`Sự kiện`,
  reunion: msg`Họp họ`,
  memorial: msg`Giỗ chung`,
  tomb_visit: msg`Tảo mộ / Chạp họ`,
}) as Record<string, string>;

export function EventDetailDialog({
  open,
  onClose,
  event,
  clanId,
  clanName,
}: {
  open: boolean;
  onClose: () => void;
  event: EventRow | null;
  clanId: string;
  clanName: string;
}) {
  const [cardOpen, setCardOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const releaseScroll = lockBodyScroll();
    return () => {
      window.removeEventListener("keydown", onKey);
      releaseScroll();
    };
  }, [open, onClose]);

  if (!open || !event) return null;

  const cardDate = eventWhenText(event, {
    lunarLabel: t`Âm lịch`,
    withYearly: true,
  });

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-lg border bg-card shadow-lg overflow-hidden"
      >
        <header className="border-b px-5 py-3 flex items-center justify-between">
          <h2 className="font-semibold">{t`Chi tiết sự kiện`}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t`Đóng`}
            className="h-8 w-8 inline-flex items-center justify-center rounded-md hover:bg-muted text-muted-foreground"
          >
            <IconX className="h-4 w-4" />
          </button>
        </header>

        <div className="p-5">
          <EventDetailBody
            kicker={EVENT_TYPE_LABEL[event.event_type] ?? t`Sự kiện`}
            title={event.title}
            dateLines={[cardDate]}
            notes={event.notes}
            links={
              <>
                {event.related_person_id && (
                  <Link
                    to={`/clans/${clanId}/people/${event.related_person_id}`}
                    className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
                    onClick={onClose}
                  >
                    <IconUser className="h-4 w-4" /> {t`Người liên quan`}
                  </Link>
                )}
                {event.resting_place_id && (
                  <Link
                    to={`/clans/${clanId}/graves/${event.resting_place_id}`}
                    className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
                    onClick={onClose}
                  >
                    <IconMapPin className="h-4 w-4" /> {t`Nơi an nghỉ liên quan`}
                  </Link>
                )}
              </>
            }
            footer={
              <Button className="w-full" onClick={() => setCardOpen(true)}>
                <IconSparkles className="h-4 w-4 mr-1.5" /> {t`Tạo thiệp chia sẻ`}
              </Button>
            }
          />
        </div>
      </div>

      <ShareCardDialog
        open={cardOpen}
        onClose={() => setCardOpen(false)}
        clanName={clanName}
        shareUrl=""
        initialTitle={event.title}
        initialExcerpt={event.notes ?? ""}
        dateText={cardDate}
        defaultGenre="event"
      />
    </div>,
    document.body,
  );
}
