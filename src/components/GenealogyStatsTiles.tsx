import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { Link } from "react-router-dom";

import { useAuth } from "@/hooks/useAuth";
import { computeStats, findAnomalies } from "@/lib/genealogy/analysis";
import { getGenealogyAuditData } from "@/lib/queries/genealogyAudit";

import { t } from "@lingui/core/macro";

/**
 * Hàng chỉ số gia phả học trong thẻ "Số liệu dòng họ" ở trang tổng quan (tuổi thọ, hôn nhân, học vị…),
 * kèm lối vào trang "Thống kê & kiểm tra" đầy đủ. Chỉ dành cho thành viên.
 */
export function GenealogyStatsTiles({ clanId }: { clanId: string }) {
  const { user } = useAuth();
  const q = useQuery({
    queryKey: ["genealogy-audit", clanId, user?.id ?? ""],
    queryFn: () => getGenealogyAuditData(clanId),
    enabled: !!user,
    staleTime: 5 * 60 * 1000,
  });
  const data = useMemo(() => {
    if (!q.data) return null;
    return {
      s: computeStats(q.data.persons, q.data.families),
      issues: findAnomalies(q.data.persons, q.data.families).length,
    };
  }, [q.data]);
  if (!data || data.s.total === 0) return null;
  const { s, issues } = data;
  const to = `/clans/${clanId}/du-lieu?muc=thong-ke`;
  const tile = (label: string, value: string) => (
    <Link
      to={to}
      className="flex flex-col items-center rounded-md border bg-muted/20 px-2 py-2 text-center transition-colors hover:border-primary hover:bg-muted/40"
    >
      <span className="text-lg font-semibold tabular-nums leading-none">
        {value}
      </span>
      <span className="mt-1 text-xs leading-tight text-muted-foreground">
        {label}
      </span>
    </Link>
  );
  return (
    <div className="border-t pt-4">
      <div className="grid grid-cols-3 gap-2">
        {tile(t`Thọ từ 60 tuổi`, String(s.lived60))}
        {tile(t`Kết hôn từ 2 lần`, String(s.remarried))}
        {tile(t`Có học vị`, String(s.educated))}
        {tile(t`Mất lúc ≤10 tuổi`, String(s.diedYoung))}
        {tile(
          t`Hy sinh / chết trận`,
          String(s.killedInAction + s.diedInBattle),
        )}
        {tile(t`Chỗ cần xem lại`, String(issues))}
      </div>
    </div>
  );
}
