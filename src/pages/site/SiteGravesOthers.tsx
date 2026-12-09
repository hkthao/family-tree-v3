import { t } from "@lingui/core/macro";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { IconGrave } from "@/components/icons";
import { RESTING_PLACE_KIND_LABEL, RESTING_PLACE_STATUS_LABEL } from "@/lib/queries/restingPlaces";
import { fetchSiteGraves } from "@/lib/queries/site-parts";
import { sitePagePath } from "@/lib/siteSections";

import { useSite } from "./siteContext";

const MAX = 6;

/** Cột "Nơi an nghỉ khác" cạnh trang chi tiết: bấm chuyển thẳng sang mục khác, không phải quay về danh sách. */
export function SiteGravesOthers({ currentId }: { currentId: string }) {
  const { base, access } = useSite();
  const { data } = useQuery({
    queryKey: ["site", access.token ?? access.clanId, "graves", "others"],
    queryFn: () => fetchSiteGraves(access, { page: 1, per: 30 }),
    retry: false,
  });
  const all = (data?.items ?? []).filter((g) => g.id !== currentId);
  const items = all.slice(0, MAX);
  if (items.length === 0) return null;
  return (
    <aside aria-label={t`Nơi an nghỉ khác`} className="w-full min-w-0 flex-[1_1_18rem] lg:max-w-xs">
      <h2 className="clan-name mb-3 text-lg font-bold">{t`Nơi an nghỉ khác`}</h2>
      <ul className="space-y-2.5">
        {items.map((g) => {
          const title = g.name ?? g.occupants.join(", ");
          return (
            <li key={g.id}>
              <Link to={sitePagePath(base, "graves", g.id)} className="flex min-w-0 items-stretch gap-3 overflow-hidden rounded-xl border bg-card p-2.5 transition-colors hover:border-primary">
                <span aria-hidden="true" className="flex w-12 shrink-0 items-center justify-center self-stretch rounded-lg bg-accent/15 text-accent">
                  <IconGrave className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="line-clamp-2 min-h-[2.75em] break-words text-sm font-semibold leading-snug">{title}</div>
                  {g.occupants.length > 0 && g.name && (
                    <p className="mt-0.5 line-clamp-2 max-h-8 overflow-hidden [overflow-wrap:anywhere] text-xs leading-4 text-muted-foreground">
                      {t`Người an nghỉ`}: {g.occupants.join(", ")}
                    </p>
                  )}
                  <p className="mt-1 truncate text-[11px] text-muted-foreground/80">
                    {[
                      RESTING_PLACE_KIND_LABEL[g.kind as keyof typeof RESTING_PLACE_KIND_LABEL] ?? g.kind,
                      g.location_name,
                      RESTING_PLACE_STATUS_LABEL[g.status as keyof typeof RESTING_PLACE_STATUS_LABEL] ?? g.status,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
      <Link to={sitePagePath(base, "graves")} className="mt-3 inline-block text-sm font-medium text-primary hover:underline">
        {all.length > MAX ? t`Xem tất cả nơi an nghỉ →` : t`Về danh sách nơi an nghỉ →`}
      </Link>
    </aside>
  );
}
