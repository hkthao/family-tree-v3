import { Trans } from "@lingui/react/macro";
import { plural, t } from "@lingui/core/macro";

import { IconArrowRight, IconSwap, IconUsers } from "@/components/icons";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { PathLink, PathStep } from "@/lib/kinshipPath";
import { cn } from "@/lib/utils";

const TONE: Record<PathLink, string> = {
  spouse: "border-rose-500/40 bg-rose-500/10",
  sibling: "border-amber-500/40 bg-amber-500/10",
  up: "border-emerald-500/40 bg-emerald-500/10",
  down: "border-emerald-500/40 bg-emerald-500/10",
};

function LinkIcon({ link }: { link: PathLink }) {
  const className = "h-4 w-4 shrink-0 text-muted-foreground";
  if (link === "spouse") return <IconSwap className={className} />;
  if (link === "sibling") return <IconUsers className={className} />;
  return (
    <IconArrowRight
      className={cn(className, link === "down" ? "rotate-90" : "-rotate-90")}
    />
  );
}

/** "Đường đi quan hệ": nối hai người qua từng mối quan hệ một. */
export function KinshipPathCard({ steps }: { steps: PathStep[] }) {
  const count = steps.length;
  return (
    <Card collapsible={false} role="region" aria-label={t`Đường đi quan hệ`}>
      <CardHeader>
        <CardTitle>{t`Đường đi quan hệ`}</CardTitle>
        <p className="text-sm text-muted-foreground">
          {plural(count, { other: "# bước" })}
        </p>
      </CardHeader>
      <CardContent>
        <ol className="space-y-2">
          {steps.map((s, i) => (
            <Step key={s.to.id} index={i + 1} step={s} />
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}

function Step({ index, step }: { index: number; step: PathStep }) {
  const from = step.from.full_name;
  const to = step.to.full_name;
  const term = step.term;
  const { father = "", mother = "" } = step.shared ?? {};
  return (
    <li
      className={cn(
        "flex items-center gap-3 rounded-xl border px-3 py-2.5",
        TONE[step.link],
      )}
    >
      <span
        aria-hidden="true"
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border bg-card text-sm font-semibold"
      >
        {index}
      </span>
      <LinkIcon link={step.link} />
      <div className="min-w-0">
        <p>
          <Trans>
            <strong>{from}</strong> là {term} của <strong>{to}</strong>
          </Trans>
        </p>
        {(father || mother) && (
          <p className="text-xs text-muted-foreground">
            {father && mother
              ? t`cùng cha mẹ là ${father} và ${mother}`
              : father
                ? t`cùng cha là ${father}`
                : t`cùng mẹ là ${mother}`}
          </p>
        )}
      </div>
    </li>
  );
}
