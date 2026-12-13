import { t } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";

import { eraColor, type EraLegendItem } from "./toF3";

/** Chú giải thời đại trong ngăn kéo Tuỳ chọn; bấm để nhảy tới nhánh đầu của thời đó. */
export function EraLegendList({
  legend,
  onPick,
}: {
  legend?: EraLegendItem[];
  onPick: (headId: string) => void;
}) {
  if (!legend?.length) return null;
  return (
    <section className="space-y-2" aria-label={t`Thời đại`}>
      <h3 className="text-sm font-medium">
        <Trans>Thời đại</Trans>
      </h3>
      <p className="text-xs text-muted-foreground">
        <Trans>Màu góc thẻ = thời đại. Bấm để nhảy tới nhánh đầu của thời đó.</Trans>
      </p>
      <div className="flex flex-col gap-1">
        {legend.map((e) => (
          <button
            key={e.idx}
            type="button"
            onClick={() => onPick(e.headId)}
            className="flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-left text-sm hover:border-primary hover:bg-muted/40"
          >
            <span
              className="h-3 w-3 shrink-0 rounded-full"
              style={{ background: eraColor(e.idx) }}
            />
            <span className="min-w-0 flex-1 truncate">{e.name}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
