import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { Link } from "react-router-dom";

import { IconAlertTriangle, IconArrowRight } from "@/components/icons";
import { useAuth } from "@/hooks/useAuth";
import { computeStats, findAnomalies } from "@/lib/genealogy/analysis";
import { getGenealogyAuditData } from "@/lib/queries/genealogyAudit";
import { cn } from "@/lib/utils";

import { t } from "@lingui/core/macro";

/** Một dòng trong thẻ "Số liệu dòng họ": nhãn bên trái, giá trị và mũi tên bên phải. */
export function StatRow({
  to,
  label,
  value,
  warning,
}: {
  to: string;
  label: string;
  value?: string;
  /** Dòng cần xử lý (vd. dữ liệu nghi nhập nhầm). */
  warning?: boolean;
}) {
  return (
    <Link
      to={to}
      className={cn(
        "-mx-2 flex min-h-11 items-center gap-3 rounded-md px-2 py-2 text-sm transition-colors hover:bg-muted/40",
        warning && "text-amber-700 dark:text-amber-300",
      )}
    >
      {warning && (
        <IconAlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
      )}
      <span className="min-w-0 flex-1">{label}</span>
      {value && (
        <span className="shrink-0 font-semibold tabular-nums">{value}</span>
      )}
      <IconArrowRight
        className="h-4 w-4 shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
    </Link>
  );
}

/**
 * "Dấu ấn các đời" trong thẻ "Số liệu dòng họ" ở trang tổng quan (tuổi thọ, hôn nhân, học vị…): chỉ hiện
 * chỉ số lớn hơn 0 (số 0 thường là chưa nhập), kèm dòng cảnh báo khi có chỗ cần xem lại. Chỉ dành cho thành viên.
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
  const rows = [
    { label: t`Thọ từ 60 tuổi`, count: s.lived60 },
    { label: t`Kết hôn từ 2 lần`, count: s.remarried },
    { label: t`Có học vị`, count: s.educated },
    { label: t`Mất lúc ≤10 tuổi`, count: s.diedYoung },
    {
      label: t`Hy sinh / chết trận`,
      count: s.killedInAction + s.diedInBattle,
    },
  ].filter((row) => row.count > 0);
  if (rows.length === 0 && issues === 0) return null;
  return (
    <div className="border-t pt-4">
      {rows.length > 0 && (
        <>
          <p className="mb-1 text-sm font-medium">{t`Dấu ấn các đời`}</p>
          <div className="divide-y divide-border/60">
            {rows.map(({ label, count }) => (
              <StatRow
                key={label}
                to={to}
                label={label}
                value={t`${count} người`}
              />
            ))}
          </div>
        </>
      )}
      {issues > 0 && (
        <StatRow
          to={to}
          label={t`Chỗ cần xem lại`}
          value={`${issues}`}
          warning
        />
      )}
    </div>
  );
}
