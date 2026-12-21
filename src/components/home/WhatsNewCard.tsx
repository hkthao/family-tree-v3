import { t } from "@lingui/core/macro";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { CARD_TEXT_ACTION, SectionCard } from "@/components/SectionCard";
import { cn } from "@/lib/utils";
import { IconSparkles } from "@/components/icons";
import { listAnnouncements, type Announcement } from "@/lib/queries/announcements";

/** Tin đang hiệu lực, loại giới thiệu (cảnh báo đã có dải riêng). Quản trị nền tảng đọc được cả nháp nên phải lọc. */
export function pickNews(list: Announcement[], now = new Date()): Announcement | undefined {
  const t0 = now.toISOString();
  return list.find(
    (a) =>
      (a.level === "info" || a.level === "update") &&
      !!a.published_at &&
      new Date(a.published_at).toISOString() <= t0 &&
      (!a.expires_at || new Date(a.expires_at).toISOString() > t0),
  );
}

export function useWhatsNew(userId: string, enabled: boolean) {
  const { data } = useQuery({
    queryKey: ["home-news", userId],
    queryFn: () => listAnnouncements(),
    enabled: enabled && !!userId,
    staleTime: 10 * 60_000,
  });
  return pickNews(data ?? []);
}

export function WhatsNewCard({ item }: { item: Announcement }) {
  return (
    <SectionCard
      key={item.id}
      id={`home-news:${item.id}`}
      icon={<IconSparkles />}
      title={t`Có gì mới`}
      description={t`Đọc thông báo mới và xem thêm các thông báo trước.`}
      toggleStyle="window"
    >
      <p className="text-base font-medium">{item.title}</p>
      <p className="mt-1 line-clamp-5 whitespace-pre-line text-base text-muted-foreground">{item.body}</p>
      <Link to="/announcements" className={cn(CARD_TEXT_ACTION, "-ml-2 mt-2 min-h-11 text-base")}>{t`Xem thêm`}</Link>
    </SectionCard>
  );
}
