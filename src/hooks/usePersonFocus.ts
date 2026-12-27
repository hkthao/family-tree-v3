import { useQuery } from "@tanstack/react-query";
import { createElement, useMemo } from "react";
import { useSearchParams } from "react-router-dom";

import { t } from "@lingui/core/macro";

import { PersonAvatar } from "@/components/PersonAvatar";
import { useAuth } from "@/hooks/useAuth";
import { effectiveRole, useClanContext } from "@/hooks/useClanContext";
import { getRelationsData } from "@/lib/queries/relations";
import { buildRelationsIndex, yearOf, type RelPerson } from "@/lib/relations";

/**
 * Dữ liệu + người đang chọn (`?p=`) dùng chung cho các tab Quan hệ / Bậc thang: cùng một truy vấn, cùng danh sách
 * chọn người, nên đổi tab không phải tải lại và người đang chọn được giữ nguyên.
 * `fallback`: khi URL chưa có `?p=` — "root" lấy thuỷ tổ, "youngest" lấy người đời thấp nhất (hợp với bậc thang).
 */
export function usePersonFocus(fallback: "root" | "youngest" = "root") {
  const { clan } = useClanContext();
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const isMember = effectiveRole(clan) !== null;
  const [params, setParams] = useSearchParams();
  const off = clan.generation_offset ?? 0;

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["relations-data", clan.id, userId],
    queryFn: () => getRelationsData(clan.id),
    enabled: !!userId && isMember,
    staleTime: 60_000,
  });
  const idx = useMemo(
    () => (data ? buildRelationsIndex(data.persons, data.families) : null),
    [data],
  );
  const options = useMemo(
    () =>
      data
        ? [...data.persons]
            .sort(
              (x, y) =>
                (x.generation ?? 999) - (y.generation ?? 999) ||
                x.full_name.localeCompare(y.full_name, "vi"),
            )
            .map((p) => {
              const born = yearOf(p.birth_date);
              return {
                value: p.id,
                label: p.full_name,
                leading: (size: number) => createElement(PersonAvatar, { gender: p.gender, size }),
                description: [
                  p.generation !== null ? t`Đời ${p.generation - off}` : null,
                  born ? t`sinh ${born}` : null,
                ]
                  .filter(Boolean)
                  .join(" · ") || undefined,
              };
            })
        : [],
    [data, off],
  );

  const wanted = params.get("p");
  let focal: RelPerson | null = (wanted && idx?.byId.get(wanted)) || null;
  if (!focal && data) {
    if (fallback === "youngest") {
      focal =
        [...data.persons].sort(
          (a, b) => (b.generation ?? 0) - (a.generation ?? 0),
        )[0] ?? null;
    } else {
      const minGen = Math.min(...data.persons.map((x) => x.generation ?? 999));
      focal =
        data.persons.find((p) => p.is_root) ||
        data.persons.find((p) => p.generation === minGen) ||
        data.persons[0] ||
        null;
    }
  }

  const setParam = (k: string, v: string | null) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: true });
  };

  return {
    clan,
    off,
    isMember,
    data,
    idx,
    options,
    focal,
    isLoading,
    error,
    refetch,
    params,
    setParams,
    setParam,
  };
}
