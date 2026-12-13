import { contributorDisplayName } from "./displayText";
import { currentIntlTag } from "@/lib/i18n";
import { Trans } from "@lingui/react/macro";
import { plural, t } from "@lingui/core/macro";
import { useQuery } from "@tanstack/react-query";

import { Chip } from "@/components/Chip";
import { IconUser } from "@/components/icons";
import { SidePanel } from "@/components/SidePanel";

import { getContributor } from "./api";
import { COMMUNITY_QUERY } from "./queryOptions";
import { TIER_LABEL } from "./types";

/**
 * Hồ sơ người đóng góp (chỉ xem): tên hiển thị, bậc, tham gia từ tháng nào, số đóng góp / bình luận / lời cảm ơn, và vài đóng góp gần đây
 * (chỉ những người bạn được phép thấy). Không có Like, Follow hay xếp hạng — lời cảm ơn là huy hiệu ghi nhận.
 */
export function ContributorPanel({
  publicId,
  onClose,
  onOpenPerson,
}: {
  publicId: string | null;
  onClose: () => void;
  onOpenPerson: (personId: string) => void;
}) {
  const { data, isLoading } = useQuery({
    queryKey: ["community", "contributor", publicId],
    queryFn: () => getContributor(publicId!),
    enabled: !!publicId,
    ...COMMUNITY_QUERY,
  });
  return (
    <SidePanel
      open={!!publicId}
      onClose={onClose}
      guard={false}
      title={
        data
          ? data.mine
            ? t`${contributorDisplayName(data.label)} (bạn)`
            : contributorDisplayName(data.label)
          : t`Người đóng góp`
      }
      subtitle={t`Hồ sơ người đóng góp`}
    >
      {isLoading && <p className="text-sm text-muted-foreground"><Trans>Đang tải…</Trans></p>}
      {data && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            <Chip
              tone={data.tier === "new" ? "neutral" : "primary"}
              icon={<IconUser className="h-3 w-3" />}
            >
              {TIER_LABEL[data.tier]}
            </Chip>
            <Chip tone="neutral">
              {t`Từ ${new Date(data.since).toLocaleDateString(currentIntlTag(), {
                month: "2-digit",
                year: "numeric",
              })}`}
            </Chip>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              [data.contributions, plural(data.contributions, { other: "đóng góp" })],
              [data.comments, plural(data.comments, { other: "bình luận" })],
              [data.thanks, plural(data.thanks, { other: "lời cảm ơn" })],
            ].map(([n, label]) => (
              <div
                key={label as string}
                className="rounded-xl border bg-card p-3"
              >
                <p className="text-2xl font-bold tabular-nums">{n}</p>
                <p className="text-xs text-muted-foreground">{label}</p>
              </div>
            ))}
          </div>
          {data.recent.length > 0 && (
            <section className="space-y-2">
              <h3 className="text-base font-medium"><Trans>Đóng góp gần đây</Trans></h3>
              <ul className="divide-y overflow-hidden rounded-xl border bg-card">
                {data.recent.map((r) => (
                  <li key={r.id}>
                    <button
                      type="button"
                      className="flex w-full items-center justify-between gap-2 p-3 text-left text-sm hover:bg-muted/40"
                      onClick={() => onOpenPerson(r.id)}
                    >
                      <span className="truncate font-medium">{r.name}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {new Date(r.at).toLocaleDateString(currentIntlTag())}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </SidePanel>
  );
}
