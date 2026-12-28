import { t } from "@lingui/core/macro";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { TIMELINE_ICON_KEYS } from "@/components/timeline/TimelineIcon";
import { WindingTimeline } from "@/components/timeline/WindingTimeline";
import { fetchSiteTimeline } from "@/lib/queries/site-parts";
import { buildMilestones, type TimelineRow } from "@/lib/timeline/mergeTimeline";

import { SiteCrumbs, SitePageHead } from "./SiteListParts";
import { useSite } from "./siteContext";

/** Dòng thời gian của dòng họ trên trang chia sẻ — CHỈ XEM: đường uốn vẽ dần theo cuộn trang, dữ liệu từ share-view?part=timeline. */
export default function SiteTimeline() {
  const { access } = useSite();
  const q = useQuery({
    queryKey: ["site", access.token ?? access.clanId, "timeline"],
    queryFn: () => fetchSiteTimeline(access),
    retry: false,
  });
  const items = useMemo(() => {
    const rows = (q.data?.items ?? []).map(
      (r): TimelineRow => ({
        ...r,
        clan_id: "",
        person_id: null,
        on_clan: true,
        photo_person_id: null,
        source_key: null,
      }),
    );
    return buildMilestones(rows, TIMELINE_ICON_KEYS).map((c) => ({ c, photoUrl: null }));
  }, [q.data]);

  return (
    <div className="site-timeline container max-w-[1120px] py-8">
      <SiteCrumbs items={[{ label: t`Dòng thời gian` }]} />
      <SitePageHead title={t`Dòng thời gian`} intro={t`Câu chuyện dòng họ qua các thế hệ.`} />
      {q.isLoading ? (
        <p className="text-muted-foreground">{t`Đang tải…`}</p>
      ) : items.length === 0 ? (
        <p className="text-muted-foreground">{t`Chưa có mốc nào.`}</p>
      ) : (
        <WindingTimeline items={items} />
      )}
    </div>
  );
}
