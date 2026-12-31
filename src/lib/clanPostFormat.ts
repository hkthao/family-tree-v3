import { currentIntlTag } from "@/lib/i18n";

import { t } from "@lingui/core/macro";

export function formatRelative(iso: string): string {
  const then = new Date(iso).getTime();
  const now = Date.now();
  const diffMs = now - then;
  const diffMin = Math.round(diffMs / 60_000);
  const diffHr = Math.round(diffMs / 3_600_000);
  const diffDay = Math.round(diffMs / 86_400_000);

  if (diffMin < 1) return t`vừa xong`;
  if (diffMin < 60) return t`${diffMin} phút trước`;
  if (diffHr < 24) return t`${diffHr} giờ trước`;
  if (diffDay === 1) return t`Hôm qua`;
  if (diffDay < 7) return t`${diffDay} ngày trước`;
  return new Date(iso).toLocaleDateString(currentIntlTag(), {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}
