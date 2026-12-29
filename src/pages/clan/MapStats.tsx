import { FilterGroup } from "@/components/form/FilterGroup";
import { CheckRow } from "@/components/form/CheckRow";
import { lazyAs } from "@/lib/i18n/lazy";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";

import { DividedList } from "@/components/DividedList";
import { EmptyState } from "@/components/EmptyState";
import { FoldCard } from "@/components/FoldCard";
import {
  IconChevronRight,
  IconGrave,
  IconScroll,
  IconUsers,
} from "@/components/icons";
import { Skeleton } from "@/components/LoadingState";
import { usePanel } from "@/components/panel/usePanel";
import { CollapsibleFilters } from "@/components/CollapsibleFilters";
import { SidePanel } from "@/components/SidePanel";
import { AddPersonToProvince } from "@/components/map/AddPersonToProvince";
import { Button } from "@/components/ui/button";
import { ProvinceMap, type MapMarker } from "@/components/ProvinceMap";
import { SearchInput } from "@/components/SearchInput";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Select } from "@/components/ui/select";
import { useAuth } from "@/hooks/useAuth";
import { canEditClan, useClanContext } from "@/hooks/useClanContext";
import { isFeatureEnabled } from "@/lib/clanFeatures";
import { unaccent } from "@/lib/unaccent";
import { lonLatToXY } from "@/lib/vnMapProject";
import { VN_MAP_PROVINCES } from "@/lib/vnMapPaths";
import {
  HERITAGE_CATEGORY_LABEL,
  listHeritageItems,
} from "@/lib/queries/heritage";
import { listPeopleInProvince } from "@/lib/queries/personAddresses";
import {
  listRestingPlaces,
  RESTING_PLACE_KIND_LABEL,
} from "@/lib/queries/restingPlaces";
import { VN_WARD_KIND_LABEL, type VnWardKind } from "@/lib/queries/vnDivisions";
import {
  getClanMapStats,
  MAP_LAYER_LABEL,
  type MapLayer,
} from "@/lib/queries/mapStats";
import {
  listProvinces,
  VN_REGION_LABEL,
  type VnRegion,
} from "@/lib/queries/vnDivisions";

import { t } from "@lingui/core/macro";
import { msg } from "@lingui/core/macro";
import { lazyMessages } from "@/lib/i18n/lazy";
import { Trans } from "@lingui/react/macro";
const LAYER_UNIT: Record<MapLayer, string> = lazyMessages({
  people: msg`người`,
  graves: msg`nơi an nghỉ`,
  heritage: msg`mục di sản`,
}) as Record<MapLayer, string>;
const LAYER_ICON: Record<
  MapLayer,
  React.ComponentType<{ className?: string }>
> = {
  people: IconUsers,
  graves: IconGrave,
  heritage: IconScroll,
};
const MISSING_HINT: Record<MapLayer, string> = lazyAs<Record<MapLayer, string>>(
  {
    people: msg`Bấm một tỉnh để thêm người, hoặc mở Danh bạ → chọn người → "Sửa" và nhập thẻ "Nơi ở hiện tại".`,
    graves: msg`Mở Mộ phần & tro cốt → sửa từng nơi và chọn Tỉnh / Xã ở mục Khu vực.`,
    heritage: msg`Mở Di sản dòng họ → sửa mục kiểu nơi chốn và chọn Tỉnh / Xã ở mục Khu vực.`,
  },
);

/**
 * Bản đồ dòng họ: số người / mộ phần / di sản theo tỉnh. Chỉ thành viên dòng họ xem được (hàm
 * `clan_map_stats` tự chặn người ngoài). Chỉ hiện số đếm theo tỉnh — không tên, không địa chỉ chi tiết.
 */
export default function MapStats() {
  const { clan } = useClanContext();
  const userId = useAuth().user?.id ?? "";
  const [layer, setLayer] = useState<MapLayer>("people");
  const [includeDeceased, setIncludeDeceased] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);

  const layers = (Object.keys(MAP_LAYER_LABEL) as MapLayer[]).filter(
    (l) =>
      (l !== "graves" || isFeatureEnabled(clan.disabled_features, "graves")) &&
      (l !== "heritage" ||
        isFeatureEnabled(clan.disabled_features, "heritage")),
  );

  const statsQ = useQuery({
    queryKey: ["clan-map-stats", clan.id, includeDeceased],
    queryFn: () => getClanMapStats(clan.id, includeDeceased),
    staleTime: 30_000,
  });
  const { data: provinces = [] } = useQuery({
    queryKey: ["vn-provinces"],
    queryFn: () => listProvinces(),
    staleTime: 60 * 60_000,
  });

  const { open: openPanel } = usePanel();
  const peopleInQ = useQuery({
    queryKey: ["map-people", clan.id, selected, includeDeceased],
    queryFn: () => listPeopleInProvince(clan.id, selected!, includeDeceased),
    enabled: layer === "people" && !!selected,
    staleTime: 30_000,
  });

  // Mộ phần / di sản có GPS → ghim đúng vị trí; chưa có GPS nhưng có tỉnh → ghim ở tâm tỉnh (màu xám).
  const gravesQ = useQuery({
    queryKey: ["map-graves", clan.id],
    queryFn: () => listRestingPlaces(clan.id),
    enabled: layer === "graves",
    staleTime: 30_000,
  });
  const heritageQ = useQuery({
    queryKey: ["map-heritage", clan.id],
    queryFn: () => listHeritageItems(clan.id),
    enabled: layer === "heritage",
    staleTime: 30_000,
  });

  const counts = statsQ.data?.[layer] ?? {};
  const total = statsQ.data?.total[layer] ?? 0;
  const missing = statsQ.data?.missing[layer] ?? 0;
  const have = Math.max(total - missing, 0);
  const nameOf = (code: string) =>
    provinces.find((p) => p.code === code)?.name ?? code;

  const [q, setQ] = useState("");
  const top = useMemo(() => {
    const needle = unaccent(q.trim());
    const all = Object.entries(counts)
      .map(([code, n]) => ({ code, n }))
      .sort((a, b) => b.n - a.n);
    if (!needle) return all.slice(0, 8);
    return all.filter((r) =>
      unaccent(
        provinces.find((p) => p.code === r.code)?.name ?? r.code,
      ).includes(needle),
    );
  }, [counts, q, provinces]);
  const byRegion = useMemo(() => {
    const acc: Record<VnRegion, number> = { bac: 0, trung: 0, nam: 0 };
    for (const [code, n] of Object.entries(counts)) {
      const r = provinces.find((p) => p.code === code)?.region;
      if (r) acc[r] += n;
    }
    return acc;
  }, [counts, provinces]);
  const centroid = (code: string) =>
    VN_MAP_PROVINCES.find((p) => p.code === code);

  /** Mục trong tỉnh đang chọn — bấm một mục mở ngăn kéo xem chi tiết (chỉ đọc). */
  interface ListItem {
    id: string;
    title: string;
    subtitle: string;
    open: () => void;
  }
  const listItems: ListItem[] = !selected
    ? []
    : layer === "people"
      ? (peopleInQ.data ?? []).map((p) => ({
          id: p.person_id,
          title: p.full_name,
          subtitle: [
            p.ward_name
              ? `${VN_WARD_KIND_LABEL[(p.ward_kind as VnWardKind) ?? "xa"] ?? ""} ${p.ward_name}`.trim()
              : null,
            p.is_living ? null : t`đã mất`,
          ]
            .filter(Boolean)
            .join(" · "),
          open: () => openPanel("person-view", { pid: p.person_id }),
        }))
      : layer === "graves"
        ? (gravesQ.data ?? [])
            .filter((g) => g.province_code === selected)
            .map((g) => ({
              id: g.id,
              title:
                g.name || g.location_name || RESTING_PLACE_KIND_LABEL[g.kind],
              subtitle: [
                RESTING_PLACE_KIND_LABEL[g.kind],
                g.cemetery_name ?? g.location_name,
                t`${g.occupant_count} người an nghỉ`,
              ]
                .filter(Boolean)
                .join(" · "),
              open: () => openPanel("grave-view", { pid: g.id }),
            }))
        : (heritageQ.data ?? [])
            .filter((h) => h.province_code === selected)
            .map((h) => ({
              id: h.id,
              title: h.title,
              subtitle: [HERITAGE_CATEGORY_LABEL[h.category], h.location_name]
                .filter(Boolean)
                .join(" · "),
              open: () => openPanel("heritage-view", { pid: h.id }),
            }));
  const listLoading =
    layer === "people"
      ? peopleInQ.isLoading
      : layer === "graves"
        ? gravesQ.isLoading
        : heritageQ.isLoading;
  const [shown, setShown] = useState(30);
  useEffect(() => setShown(30), [selected, layer]);

  const markers = useMemo<MapMarker[]>(() => {
    if (layer === "people") {
      return Object.entries(counts)
        .filter(([, n]) => n > 0)
        .flatMap(([code, n]) => {
          const c = centroid(code);
          if (!c) return [];
          return [
            {
              id: `p-${code}`,
              x: c.cx,
              y: c.cy,
              label: t`${nameOf(code)}: ${n} người`,
              count: n,
              onClick: () => setSelected(code),
            } satisfies MapMarker,
          ];
        });
    }
    const items: {
      id: string;
      name: string;
      lat: number | null;
      lng: number | null;
      province: string | null;
    }[] =
      layer === "graves"
        ? (gravesQ.data ?? []).map((g) => ({
            id: g.id,
            name: g.name || g.location_name || t`Nơi an nghỉ`,
            lat: g.latitude,
            lng: g.longitude,
            province: g.province_code,
          }))
        : (heritageQ.data ?? []).map((h) => ({
            id: h.id,
            name: h.title,
            lat: h.latitude,
            lng: h.longitude,
            province: h.province_code,
          }));
    const exact: MapMarker[] = [];
    const approx: Record<string, number> = {};
    for (const it of items) {
      const xy =
        it.lat != null && it.lng != null ? lonLatToXY(it.lng, it.lat) : null;
      if (xy)
        exact.push({
          id: it.id,
          x: xy.x,
          y: xy.y,
          label: it.name,
          onClick: it.province ? () => setSelected(it.province) : undefined,
        });
      else if (it.province)
        approx[it.province] = (approx[it.province] ?? 0) + 1;
    }
    const approxPins = Object.entries(approx).flatMap(([code, n]) => {
      const c = centroid(code);
      return c
        ? [
            {
              id: `a-${code}`,
              x: c.cx,
              y: c.cy,
              label: t`${nameOf(code)}: ${n} ${LAYER_UNIT[layer]} (chưa có GPS)`,
              count: n,
              tone: "muted",
              onClick: () => setSelected(code),
            } satisfies MapMarker,
          ]
        : [];
    });
    return [...exact, ...approxPins];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layer, counts, gravesQ.data, heritageQ.data, provinces]);

  const maxTop = Math.max(1, ...top.map((t) => t.n));
  const unit = LAYER_UNIT[layer];
  const LayerIcon = LAYER_ICON[layer];

  return (
    <div className="space-y-3">
      <div>
        <CollapsibleFilters
          title={t`Tuỳ chọn bản đồ`}
          search={(toggle) => (
            <SearchInput
              label={t`Tìm tỉnh/thành`}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t`Tìm tỉnh/thành…`}
              rightSlot={toggle}
            />
          )}
          activeCount={(layer !== "people" ? 1 : 0) + (includeDeceased ? 0 : 1)}
          onReset={() => {
            setLayer("people");
            setSelected(null);
            setIncludeDeceased(true);
          }}
        >
          <FilterGroup>
            <Select
              aria-label={t`Lớp bản đồ`}
              rowLabel={t`Lớp bản đồ`}
              value={layer}
              onChange={(e) => {
                setLayer(e.target.value as MapLayer);
                setSelected(null);
              }}
              className="font-normal"
            >
              {layers.map((l) => (
                <option key={l} value={l}>
                  {MAP_LAYER_LABEL[l]}
                </option>
              ))}
            </Select>
          </FilterGroup>
          {layer === "people" && (
            <FilterGroup>
              <CheckRow icon={<IconGrave />}
                label={t`Loại trừ người đã mất`}
                checked={!includeDeceased}
                onChange={(e) => setIncludeDeceased(!e.target.checked)}
              />
            </FilterGroup>
          )}
        </CollapsibleFilters>
      </div>

      {statsQ.error && (
        <Alert variant="destructive">
          <AlertDescription>{(statsQ.error as Error).message}</AlertDescription>
        </Alert>
      )}
      {statsQ.isLoading && (
        <div
          role="status"
          aria-label={t`Đang tải…`}
          className="space-y-3 rounded-[18px] border bg-card p-4 shadow-sm"
        >
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-[300px] w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
        </div>
      )}

      {statsQ.data && (
        <>
          {have === 0 && (
            <EmptyState
              icon={<LayerIcon className="h-10 w-10" />}
              title={t`Chưa có ${unit} nào có khu vực`}
              description={MISSING_HINT[layer]}
            />
          )}

          <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            <div className="min-w-0 space-y-3">
              <FoldCard
                title={t`Phân bố ${unit} theo tỉnh`}
                bodyClassName="p-2 sm:p-3"
              >
                <ProvinceMap
                  counts={counts}
                  selected={selected}
                  onSelect={setSelected}
                  unit={unit}
                  markers={markers}
                  className="block h-[340px] w-full lg:h-[520px]"
                />
                <p className="mt-1.5 text-center text-[15px] text-muted-foreground">
                  {selected ? (
                    <strong className="text-[17px] text-foreground">
                      {nameOf(selected)}: {counts[selected] ?? 0} {unit}
                    </strong>
                  ) : (
                    t`Bấm một tỉnh hoặc ghim để xem số lượng.`
                  )}
                </p>
                {layer !== "people" && (
                  <p className="mt-1.5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[14px] text-muted-foreground">
                    <Trans>
                      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                        <span className="inline-block h-2.5 w-2.5 rounded-full bg-primary" />{" "}
                        Ghim đỏ: vị trí GPS
                      </span>
                      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                        <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#6b625c]" />{" "}
                        Ghim xám: chỉ biết tỉnh
                      </span>
                    </Trans>
                  </p>
                )}
              </FoldCard>
            </div>

            <div className="min-w-0 space-y-3">
              <FoldCard
                title={t`Tỉnh có nhiều nhất`}
                bodyClassName="p-0"
              >
                {top.length === 0 ? (
                  <p className="px-3.5 py-3 text-[15px] text-muted-foreground">
                    {t`Chưa có dữ liệu.`}
                  </p>
                ) : (
                  <ol className="list-none divide-y divide-[color:var(--ke)]">
                    {top.map((item, i) => (
                      <li key={item.code}>
                        <button
                          type="button"
                          onClick={() =>
                            setSelected(selected === item.code ? null : item.code)
                          }
                          className="grid min-h-[52px] w-full grid-cols-[22px_minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 px-3.5 py-2 text-left transition-colors hover:bg-soft"
                        >
                          <span className="text-[15px] text-muted-foreground tabular-nums">
                            {i + 1}
                          </span>
                          <span className="truncate text-[16px] text-foreground">
                            {nameOf(item.code)}
                          </span>
                          <span className="shrink-0 whitespace-nowrap text-[15px] text-muted-foreground tabular-nums">
                            {item.n} {unit}
                          </span>
                          <span className="col-start-2 col-end-4 h-1.5 overflow-hidden rounded-full bg-border/60">
                            <span
                              className="block h-full rounded-full bg-primary"
                              style={{ width: `${(item.n / maxTop) * 100}%` }}
                            />
                          </span>
                        </button>
                      </li>
                    ))}
                  </ol>
                )}
              </FoldCard>

              <FoldCard
                title={t`Theo vùng miền`}
                bodyClassName="p-0"
              >
                <div className="grid grid-cols-3 divide-x divide-[color:var(--ke)] py-3 text-center">
                  {(Object.keys(VN_REGION_LABEL) as VnRegion[]).map((r) => (
                    <div key={r} className="flex flex-col px-1">
                      <b
                        className={`text-[24px] font-bold leading-[1.2] tabular-nums ${
                          r === "bac"
                            ? "text-[#1d4ed8] dark:text-[#60a5fa]"
                            : r === "trung"
                              ? "text-[#b45309] dark:text-[#fbbf24]"
                              : "text-[#15803d] dark:text-[#4ade80]"
                        }`}
                      >
                        {byRegion[r]}
                      </b>
                      <span className="whitespace-nowrap text-[14px] text-muted-foreground">
                        {VN_REGION_LABEL[r]}
                      </span>
                    </div>
                  ))}
                </div>
              </FoldCard>

              <FoldCard
                title={t`Trạng thái dữ liệu`}
                bodyClassName="p-0"
              >
                <div className="grid grid-cols-2 divide-x divide-[color:var(--ke)] py-3 text-center">
                  <div className="flex flex-col px-1">
                    <b className="text-[24px] font-bold leading-[1.2] tabular-nums text-[#15803d] dark:text-[#4ade80]">
                      {have}
                    </b>
                    <span className="whitespace-nowrap text-[14px] text-muted-foreground">
                      {t`Có khu vực`}
                    </span>
                  </div>
                  <div className="flex flex-col px-1">
                    <b
                      className={`text-[24px] font-bold leading-[1.2] tabular-nums ${
                        missing > 0
                          ? "text-[#b45309] dark:text-[#fbbf24]"
                          : "text-foreground"
                      }`}
                    >
                      {missing}
                    </b>
                    <span className="whitespace-nowrap text-[14px] text-muted-foreground">
                      {t`Thiếu khu vực`}
                    </span>
                  </div>
                </div>
                <div className="mx-3.5 mb-3.5 h-1.5 overflow-hidden rounded-full bg-border/60">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${total > 0 ? (have / total) * 100 : 0}%` }}
                  />
                </div>
                {(missing > 0 || layer === "people") && (
                  <div className="space-y-1 px-3.5 pb-3.5 text-[15px] leading-[1.4] text-muted-foreground">
                    {missing > 0 && <p>{MISSING_HINT[layer]}</p>}
                    {layer === "people" && (
                      <p>{t`Người ở nước ngoài không được tính vào bản đồ tỉnh.`}</p>
                    )}
                  </div>
                )}
              </FoldCard>
            </div>
          </div>
        </>
      )}

      {/* Bấm ghim / tỉnh → danh sách các mục ở đó trong ngăn kéo (trang không bị cuộn); bấm một mục → ngăn kéo xem chi tiết. */}
      <SidePanel
        open={!!selected}
        title={selected ? nameOf(selected) : ""}
        subtitle={selected ? `${listItems.length} ${unit}` : undefined}
        onClose={() => setSelected(null)}
        guard={false}
      >
        {layer === "people" && selected && !listLoading && canEditClan(clan) && (
          <div className="mb-3">
            <AddPersonToProvince
              clanId={clan.id}
              userId={userId}
              provinceCode={selected}
              provinceName={nameOf(selected)}
              present={(peopleInQ.data ?? []).map((p) => p.person_id)}
              nameOfProvince={nameOf}
            />
          </div>
        )}
        {listLoading ? (
          <div className="space-y-2 py-2" role="status" aria-label={t`Đang tải…`}>
            <Skeleton className="h-14 w-full rounded-xl" />
            <Skeleton className="h-14 w-full rounded-xl" />
            <Skeleton className="h-14 w-full rounded-xl" />
          </div>
        ) : listItems.length === 0 ? (
          <p className="py-2 text-[15px] text-muted-foreground">
            <Trans>Chưa có {unit} nào ở tỉnh này.</Trans>
          </p>
        ) : (
          <div className="space-y-3 pb-4">
            <DividedList as="ul" inset="text" className="border">
              {listItems.slice(0, shown).map((it) => (
                <li key={it.id}>
                  <button
                    type="button"
                    onClick={it.open}
                    className="flex min-h-[60px] w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-soft"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[17px] text-foreground">
                        {it.title}
                      </span>
                      {it.subtitle && (
                        <span className="block truncate text-[15px] text-muted-foreground">
                          {it.subtitle}
                        </span>
                      )}
                    </span>
                    <IconChevronRight className="size-5 shrink-0 text-muted-foreground" />
                  </button>
                </li>
              ))}
            </DividedList>
            {listItems.length > shown && (
              <Button
                type="button"
                variant="outline"
                className="min-h-[48px] w-full rounded-full"
                onClick={() => setShown((n) => n + 30)}
              >
                {t`Hiện thêm (${listItems.length - shown})`}
              </Button>
            )}
          </div>
        )}
      </SidePanel>
    </div>
  );
}
