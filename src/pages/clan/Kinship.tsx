import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { Navigate, useSearchParams } from "react-router-dom";

import { effectiveRole, useClanContext } from "@/hooks/useClanContext";
import { computeKinship } from "@/lib/kinship";
import { kinshipPath } from "@/lib/kinshipPath";
import { queryKeys } from "@/lib/queries/keys";
import { getKinshipIndex } from "@/lib/queries/kinship";
import { KinshipTab } from "@/pages/clan/KinshipTab";

import { t } from "@lingui/core/macro";

/** Xưng hô là một chế độ của Danh bạ, cũng giữ hỗ trợ deep-link ?a=&b=. */
export function KinshipContent({ clanId, userId }: { clanId: string; userId: string }) {
  const { clan } = useClanContext();
  const isMember = effectiveRole(clan) !== null;
  const [params, setParams] = useSearchParams();
  const aId = params.get("a") ?? "";
  const bId = params.get("b") ?? "";
  const { data, isLoading, error } = useQuery({
    queryKey: queryKeys.kinshipIndex(clanId, userId),
    queryFn: () => getKinshipIndex(clanId),
    enabled: !!userId && isMember,
    staleTime: 5 * 60_000,
  });

  function setPick(slot: "a" | "b", id: string) {
    const next = new URLSearchParams(params);
    if (id) next.set(slot, id);
    else next.delete(slot);
    setParams(next, { replace: true });
  }
  function clearPicks() {
    const next = new URLSearchParams(params);
    next.delete("a");
    next.delete("b");
    setParams(next, { replace: true });
  }
  function swap() {
    const next = new URLSearchParams(params);
    if (bId) next.set("a", bId); else next.delete("a");
    if (aId) next.set("b", aId); else next.delete("b");
    setParams(next, { replace: true });
  }

  const result = useMemo(() => data && aId && bId ? computeKinship(aId, bId, data.byId) : null, [data, aId, bId]);
  const path = useMemo(() => data && aId && bId ? kinshipPath(aId, bId, data.byId) : null, [data, aId, bId]);
  const personA = aId ? data?.byId.get(aId) ?? null : null;
  const personB = bId ? data?.byId.get(bId) ?? null : null;

  if (!isMember) return <p className="text-sm text-muted-foreground">{t`Bạn cần là thành viên dòng họ để tra cứu xưng hô.`}</p>;
  return <KinshipTab loading={isLoading} error={error as Error | null} people={data?.ordered ?? null}
    personA={personA} personB={personB} answer={result} path={path}
    onPick={setPick} onClear={clearPicks} onSwap={swap} />;
}

/** Route cũ /kinship → chế độ xưng hô của trang Danh bạ. */
export default function Kinship() {
  const { clan } = useClanContext();
  return <Navigate to={`/clans/${clan.id}/people?view=kinship`} replace />;
}
