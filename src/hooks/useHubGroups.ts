import type { ReactNode } from "react";

import { useNavSections } from "@/hooks/useNavSections";
import { unaccent } from "@/lib/unaccent";

/** Một ô/dòng của hub: liên kết (`to`) hoặc hành động (`onClick`). */
export interface HubTile {
  key: string;
  label: string;
  hint?: string;
  icon: ReactNode;
  badge?: string | number;
  isNew?: boolean;
  /** Từ khoá phụ để lọc (tên các tab của mục gộp + tên cũ) — gõ tên tab vẫn ra mục. */
  keywords?: string[];
  to?: string;
  onClick?: () => void;
}

export interface HubGroup {
  id: string;
  label: string;
  hint?: string;
  tiles: HubTile[];
}

/** Lọc nhóm theo từ khoá (gõ không dấu cũng được); nhóm hết mục thì bỏ. */
export function filterHubGroups(groups: HubGroup[], q: string): HubGroup[] {
  const needle = unaccent(q.trim());
  if (!needle) return groups;
  return groups
    .map((g) => ({
      ...g,
      tiles: g.tiles.filter(
        (x) =>
          unaccent(x.label).includes(needle) ||
          (x.keywords ?? []).some((k) => unaccent(k).includes(needle)),
      ),
    }))
    .filter((g) => g.tiles.length > 0);
}

/**
 * Các nhóm tính năng của dòng họ dùng chung cho trang và ngăn kéo.
 */
export function useHubGroups(): HubGroup[] {
  const { sections, clanId } = useNavSections();
  return sections
    .filter((s) => s.id.startsWith("clan-"))
    .map((s) => ({
      id: s.id,
      label: s.label,
      hint: s.hint,
      tiles: (s.id === "clan-core"
        ? s.items.filter((i) => i.to === `/clans/${clanId}/relations`)
        : s.items
      ).map((i) => ({
        key: i.to,
        label: i.label,
        hint: i.hint,
        icon: i.icon,
        badge: i.badge,
        keywords: [...(i.aliases ?? []), ...(i.tabs?.flatMap((tb) => [tb.label, ...tb.aliases]) ?? [])],
        isNew: i.isNew,
        to: i.to,
      })),
    }))
    .filter((g) => g.tiles.length > 0);
}
