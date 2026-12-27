import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import type { ReactNode } from "react";

import { SectionCard } from "@/components/SectionCard";
import { DividedList } from "@/components/DividedList";
import { OverviewRowContent } from "@/components/home/OverviewRow";
import { Button } from "@/components/ui/button";
import { IconBook, IconClock } from "@/components/icons";
import { getCommunitySummary, PHOTO_IDENTIFY_ENABLED } from "@/lib/queries/community";
import { supabase } from "@/lib/supabase";

import { t } from "@lingui/core/macro";

export const communitySummaryKey = (clanId: string) => ["community-summary", clanId] as const;

/** Số liệu "Đóng góp mới" — dùng chung giữa thẻ này và hàng số trong thẻ Số liệu dòng họ. */
export function useCommunitySummary(clanId: string, enabled = true) {
  return useQuery({
    queryKey: communitySummaryKey(clanId),
    queryFn: () => getCommunitySummary(clanId),
    enabled,
    staleTime: 60_000,
  });
}

/**
 * Thẻ thông tin "Đóng góp mới" trên Tổng quan: ai vừa kể / góp gì, và nhắc hàng chờ duyệt.
 * Chỉ để xem — duyệt, xoá, mời góp nằm ở trang "Đóng góp nội dung" (/dong-gop).
 */
export function CommunityCard({
  clanId,
  canModerate,
  inviteAction,
}: {
  clanId: string;
  canModerate: boolean;
  inviteAction?: ReactNode;
}) {
  const { data: summary } = useCommunitySummary(clanId);
  const pending = canModerate ? (summary?.pending_memories ?? 0) : 0;
  const pendingContrib = canModerate ? (summary?.pending_contributions ?? 0) : 0;
  // Gợi ý nhận diện người trong ảnh chờ xác nhận (P2) — RPC trả 0 cho người không phải editor+.
  const { data: pendingFaces = 0 } = useQuery({
    queryKey: ["pending-faces", clanId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("clan_pending_faces", { p_clan_id: clanId });
      if (error) return 0;
      return (data as number | null) ?? 0;
    },
    enabled: canModerate && PHOTO_IDENTIFY_ENABLED,
    staleTime: 60_000,
  });

  const moderation = [
    pending > 0 && {
      to: `/clans/${clanId}/dong-gop?tt=pending`,
      label: t`${pending} đóng góp đang chờ duyệt →`,
    },
    pendingContrib > 0 && {
      to: `/clans/${clanId}/contributions`,
      label: t`${pendingContrib} đề xuất sửa thông tin đang chờ xác nhận →`,
    },
    pendingFaces > 0 && {
      to: `/clans/${clanId}/dong-gop?loai=identify`,
      label: t`${pendingFaces} gợi ý nhận diện người trong ảnh chờ xác nhận →`,
    },
  ].filter((row): row is { to: string; label: string } => !!row);

  return (
    <SectionCard
      id="dashboard-community"
      icon={<IconBook />}
      title={t`Ảnh và đóng góp`}
      description={t`Xem ảnh, chuyện kể, lời ghi âm và đề nghị sửa thông tin người thân mới gửi.`}
      action={
        pending + pendingContrib + pendingFaces > 0 ? (
          <span className="text-xs text-muted-foreground">{t`${pending + pendingContrib + pendingFaces} chờ duyệt`}</span>
        ) : undefined
      }
      bodyClassName="space-y-2"
      footer={
        <div className="overview-community-actions">
          {inviteAction}
          <Button asChild variant="outline" className="min-h-11 whitespace-nowrap px-7 sm:px-3">
            <Link to={`/clans/${clanId}/dong-gop`} title={t`Xem tất cả đóng góp →`}>
              <IconBook className="size-4" />
              {t`Xem ảnh`}
            </Link>
          </Button>
        </div>
      }
    >
      <p className="sr-only">{t`Đóng góp mới`}</p>
      {moderation.length > 0 && (
        <DividedList inset="icon" className="rounded-none">
          {moderation.map((row) => (
            <Link key={row.to} to={row.to} className="overview-row">
              <OverviewRowContent icon={<IconClock />}>{row.label}</OverviewRowContent>
            </Link>
          ))}
        </DividedList>
      )}
      <div className="px-3.5">
        {summary && summary.recent.length > 0 ? (
          <DividedList as="ul" className="rounded-none text-sm [&>*+*]:before:left-0">
            {summary.recent.slice(0, 5).map((r) => (
              <li key={`${r.type}-${r.id}`} className="flex items-center justify-between gap-2 py-2">
                <span className="min-w-0">
                  <span>{r.author_name ?? t`Người thân`}</span>{" "}
                  {r.type === "memory"
                    ? r.kind === "photo"
                      ? t`góp một tấm ảnh`
                      : r.kind === "audio"
                        ? t`góp một đoạn ghi âm`
                        : t`góp một câu chuyện`
                    : t`đề xuất sửa thông tin`}
                  {r.person_name && (
                    <>
                      {" "}
                      {t`về`}{" "}
                      {r.person_id ? (
                        <Link to={`/clans/${clanId}/people/${r.person_id}`} className="text-primary hover:underline">
                          {r.person_name}
                        </Link>
                      ) : (
                        r.person_name
                      )}
                    </>
                  )}
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {new Date(r.created_at).toLocaleDateString("vi-VN")}
                </span>
              </li>
            ))}
          </DividedList>
        ) : (
          <p className="text-sm text-muted-foreground">
            {t`Chưa có đóng góp nào. Mở hồ sơ một người đã mất rồi bấm "Đóng góp", hoặc vào "Xem tất cả đóng góp" để gửi link mời cả nhà cùng góp ảnh cũ, chuyện xưa.`}
          </p>
        )}
      </div>
    </SectionCard>
  );
}
