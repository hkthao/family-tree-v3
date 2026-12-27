import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";

import { Chip } from "@/components/Chip";
import {
  IconArrowRight,
  IconGrave,
  IconMapPin,
  IconScroll,
  IconUsers,
} from "@/components/icons";
import { ClanMapSummary } from "@/components/ClanMapSummary";
import { CARD_TEXT_ACTION, SectionCard } from "@/components/SectionCard";
import { useClanContext } from "@/hooks/useClanContext";
import { isFeatureEnabled } from "@/lib/clanFeatures";
import {
  getClanMapStats,
  MAP_LAYER_LABEL,
  type MapLayer,
} from "@/lib/queries/mapStats";
import { listProvinces } from "@/lib/queries/vnDivisions";

import { t } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";
const ICON: Record<MapLayer, React.ComponentType<{ className?: string }>> = {
  people: IconUsers,
  graves: IconGrave,
  heritage: IconScroll,
};

/**
 * Thẻ "Bản đồ" ở Tổng quan (chỉ thành viên): bản đồ thu nhỏ tô theo nơi ở của con cháu, số liệu
 * từng lớp (có khu vực / tổng) và 3 tỉnh nhiều nhất. Bấm bản đồ hoặc "Xem bản đồ" để vào trang đầy đủ.
 */
export function MapOverviewCard({ clanId }: { clanId: string }) {
  const { clan } = useClanContext();
  const navigate = useNavigate();
  const full = `/clans/${clanId}/map`;

  const { data: stats } = useQuery({
    queryKey: ["clan-map-stats", clanId, true],
    queryFn: () => getClanMapStats(clanId, true),
    staleTime: 60_000,
  });
  const { data: provinces = [] } = useQuery({
    queryKey: ["vn-provinces"],
    queryFn: () => listProvinces(),
    staleTime: 60 * 60_000,
  });

  const layers = (Object.keys(MAP_LAYER_LABEL) as MapLayer[]).filter(
    (l) =>
      (l !== "graves" || isFeatureEnabled(clan.disabled_features, "graves")) &&
      (l !== "heritage" ||
        isFeatureEnabled(clan.disabled_features, "heritage")),
  );
  const nameOf = (code: string) =>
    provinces.find((p) => p.code === code)?.name ?? code;

  const people = stats?.people ?? {};
  const nothing =
    !!stats &&
    layers.every((l) => (stats.total[l] ?? 0) - (stats.missing[l] ?? 0) <= 0);

  return (
    <SectionCard
      id="map"
      icon={<IconMapPin />}
      title={t`Bản đồ dòng họ`}
      description={t`Xem người trong họ sống ở những tỉnh nào.`}
      footer={
        <Link
          to={full}
          className={`${CARD_TEXT_ACTION} -mr-2`}
        >
          Xem bản đồ đầy đủ <IconArrowRight className="h-4 w-4" />
        </Link>
      }
    >
      {!stats ? (
        <p className="text-sm text-muted-foreground">{t`Đang tải…`}</p>
      ) : (
        <ClanMapSummary
          people={people}
          nameOf={nameOf}
          onSelect={() => navigate(full)}
          before={
            /* Số liệu từng lớp: đã có khu vực / tổng. */
            <div className="flex flex-wrap gap-2">
              {layers.map((l) => {
                const Ic = ICON[l];
                const total = stats.total[l] ?? 0;
                const have = Math.max(total - (stats.missing[l] ?? 0), 0);
                return (
                  <Chip
                    key={l}
                    tone={have > 0 ? "success" : "neutral"}
                    icon={<Ic />}
                  >
                    {MAP_LAYER_LABEL[l]}: {have}/{total}
                  </Chip>
                );
              })}
            </div>
          }
          emptyHint={
            nothing ? (
              <Trans>
                Chưa có dữ liệu khu vực. Nhập{" "}
                <strong>"Nơi ở hiện tại"</strong> cho từng người trong Danh
                bạ (hoặc chọn Tỉnh / Xã cho mộ phần, di sản) để con cháu hiện
                lên bản đồ.
              </Trans>
            ) : undefined
          }
        />
      )}
    </SectionCard>
  );
}
