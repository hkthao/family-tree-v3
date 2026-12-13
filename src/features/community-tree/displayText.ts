import { t } from "@lingui/core/macro";

import type { CommunityEra, CommunityPerson } from "./types";

export function personDisplayName(
  person: Pick<CommunityPerson, "full_name" | "masked" | "hidden"> & { is_living?: boolean },
): string {
  // Era summaries omit the mask kind and only return the placeholder and flags.
  if (
    person.masked === "living" ||
    (person.hidden && person.is_living && person.full_name === "Người còn sống")
  ) return t`Người còn sống`;
  if (
    person.masked === "hidden" ||
    (person.hidden && person.full_name === "Nội dung đã ẩn")
  ) return t`Nội dung đã ẩn`;
  return person.full_name;
}

export function contributorDisplayName(label: string): string {
  // The RPC does not distinguish its generated label from a custom display name.
  const fallback = /^Thành viên #([0-9A-F]{4})$/.exec(label);
  if (!fallback) return label;
  const [, code] = fallback;
  return t`Thành viên #${code}`;
}

export function eraDisplayName(era: CommunityEra): string {
  if (era.key === "hb" && era.name === "Họ Hồng Bàng (truyền thuyết)")
    return t`Họ Hồng Bàng (truyền thuyết)`;
  if (era.key === "members" && era.name === "Nhánh của thành viên")
    return t`Nhánh của thành viên`;
  return era.name;
}
