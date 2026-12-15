import { t } from "@lingui/core/macro";

import type { CommunityEra, DescentClaim, DescentClaimInput } from "./types";

export interface DescentDraft {
  ancestorId: string;
  gap: string;
  evidence: string;
}

export const EMPTY_DESCENT_DRAFT: DescentDraft = { ancestorId: "", gap: "", evidence: "" };

export function descentInput(draft: DescentDraft): DescentClaimInput | undefined {
  const gap = draft.gap === "" ? null : Number(draft.gap);
  const evidence = draft.evidence.trim();
  if (!draft.ancestorId || !evidence || evidence.length > 500 ||
      (gap !== null && (!Number.isInteger(gap) || gap < 1 || gap > 999))) return;
  return { ancestor_id: draft.ancestorId, gap, evidence };
}

export function descentAncestorLabel(ancestorName: string) {
  return t`Hậu duệ cụ ${ancestorName}`;
}

export function descentLabel(gap: number | null) {
  return gap === null ? t`Tự khai` : t`Tự khai · thất truyền ${gap} đời`;
}

/** Bổ sung thẻ Thời nay cho dòng họ chưa có đầu nhánh, ví dụ khi khai cùng lúc nhập file. */
export function withDescentEras(eras: CommunityEra[], claims: DescentClaim[]) {
  const byClan = new Map(eras.map((era) => [era.key, era]));
  for (const claim of claims) {
    if (!byClan.has(claim.ancestor_clan_id)) {
      byClan.set(claim.ancestor_clan_id, {
        key: claim.ancestor_clan_id,
        clan_id: claim.ancestor_clan_id,
        name: claim.ancestor_clan_name,
        start_year: claim.ancestor_birth_year ?? 8999,
        category: claim.ancestor_clan_category,
        heads: [],
        total: 0,
        descent_anchor: true,
      });
    }
    const era = byClan.get(claim.clan_id);
    byClan.set(claim.clan_id, {
      key: claim.clan_id,
      clan_id: claim.clan_id,
      name: claim.clan_name,
      heads: era?.heads ?? [],
      total: era?.total ?? 0,
      start_year: 9999,
      descent_ancestor_name: claim.ancestor_name,
    });
  }
  return [...byClan.values()];
}

export function descentProfilePath(clanId: string) {
  return `?dong-ho=${encodeURIComponent(clanId)}`;
}
