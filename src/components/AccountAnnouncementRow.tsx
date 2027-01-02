import type { ComponentType } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { Announcement, AnnouncementLevel } from "@/lib/queries/announcements";
import { LEVEL_LABEL, formatRelative } from "@/lib/announcementFormat";
import { IconAlertTriangle, IconBell, IconSparkles } from "@/components/icons";
import { markAnnouncementRead } from "@/lib/queries/announcements";
import { queryKeys } from "@/lib/queries/keys";
import { t } from "@lingui/core/macro";
import { ListItemRow } from "@/components/ListItemRow";

const LEVEL_CLASS: Record<AnnouncementLevel, string> = {
  info: "account-notice-info",
  update: "account-notice-update",
  warning: "account-notice-warning",
  critical: "account-notice-critical",
};
const LEVEL_ICON: Record<AnnouncementLevel, ComponentType<{ className?: string }>> = {
  info: IconBell,
  update: IconSparkles,
  warning: IconAlertTriangle,
  critical: IconAlertTriangle,
};

/** Dense title + metadata row used by the account notification lists. */
export function AccountAnnouncementRow({
  row,
  unread,
  onOpen,
}: {
  row: Announcement;
  unread?: boolean;
  onOpen: () => void;
}) {
  const Icon = LEVEL_ICON[row.level];
  const qc = useQueryClient();
  const markM = useMutation({
    mutationFn: () => markAnnouncementRead(row.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.announcementReads() });
      qc.invalidateQueries({ queryKey: queryKeys.announcementsUnreadCount() });
    },
  });
  return (
    <ListItemRow multiline onClick={() => { if (unread && !markM.isPending) markM.mutate(); onOpen(); }} chevron tapClassName="account-notice-row min-h-[68px] items-center gap-3 px-3 py-2.5">
        <span className={`account-notice-icon ${LEVEL_CLASS[row.level]}`} aria-hidden="true">
          <Icon className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className={`block truncate text-[16px] leading-snug ${unread ? "font-semibold" : "font-medium"}`}>{row.title}</span>
          <span className="mt-0.5 block text-sm text-muted-foreground">
            {LEVEL_LABEL[row.level]}{row.published_at ? ` · ${formatRelative(row.published_at)}` : ""}
          </span>
        </span>
        {unread && <span className="size-2.5 shrink-0 rounded-full bg-primary" aria-label={t`Chưa đọc`} />}
    </ListItemRow>
  );
}
