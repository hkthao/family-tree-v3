import { useQuery } from "@tanstack/react-query";
import { Fragment } from "react";
import { Link } from "react-router-dom";

import { useAuth } from "@/hooks/useAuth";
import { getClansInlawLinks } from "@/lib/queries/clans";
import { getClansLinkedClans, LINKED_CLAN_RELATION_LABEL } from "@/lib/queries/person-links";

import { t } from "@lingui/core/macro";

export type LinkedClanItem = { key: string; id: string; label: string; name: string };

/** Các dòng họ liên kết (thông gia và liên kết khai báo), để nối vào sau lời giới thiệu dòng họ. */
export function useLinkedClanItems(clanId: string, enabled: boolean): LinkedClanItem[] {
  const { user } = useAuth();
  const { data: inlawMap } = useQuery({
    queryKey: ["clan-inlaw-links", [clanId]],
    queryFn: () => getClansInlawLinks([clanId]),
    enabled: enabled && !!user,
    staleTime: 5 * 60 * 1000,
  });
  const { data: linkedMap } = useQuery({
    queryKey: ["clan-linked-clans", clanId],
    queryFn: () => getClansLinkedClans([clanId]),
    enabled,
    staleTime: 5 * 60 * 1000,
  });
  if (!enabled) return [];
  return [
    ...(inlawMap?.get(clanId) ?? []).map((c) => ({ key: `inlaw-${c.clan_id}`, id: c.clan_id, label: t`Thông gia`, name: c.clan_name })),
    ...(linkedMap?.get(clanId) ?? []).map((c) => ({
      key: `${c.linked_clan_id}-${c.relation}`,
      id: c.linked_clan_id,
      label: LINKED_CLAN_RELATION_LABEL[c.relation],
      name: c.linked_clan_name,
    })),
  ];
}

/** "Thông gia: Họ Đỗ · …" viết liền thành chữ; tên họ là liên kết. `plain`: bản chỉ để đo chiều cao, không có liên kết. */
export function LinkedClanText({ items, plain = false }: { items: LinkedClanItem[]; plain?: boolean }) {
  return items.map((c, i) => (
    <Fragment key={c.key}>
      {i > 0 && " · "}
      {c.label}: {plain ? <span className="font-semibold">{c.name}</span> : (
        <Link to={`/clans/${c.id}`} className="font-semibold text-primary hover:underline">{c.name}</Link>
      )}
    </Fragment>
  ));
}
