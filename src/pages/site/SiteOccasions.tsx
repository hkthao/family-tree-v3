import { t } from "@lingui/core/macro";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { IconCheck } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  CATEGORY_LABEL,
  dayChip,
  dayHeading,
  KIND_LABEL,
  REGION_LABEL,
  addDays,
  type ItemCategory,
  type OccasionKind,
  type Region,
} from "@/lib/occasions/templates";
import {
  fetchSiteOccasions,
  type SiteOccasionPlan,
} from "@/lib/queries/site-parts";
import { cn } from "@/lib/utils";

import { SiteCrumbs, SitePageHead } from "./SiteListParts";
import { useSite } from "./siteContext";

const CAT_STYLE: Record<string, string> = {
  cung: "bg-red-500/15 text-red-700 dark:text-red-300",
  nau: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  mua: "bg-sky-500/15 text-sky-800 dark:text-sky-300",
  don_dep: "bg-teal-500/15 text-teal-800 dark:text-teal-300",
  tham: "bg-violet-500/15 text-violet-800 dark:text-violet-300",
  kieng: "bg-slate-500/15 text-slate-700 dark:text-slate-300",
  khac: "bg-muted text-muted-foreground",
};

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/**
 * Lịch dịp lễ trên trang chia sẻ — CHỈ XEM (artboard "Lịch Tết dòng họ"): chip theo ngày, danh sách việc kèm người lo, tiến độ
 * chung, nút đăng nhập để vào app. Không có ô tick, nhắc việc hay sao chép; dữ liệu do edge function chỉ trả cho lịch đã bật chia sẻ.
 */
export default function SiteOccasions() {
  const { access } = useSite();
  const q = useQuery({
    queryKey: ["site", access.token ?? access.clanId, "occasions"],
    queryFn: () => fetchSiteOccasions(access),
    retry: false,
  });
  const plans = useMemo(() => q.data?.plans ?? [], [q.data]);
  const [planId, setPlanId] = useState("");
  const [offset, setOffset] = useState<number | null>(null);

  const plan: SiteOccasionPlan | undefined = useMemo(() => {
    const today = todayIso();
    const upcoming = [...plans]
      .filter((p) => p.anchor_date >= today)
      .sort((a, b) => a.anchor_date.localeCompare(b.anchor_date))[0];
    return plans.find((p) => p.id === planId) ?? upcoming ?? plans[0];
  }, [plans, planId]);
  useEffect(() => setOffset(null), [plan?.id]);

  const offsets = useMemo(
    () =>
      [...new Set((plan?.items ?? []).map((i) => i.offset_days))].sort(
        (a, b) => a - b,
      ),
    [plan],
  );
  const active = useMemo(() => {
    if (offset !== null && offsets.includes(offset)) return offset;
    if (!plan) return 0;
    const today = todayIso();
    return (
      offsets.find((o) => addDays(plan.anchor_date, o) >= today) ??
      offsets[offsets.length - 1] ??
      0
    );
  }, [offset, offsets, plan]);

  const kind = (plan?.kind ?? "tuy_chinh") as OccasionKind;
  const items = (plan?.items ?? []).filter((i) => i.offset_days === active);
  const done = (plan?.items ?? []).filter((i) => i.done).length;
  const total = plan?.items.length ?? 0;

  return (
    <div className="container max-w-6xl py-8 md:py-10">
      <SiteCrumbs items={[{ label: t`Dịp lễ` }]} />
      <SitePageHead
        title={plan?.title ?? t`Lịch dịp lễ`}
        intro={t`Những việc cả họ cùng chuẩn bị cho các dịp lễ. Lịch do quản trị dòng họ lập; đây là bản chia sẻ, chỉ để xem.`}
      />

      {q.isLoading && (
        <p className="py-12 text-center text-muted-foreground">{t`Đang tải…`}</p>
      )}
      {q.error && (
        <p className="py-12 text-center text-destructive">
          {(q.error as Error).message}
        </p>
      )}
      {!q.isLoading && !q.error && !plan && (
        <p className="rounded-2xl border bg-card py-12 text-center text-muted-foreground">
          {t`Dòng họ chưa chia sẻ lịch dịp lễ nào.`}
        </p>
      )}

      {plan && (
        <>
          <div className="mb-4 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            {KIND_LABEL[kind]}
            {plan.region
              ? ` · ${REGION_LABEL[plan.region as Region] ?? ""}`
              : ""}
          </div>
          {plans.length > 1 && (
            <div className="mb-4 flex flex-wrap gap-2">
              {plans.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={p.id === plan.id}
                  onClick={() => setPlanId(p.id)}
                  className={cn(
                    "min-h-10 shrink-0 snap-start rounded-full border px-4 text-sm font-medium",
                    p.id === plan.id
                      ? "border-primary bg-primary text-primary-foreground"
                      : "bg-card hover:border-primary",
                  )}
                >
                  {p.title}
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-start gap-6">
            <div className="min-w-0 flex-[999_1_32rem]">
              <div
                className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible [&::-webkit-scrollbar]:hidden"
                role="tablist"
              >
                {offsets.map((o) => (
                  <button
                    key={o}
                    type="button"
                    role="tab"
                    aria-selected={o === active}
                    onClick={() => setOffset(o)}
                    className={cn(
                      "min-h-10 shrink-0 snap-start rounded-full border px-4 text-sm font-medium",
                      o === active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "bg-card hover:border-primary",
                    )}
                  >
                    {dayChip(kind, plan.anchor_date, o)}
                  </button>
                ))}
              </div>

              <div className="mb-3 mt-6 flex items-center gap-3.5">
                <h3 className="clan-name site-heading text-xl font-bold">
                  {dayHeading(kind, plan.anchor_date, active)}
                </h3>
                <div className="h-px flex-1 bg-gradient-to-r from-[hsl(var(--gold))] to-transparent" />
                <span className="text-xs text-muted-foreground">
                  {t`${items.length} việc`}
                </span>
              </div>

              <ul className="space-y-2">
                {items.map((it) => (
                  <li
                    key={it.id}
                    className={cn(
                      "flex gap-3 rounded-xl border bg-card p-3.5",
                      it.done && "opacity-80",
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center"
                    >
                      {it.done ? (
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-white">
                          <IconCheck className="h-3.5 w-3.5" />
                        </span>
                      ) : (
                        <span className="h-2 w-2 rounded-full bg-muted-foreground/50" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-primary">
                        {it.time_of_day ?? t`Cả ngày`}
                      </div>
                      <div
                        className={cn(
                          "break-words font-semibold",
                          it.done && "line-through",
                        )}
                      >
                        {it.title}
                      </div>
                      {it.note && (
                        <p className="mt-0.5 break-words text-sm text-muted-foreground">
                          {it.note}
                        </p>
                      )}
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                            CAT_STYLE[it.category] ?? CAT_STYLE.khac,
                          )}
                        >
                          {CATEGORY_LABEL[it.category as ItemCategory] ??
                            it.category}
                        </span>
                        {it.whole_clan && (
                          <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                            {t`Cả họ`}
                          </span>
                        )}
                      </div>
                    </div>
                    {it.assignee_name && (
                      <div className="max-w-[40%] shrink-0 self-start text-right text-xs text-muted-foreground">
                        {it.assignee_name}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            <aside className="flex w-full min-w-0 flex-[1_1_18rem] flex-col gap-3.5 lg:max-w-xs">
              <div className="rounded-2xl border bg-card p-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {t`Tiến độ cả họ`}
                </div>
                <div className="mt-2 flex items-baseline gap-2.5">
                  <span className="clan-name text-3xl font-bold">
                    {done}/{total}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {t`việc đã xong`}
                  </span>
                </div>
                <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full bg-gradient-to-r from-[hsl(var(--gold))] to-primary"
                    style={{
                      width: `${total ? Math.round((done / total) * 100) : 0}%`,
                    }}
                  />
                </div>
              </div>
              <div className="rounded-2xl border border-accent/50 bg-card p-4">
                <div className="font-semibold">{t`Bạn là người trong họ?`}</div>
                <p className="mb-3 mt-1.5 text-sm text-muted-foreground">
                  {t`Đăng nhập để xem việc của bạn, đánh dấu đã xong và nhận nhắc việc.`}
                </p>
                <Button asChild size="sm" className="w-full px-3 text-sm">
                  <Link to="/login">{t`Đăng nhập`}</Link>
                </Button>
              </div>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
