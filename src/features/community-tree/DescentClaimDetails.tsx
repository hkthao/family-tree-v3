import { t } from "@lingui/core/macro";
import { Link } from "react-router-dom";

import { IconBuildings, IconUser } from "@/components/icons";
import { SidePanel } from "@/components/SidePanel";
import { Button } from "@/components/ui/button";

import { descentAncestorLabel, descentLabel, descentProfilePath } from "./descentClaims";
import type { DescentClaim } from "./types";

export function DescentClaimDetails({ claim, onClose, ancestorPath }: {
  claim?: DescentClaim;
  onClose: () => void;
  ancestorPath: (id: string) => string;
}) {
  return (
    <SidePanel open={!!claim} onClose={onClose} title={claim?.clan_name ?? t`Lời khai hậu duệ`} subtitle={t`Xem người khai nối ở đâu.`}>
      {claim && (
        <div className="space-y-3">
          <p>{descentLabel(claim.gap)}</p>
          <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{claim.evidence}</p>
          <Button asChild variant="outline">
            <Link to={ancestorPath(claim.ancestor_id)} onClick={onClose}>
              <IconUser className="mr-1.5 h-4 w-4" />
              {descentAncestorLabel(claim.ancestor_name)}
            </Link>
          </Button>
        </div>
      )}
    </SidePanel>
  );
}

export function DescentClaimList({ claims, treePath, onOpen }: {
  claims: DescentClaim[];
  treePath: string;
  onOpen?: () => void;
}) {
  if (!claims.length) return null;
  return (
    <section className="space-y-2">
      <h2 className="font-semibold">{t`Dòng họ tự khai là hậu duệ`}</h2>
      <ul className="divide-y rounded-lg border bg-card">
        {claims.map((claim) => (
          <li key={claim.clan_id}>
            <Link to={treePath + descentProfilePath(claim.clan_id)} onClick={onOpen}
              className="flex min-h-12 items-center gap-2 px-4 py-2 hover:bg-hover">
              <IconBuildings className="h-4 w-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 break-words">
                <span className="block font-medium">{claim.clan_name}</span>
                <span className="text-sm text-muted-foreground">{descentLabel(claim.gap)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
