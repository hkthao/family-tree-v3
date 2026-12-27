import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { IconCheck } from "@/components/icons";
import { PopupFrame } from "@/components/PopupFrame";
import { Button } from "@/components/ui/button";

import {
  listAnnouncements,
  listMyAnnouncementReads,
} from "@/lib/queries/announcements";
import { queryKeys } from "@/lib/queries/keys";
import { supabase } from "@/lib/supabase";
import { postExcerpt } from "@/lib/postMarkdown";
import { useAuth } from "@/hooks/useAuth";

import { t } from "@lingui/core/macro";
/**
 * Top-banner cho tin `level='critical'` chưa đọc. Hiện tin mới nhất
 * thôi — không stack nhiều cùng lúc (gây nhiễu).
 *
 * Bấm "Đã hiểu" → mark đọc CHỈ tin đó (không phải mark all) — không
 * giấu các tin khác.
 */
export function CriticalBanner() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const annsQ = useQuery({
    queryKey: queryKeys.announcements(),
    queryFn: () => listAnnouncements(),
    enabled: !!user,
    staleTime: 60_000,
  });

  const readsQ = useQuery({
    queryKey: queryKeys.announcementReads(),
    queryFn: () => listMyAnnouncementReads(),
    enabled: !!user,
    staleTime: 60_000,
  });

  const markM = useMutation({
    mutationFn: async (id: string) => {
      if (!user) return;
      const { error } = await supabase
        .from("announcement_reads")
        .insert({ user_id: user.id, announcement_id: id });
      // Conflict (đã đọc trước đó) — bỏ qua.
      if (error && !/duplicate|unique/i.test(error.message)) {
        throw new Error(error.message);
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.announcementReads() });
      qc.invalidateQueries({
        queryKey: queryKeys.announcementsUnreadCount(),
      });
    },
  });

  if (!user) return null;

  const reads = readsQ.data ?? new Set<string>();
  const banner = (annsQ.data ?? []).find(
    (a) => a.level === "critical" && !reads.has(a.id),
  );
  if (!banner) return null;

  return (
    <div className="px-4 pt-2 lg:pl-[304px] lg:pt-4">
      <PopupFrame role="alert" className="mx-auto grid max-w-[720px] grid-cols-[28px_minmax(0,1fr)] gap-x-3 rounded-[20px] border border-ring bg-del p-3.5">
        <span
          aria-hidden="true"
          className="grid size-7 place-items-center rounded-full bg-primary text-[16px] font-bold text-primary-foreground"
        >
          !
        </span>
        <div>
          <h3 className="font-sans text-[17px] font-bold leading-[1.35] tracking-normal">{banner.title}</h3>
          <p className="mt-1 line-clamp-3 text-[15px] leading-[1.45]">
            {postExcerpt(banner.body, 300)}
          </p>
        </div>
        <div className="col-span-full mt-2.5 flex flex-col-reverse gap-1 lg:col-start-2 lg:mt-1.5 lg:flex-row lg:items-center lg:justify-between lg:gap-2">
          <Link
            to="/announcements"
            className="flex min-h-11 items-center justify-center font-semibold text-primary hover:underline"
          >
            {t`Xem tất cả thông báo`}
          </Link>
          <Button
            type="button"
            onClick={() => markM.mutate(banner.id)}
            disabled={markM.isPending}
            className="whitespace-nowrap lg:min-h-11"
          >
            <IconCheck className="size-5" />
            {markM.isPending ? t`Đang lưu…` : t`Đã hiểu`}
          </Button>
        </div>
      </PopupFrame>
    </div>
  );
}
