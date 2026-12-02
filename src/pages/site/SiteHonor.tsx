import { t } from "@lingui/core/macro";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import { IconAward, IconX } from "@/components/icons";
import { HONOR_CATEGORY_LABEL } from "@/lib/queries/honor";
import { fetchSiteHonor, type SiteHonor as HonorRow } from "@/lib/queries/site-parts";
import { lockBodyScroll } from "@/lib/scrollLock";

import { formatPostDate } from "./postUi";
import { FilterChips, ListState, SitePageHead, SitePager, SiteCrumbs } from "./SiteListParts";
import { useSiteList } from "./useSiteList";

const CATEGORIES = ["donation_money", "donation_labor", "academic", "other"] as const;
const vnd = (n: number) => `${new Intl.NumberFormat("vi-VN").format(n)} đ`;

const categoryLabel = (c: string) => HONOR_CATEGORY_LABEL[c as keyof typeof HONOR_CATEGORY_LABEL] ?? c;

/** Chi tiết một mục vinh danh: đủ tên, loại, ngày, số tiền và ghi chú không bị cắt dòng. */
function HonorDetail({ h, onClose }: { h: HonorRow; onClose: () => void }) {
  useEffect(() => {
    const unlock = lockBodyScroll();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      unlock();
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/50 sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={h.honoree_name}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl border bg-card p-6 shadow-xl sm:rounded-2xl"
      >
        <div className="flex items-start gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent/20 text-accent">
            <IconAward className="h-6 w-6" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold uppercase tracking-wider text-accent">{categoryLabel(h.category)}</div>
            <h2 className="clan-name mt-0.5 break-words text-2xl font-bold leading-snug">{h.honoree_name}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t`Đóng`}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
          >
            <IconX className="h-5 w-5" />
          </button>
        </div>
        <dl className="mt-5 grid grid-cols-[6rem_minmax(0,1fr)] gap-x-4 gap-y-2.5 text-sm">
          {h.occurred_on && (
            <>
              <dt className="text-muted-foreground">{t`Ngày`}</dt>
              <dd>{formatPostDate(h.occurred_on)}</dd>
            </>
          )}
          {h.amount ? (
            <>
              <dt className="text-muted-foreground">{t`Số tiền`}</dt>
              <dd className="font-semibold tabular-nums text-primary">{vnd(h.amount)}</dd>
            </>
          ) : null}
        </dl>
        {h.note ? (
          <p className="mt-5 whitespace-pre-line break-words border-t pt-4 text-base leading-7">{h.note}</p>
        ) : (
          <p className="mt-5 border-t pt-4 text-sm text-muted-foreground">{t`Chưa có ghi chú thêm.`}</p>
        )}
      </div>
    </div>,
    document.body,
  );
}

/** Bảng vàng công đức: người được vinh danh, loại, ngày, số tiền (nếu có). Bấm một mục để xem chi tiết. */
export default function SiteHonor() {
  const [open, setOpen] = useState<HonorRow | null>(null);
  const list = useSiteList("honor", { per: 12, filterParam: "category", allowed: CATEGORIES, fetcher: fetchSiteHonor });
  const { data, isLoading, error } = list.query;
  return (
    <div className="container max-w-6xl py-8 md:py-10">
      <SiteCrumbs items={[{ label: t`Bảng vàng công đức` }]} />
      <SitePageHead title={t`Bảng vàng công đức`} intro={t`Tri ân những người đã góp công, góp của và làm rạng danh dòng họ.`} />
      <FilterChips
        label={t`Lọc theo loại`}
        value={list.filter}
        onChange={list.setFilter}
        options={[{ value: "", label: t`Tất cả` }, ...CATEGORIES.map((c) => ({ value: c, label: HONOR_CATEGORY_LABEL[c] }))]}
      />
      <ListState loading={isLoading} error={error as Error | null} empty={!data?.items.length} emptyText={t`Chưa có ai được vinh danh.`}>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {data?.items.map((h) => (
            <button
              key={h.id}
              type="button"
              onClick={() => setOpen(h)}
              aria-label={t`Xem chi tiết ${h.honoree_name}`}
              className="flex min-w-0 items-start gap-4 rounded-2xl border border-accent/50 bg-card px-5 py-4 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent/20 text-accent">
                <IconAward className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="clan-name line-clamp-2 break-words text-lg font-semibold leading-snug">{h.honoree_name}</h3>
                {h.note && <p className="line-clamp-2 break-words text-sm text-muted-foreground">{h.note}</p>}
                <div className="mt-1 text-xs text-muted-foreground">
                  {[categoryLabel(h.category), h.occurred_on ? formatPostDate(h.occurred_on) : null].filter(Boolean).join(" · ")}
                </div>
              </div>
              {h.amount ? <span className="shrink-0 font-semibold tabular-nums text-primary">{vnd(h.amount)}</span> : null}
            </button>
          ))}
        </div>
        <SitePager page={list.page} pages={list.pages} onPage={list.setPage} />
      </ListState>
      {open && <HonorDetail h={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
