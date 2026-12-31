import { CountBars, SplitBar } from "@/components/ClanStatsPanel";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { Link } from "react-router-dom";

import { EmptyState } from "@/components/EmptyState";
import { DividedList } from "@/components/DividedList";
import { FoldCard } from "@/components/FoldCard";
import { ErrorState } from "@/components/ErrorState";
import { IconCopy } from "@/components/icons";
import { PanelLink } from "@/components/panel/PanelLink";
import { LoadingState } from "@/components/LoadingState";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { useAuth } from "@/hooks/useAuth";
import {
  canEditClan,
  effectiveRole,
  useClanContext,
} from "@/hooks/useClanContext";
import { invalidateClanData } from "@/lib/cache";
import {
  computeStats,
  estimateBirthYears,
  findAnomalies,
  type AnomalyKind,
  type EstimateBasis,
} from "@/lib/genealogy/analysis";
import { getGenealogyAuditData } from "@/lib/queries/genealogyAudit";
import { updatePerson } from "@/lib/queries/persons";

import { t } from "@lingui/core/macro";

const ANOMALY_TITLE: Record<AnomalyKind, () => string> = {
  death_before_birth: () => t`Mất trước khi sinh`,
  lifespan_too_long: () => t`Tuổi thọ quá cao`,
  child_before_parent: () => t`Con sinh trước cha mẹ`,
  parent_too_young: () => t`Cha mẹ quá trẻ khi sinh con`,
  parent_too_old: () => t`Cha mẹ quá lớn tuổi khi sinh con`,
  born_after_father_death: () => t`Sinh sau khi cha mất`,
  born_after_mother_death: () => t`Sinh sau khi mẹ mất`,
  living_too_old: () => t`Còn sống nhưng quá cao tuổi`,
  duplicate_birth_order: () => t`Trùng thứ tự con`,
};

const BASIS_TEXT: Record<EstimateBasis, (name: string) => string> = {
  sibling: (n) => t`theo anh/chị/em ${n} (lệch 2 năm mỗi thứ tự)`,
  parent: (n) => t`theo cha/mẹ ${n} (cộng 25 năm)`,
  child: (n) => t`theo con ${n} (trừ 25 năm)`,
};


/**
 * Tab "Thống kê & kiểm tra" (mục Dữ liệu): 11 chỉ số thống kê cuối bộ gia phả, cảnh báo dữ liệu bất thường
 * và gợi ý năm sinh theo quy tắc gia phả học (giáo trình "Gia phả học đại cương").
 */
export default function DataCheck() {
  const { clan } = useClanContext();
  const { user } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const canEdit = canEditClan(clan);
  const isMember = effectiveRole(clan) !== null;

  const q = useQuery({
    queryKey: ["genealogy-audit", clan.id, user?.id ?? ""],
    queryFn: () => getGenealogyAuditData(clan.id),
    enabled: isMember,
  });

  const analysis = useMemo(() => {
    if (!q.data) return null;
    const { persons, families } = q.data;
    return {
      stats: computeStats(persons, families),
      anomalies: findAnomalies(persons, families),
      estimates: estimateBirthYears(persons, families),
      nameOf: new Map(persons.map((p) => [p.id, p.full_name])),
    };
  }, [q.data]);

  const apply = useMutation({
    mutationFn: async (e: { personId: string; year: number }) =>
      updatePerson(e.personId, {
        birth_date: `${String(e.year).padStart(4, "0")}-01-01`,
        birth_date_precision: "year",
        birth_date_qualifier: "circa",
      }),
    onSuccess: async () => {
      await invalidateClanData(qc, clan.id);
      await qc.invalidateQueries({ queryKey: ["genealogy-audit", clan.id] });
      toast.success(t`Đã ghi năm sinh ước chừng.`);
    },
    onError: (e: unknown) =>
      toast.error(e instanceof Error ? e.message : t`Không lưu được.`),
  });

  if (!isMember) return null;
  if (q.isLoading) return <LoadingState />;
  if (q.error || !analysis)
    return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;

  const { stats: s, anomalies, estimates, nameOf } = analysis;
  if (s.total === 0) {
    return (
      <EmptyState
        title={t`Chưa có người nào để thống kê`}
        description={t`Thêm người vào cây rồi quay lại đây.`}
      />
    );
  }
  const personHref = (id: string) =>
    `/clans/${clan.id}/people/${id}${canEdit ? "/edit" : ""}`;


  return (
    <div className="space-y-6">
      <FoldCard title={t`Thống kê gia phả`} subtitle={t`${s.total} người`} bodyClassName="px-3 py-3 sm:px-4">
        <p className="mb-3 text-sm text-muted-foreground">
          {t`Các chỉ số theo giáo trình gia phả học, tính từ dữ liệu đang có trong cây. Càng điền đủ năm sinh, năm mất, học vị, nghề nghiệp thì số liệu càng đúng.`}
        </p>
        <div className="grid grid-cols-1 gap-x-8 gap-y-5 lg:grid-cols-2">
          <SplitBar
            title={t`Tình trạng`}
            segments={[
              { label: t`Còn sống`, value: s.living, className: "bg-primary" },
              { label: t`Đã mất`, value: s.deceased, className: "bg-muted-foreground/40" },
            ]}
          />
          <SplitBar
            title={t`Giới tính`}
            segments={[
              { label: t`Nam`, value: s.male, className: "bg-primary" },
              { label: t`Nữ`, value: s.female, className: "bg-gold" },
            ]}
          />
          <CountBars
            title={t`Tuổi thọ`}
            note={t`Trong ${s.lifespanKnown} người đã mất biết tuổi thọ`}
            total={s.lifespanKnown}
            rows={[
              { label: t`Thọ từ 60 tuổi`, value: s.lived60 },
              { label: t`Thọ từ 70 tuổi`, value: s.lived70 },
              { label: t`Thọ từ 80 tuổi`, value: s.lived80 },
              { label: t`Mất lúc từ 10 tuổi trở xuống`, value: s.diedYoung },
            ]}
          />
          <CountBars
            title={t`Hôn nhân, học vị, nghề nghiệp`}
            note={t`Tính trên ${s.total} người · ${s.marriages} cuộc hôn nhân`}
            total={s.total}
            rows={[
              { label: t`Kết hôn từ 2 lần`, value: s.remarried },
              { label: t`Nam có từ 2 vợ`, value: s.multipleWives },
              { label: t`Có học vị, đỗ đạt`, value: s.educated },
              { label: t`Có ghi nghề nghiệp, chức vụ`, value: s.withOccupation },
            ]}
          />
          <CountBars
            title={t`Hy sinh, chết trận, mất tích`}
            total={s.total}
            rows={[
              { label: t`Hy sinh`, value: s.killedInAction },
              { label: t`Chết trận`, value: s.diedInBattle },
              { label: t`Mất tích`, value: s.missing },
            ]}
          />
          <SplitBar
            title={t`Ngày giỗ của người đã mất`}
            segments={[
              { label: t`Đã có`, value: s.withAnniversary, className: "bg-primary" },
              { label: t`Chưa có`, value: Math.max(0, s.deceased - s.withAnniversary), className: "bg-muted-foreground/40" },
            ]}
          />
        </div>
      </FoldCard>

      <FoldCard title={t`Dữ liệu cần xem lại`} subtitle={t`${anomalies.length} mục`} bodyClassName="px-3 py-3 sm:px-4">
        {canEdit && (
          <Button asChild size="sm" variant="outline" className="mb-3 min-h-11 lg:min-h-9">
            <PanelLink
              to={`/clans/${clan.id}/du-lieu?muc=thong-ke&panel=merge-persons`}
              panel="merge-persons"
            >
              <IconCopy className="h-4 w-4" />
              {t`Gộp người trùng`}
            </PanelLink>
          </Button>
        )}
        {anomalies.length === 0 ? (
          <Callout tone="success">{t`Không thấy chỗ nào bất thường về năm sinh, năm mất, tuổi cha mẹ khi sinh con.`}</Callout>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              {t`${anomalies.length} chỗ có thể nhập nhầm. Hệ thống chỉ cảnh báo, không tự sửa.`}
            </p>
            <DividedList as="ul" inset="text" className="border">
              {anomalies.slice(0, 100).map((a, i) => (
                <li
                  key={`${a.personId}-${a.kind}-${i}`}
                  className="flex items-start justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="font-medium">
                      <Link
                        to={personHref(a.personId)}
                        className="hover:underline"
                      >
                        {nameOf.get(a.personId)}
                      </Link>
                      <span className="ml-2 text-sm font-normal text-muted-foreground">
                        {ANOMALY_TITLE[a.kind]()}
                      </span>
                    </p>
                    <p className="text-sm text-muted-foreground">{a.detail}</p>
                  </div>
                  <span
                    className={
                      a.severity === "error"
                        ? "shrink-0 rounded-md bg-destructive/10 px-2 py-0.5 text-xs text-destructive"
                        : "shrink-0 rounded-md bg-amber-500/15 px-2 py-0.5 text-xs text-amber-700 dark:text-amber-300"
                    }
                  >
                    {a.severity === "error" ? t`Sai lô-gic` : t`Nên kiểm tra`}
                  </span>
                </li>
              ))}
            </DividedList>
            {anomalies.length > 100 && (
              <p className="text-sm text-muted-foreground">{t`Chỉ hiện 100 chỗ đầu. Sửa bớt rồi tải lại để xem tiếp.`}</p>
            )}
          </>
        )}
      </FoldCard>

      <FoldCard title={t`Gợi ý năm sinh`} subtitle={t`${estimates.length} người`} bodyClassName="px-3 py-3 sm:px-4">
        <p className="text-sm text-muted-foreground">
          {t`Với người chưa có năm sinh, suy ra từ người thân đã biết năm: hai anh em liền nhau cách khoảng 2 năm, cha và con trưởng cách khoảng 25 năm. Chỉ là ước chừng, khi áp dụng sẽ ghi dấu "khoảng".`}
        </p>
        {estimates.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t`Chưa có gợi ý nào: cần có người thân đã biết năm sinh.`}</p>
        ) : (
          <DividedList as="ul" inset="text" className="border">
            {estimates.slice(0, 100).map((e) => (
              <li
                key={e.personId}
                    className="flex items-center justify-between gap-3 px-3 py-3"
              >
                <div className="min-w-0">
                  <p className="font-medium">
                    <Link
                      to={personHref(e.personId)}
                      className="hover:underline"
                    >
                      {nameOf.get(e.personId)}
                    </Link>
                    <span className="ml-2 tabular-nums">~{e.year}</span>
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {BASIS_TEXT[e.basis](nameOf.get(e.fromId) ?? "")}
                    {e.confidence === "high" ? "" : ` · ${t`độ tin cậy thấp`}`}
                  </p>
                </div>
                {canEdit && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="min-h-11 shrink-0"
                    disabled={apply.isPending}
                    onClick={() =>
                      apply.mutate({ personId: e.personId, year: e.year })
                    }
                  >
                    {t`Áp dụng`}
                  </Button>
                )}
              </li>
            ))}
          </DividedList>
        )}
      </FoldCard>
    </div>
  );
}
