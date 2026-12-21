import { PodcastThumb } from "@/components/PodcastThumb";
import { CARD_TEXT_ACTION, SectionCard } from "@/components/SectionCard";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { IconArrowRight, IconMicrophone, IconPlay } from "@/components/icons";
import { formatDateOnly } from "@/lib/formatDate";
import { formatDuration, listPodcastEpisodes } from "@/lib/queries/podcast";

import { t } from "@lingui/core/macro";
/**
 * Năm tập podcast mới nhất, đặt ở trang "Hôm nay".
 *
 * Vì sao ở đây: "Hôm nay" là trang người ta mở theo thói quen mỗi ngày,
 * nhưng có ngày chẳng có giỗ hay sinh nhật nào — mở ra thấy trống rỗng thì
 * lần sau thôi không mở nữa. Có tập để nghe là lý do quay lại.
 *
 * Không hiện gì khi chưa có tập nào: thẻ rỗng còn tệ hơn không có thẻ.
 */
const LIMIT = 5;

export function PodcastTodayCard() {
  const { data } = useQuery({
    queryKey: ["podcast-latest"],
    queryFn: () => listPodcastEpisodes(LIMIT),
    staleTime: 60_000,
  });
  if (!data?.length) return null;

  return (
    <SectionCard
      id="podcast"
      icon={<IconMicrophone />}
      title={t`Nghe gì hôm nay`}
      description={t`Năm tập mới nhất. Bấm vào một tập để nghe.`}
      footer={
        <Link to="/podcast" className={`${CARD_TEXT_ACTION} -mr-2`}>
          {t`Xem tất cả tập`} <IconArrowRight className="h-4 w-4" />
        </Link>
      }
    >
      <ul className="divide-y">
        {data.map((ep) => (
          <li key={ep.id}>
            <Link to="/podcast" className="flex items-center gap-3 py-2 transition-colors hover:bg-muted/40">
              <span className="relative shrink-0">
                <PodcastThumb
                  src={ep.thumbnail_url}
                  className="h-14 w-8 rounded-md object-cover"
                  fallback={
                    <span className="flex h-14 w-8 items-center justify-center rounded-md bg-muted">
                      <IconMicrophone className="h-4 w-4 text-muted-foreground" />
                    </span>
                  }
                />
                <span className="absolute inset-0 flex items-center justify-center">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-black/55 text-white">
                    <IconPlay className="h-3 w-3" />
                  </span>
                </span>
              </span>
              <span className="min-w-0 flex-1">
                {/* `block` sẽ đè lên `display:-webkit-box` của line-clamp. */}
                <span className="line-clamp-2 font-medium leading-snug">{ep.title}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {[formatDateOnly(ep.published_at), formatDuration(ep.duration_seconds)].filter(Boolean).join(" · ")}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}
