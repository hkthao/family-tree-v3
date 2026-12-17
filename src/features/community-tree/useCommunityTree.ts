import { useQueries, useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useMediaQuery } from "@/hooks/useMediaQuery";

import { currentLocale } from "@/lib/i18n";

import { getBranchHeads, getEras, getRoot, getWindow } from "./api";
import { withDescentEras } from "./descentClaims";
import { COMMUNITY_QUERY, descentClaimsQuery } from "./queryOptions";
import {
  attachEraCards,
  capEraHeads,
  ERA_HEADS_SHOWN,
  ERA_HEADS_SHOWN_PHONE,
  eraLegend,
  isEraId,
  mergeF3,
  mergeWindows,
  rootEraData,
  rootViewData,
  toF3,
  virtualRootData,
  VIRTUAL_ROOT_ID,
  withUnknownAncestors,
} from "./toF3";
import type { CommunityWindow } from "./types";

/**
 * Dữ liệu cây Đại gia phả (cây mặc định từ gốc + trục thời đại, hoặc cây quanh một người, kèm các nhánh đã mở rộng).
 * Trang trong app và trang chỉ xem cùng dùng MỘT chỗ này nên người nhận link thấy đúng cây như trong app.
 */
export function useCommunityTree({
  center,
  view,
  onRootView,
  tiers,
  enabled,
}: {
  center: string | null;
  /** Đổi cách xem thì thu gọn các nhánh đã mở. */
  view: string;
  /** Đang xem cây mặc định (chưa chọn người làm tâm, không tìm kiếm). */
  onRootView: boolean;
  tiers: number;
  enabled: boolean;
}) {
  const { user } = useAuth();
  const claims = useQuery({ ...descentClaimsQuery(user?.id), enabled });
  // Cây mặc định: gốc chung + các nhánh nối vào gốc (một trang đầu; còn lại xem ở danh sách).
  const heads = useQuery({
    queryKey: ["community", "root-heads"],
    queryFn: () =>
      getBranchHeads({
        query: "",
        limit: 24,
        offset: 0,
        gender: "",
        sort: "moi",
      }),
    enabled: enabled && onRootView,
    ...COMMUNITY_QUERY,
  });

  // Gốc thật của cây (cặp Lạc Long Quân + Âu Cơ): chưa đặt thì dùng nút "Gốc chung" ảo như trước.
  const rootQ = useQuery({
    queryKey: ["community", "root"],
    queryFn: getRoot,
    enabled,
    ...COMMUNITY_QUERY,
  });
  const rootId = rootQ.data ?? null;
  const rootWin = useQuery({
    queryKey: ["community", "window", rootId, "root", tiers],
    queryFn: () => getWindow(rootId!, 1, tiers, 300),
    enabled: enabled && !!rootId && onRootView,
    ...COMMUNITY_QUERY,
  });

  // Trục thời đại của cây mặc định: mỗi triều / dòng họ một hàng, theo thứ tự thời gian.
  const eras = useQuery({
    queryKey: ["community", "eras"],
    // Lấy đủ đầu nhánh một lần; cây chỉ vẽ một phần cho tới khi bấm "+N" trên thẻ triều.
    queryFn: () => getEras(200),
    enabled: enabled && !!rootId && onRootView,
    ...COMMUNITY_QUERY,
  });

  const win = useQuery({
    queryKey: ["community", "window", center, tiers],
    queryFn: () => getWindow(center!, tiers, tiers, 300),
    enabled: enabled && !!center,
    ...COMMUNITY_QUERY,
  });
  // "Mở rộng nhánh": các nút đã mở rộng tại chỗ trên cây đang xem (không đổi tâm). Mỗi nút tải thêm một cửa sổ nhỏ rồi gộp vào.
  const [expanded, setExpanded] = useState<string[]>([]);
  useEffect(() => setExpanded([]), [center, view]);
  const expandQs = useQueries({
    // Nút thời đại không phải người: mở nó chỉ là hiện thêm đầu nhánh đã tải sẵn.
    queries: expanded
      .filter((id) => !isEraId(id))
      .map((id) => ({
        queryKey: ["community", "window", id, "expand"],
        queryFn: () => getWindow(id, 1, 2, 300),
        enabled,
        ...COMMUNITY_QUERY,
      })),
  });
  const expandKey = expandQs.map((x) => x.dataUpdatedAt).join(",");
  const extraWins = useMemo(
    () => expandQs.map((x) => x.data).filter((d): d is CommunityWindow => !!d),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [expandKey],
  );
  const viewWin = useMemo(() => {
    if (win.data)
      return mergeWindows([win.data, ...extraWins], win.data.center);
    if (rootWin.data)
      return mergeWindows([rootWin.data, ...extraWins], rootWin.data.center);
    return extraWins.length ? mergeWindows(extraWins) : undefined;
  }, [win.data, rootWin.data, extraWins]);
  const locale = currentLocale();
  // Điện thoại vẽ hàng trăm thẻ là giật: mỗi dòng họ chỉ hiện sẵn vài người, bấm "+N" mới hiện hết.
  const isPhone = !useMediaQuery("(min-width: 640px)");
  const eraHeadsShown = isPhone ? ERA_HEADS_SHOWN_PHONE : ERA_HEADS_SHOWN;
  const f3 = useMemo(
    () =>
      viewWin && win.data ? withUnknownAncestors(toF3(viewWin), rootId) : [],
    [viewWin, win.data, locale, rootId],
  );
  const visibleEras = useMemo(
    () => eras.data && withDescentEras(eras.data, claims.data ?? []),
    [eras.data, claims.data],
  );
  const legend = useMemo(
    () => (visibleEras && !win.data ? eraLegend(visibleEras) : undefined),
    [visibleEras, win.data, locale],
  );
  const rootData = useMemo(() => {
    if (rootId && viewWin && !win.data) {
      // Có người gốc + dữ liệu thời đại: các nhánh độc lập xếp theo trục thời gian (không còn cùng hàng với Hùng Vương).
      if (visibleEras?.length)
        return rootEraData(
          viewWin,
          rootId,
          capEraHeads(visibleEras, expanded, eraHeadsShown),
        );
      if (eras.isLoading) return toF3(viewWin);
      return rootViewData(
        viewWin,
        rootId,
        heads.data?.items ?? [],
        heads.data?.total ?? 0,
      );
    }
    const base = virtualRootData(
      heads.data?.items ?? [],
      heads.data?.total ?? 0,
    );
    const virtual = viewWin && !win.data ? mergeF3(base, toF3(viewWin)) : base;
    if (onRootView && claims.data?.length) {
      return attachEraCards(virtual, VIRTUAL_ROOT_ID, withDescentEras([], claims.data));
    }
    return virtual;
  }, [
    rootId,
    onRootView,
    claims.data,
    heads.data,
    visibleEras,
    eras.isLoading,
    viewWin,
    win.data,
    expanded,
    eraHeadsShown,
    locale,
  ]);

  const toggleExpand = useCallback(
    (id: string) =>
      setExpanded((cur) =>
        cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id],
      ),
    [],
  );

  return {
    claims: claims.data,
    rootQ,
    rootId,
    rootWin,
    win,
    viewWin,
    heads,
    legend,
    f3,
    rootData,
    expanded,
    toggleExpand,
  };
}
