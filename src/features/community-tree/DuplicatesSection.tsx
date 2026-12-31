import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
import { useQuery } from "@tanstack/react-query";

import { Chip } from "@/components/Chip";
import { IconAlertTriangle, IconUser, IconUsers } from "@/components/icons";
import { RowMenu } from "@/components/ui/row-menu";

import { getDuplicates } from "./api";
import { COMMUNITY_QUERY } from "./queryOptions";
import type { CommunityPerson, DuplicateCandidate } from "./types";

/**
 * "Có thể là cùng một người": gợi ý theo họ tên (không phân biệt dấu), năm sinh, nơi sinh, tên cha mẹ / vợ chồng. CHỈ GỢI Ý — không bao giờ
 * tự gộp. Bậc Tin cậy trở lên bấm "Gộp"; người khác vẫn xem được người kia và báo cho người có quyền.
 */
export function DuplicatesSection({
  person,
  canMerge,
  onOpen,
  onMerge,
}: {
  person: CommunityPerson;
  canMerge: boolean;
  onOpen: (id: string) => void;
  onMerge: (other: DuplicateCandidate) => void;
}) {
  const { data } = useQuery({
    queryKey: ["community", "dups", person.id],
    queryFn: () => getDuplicates(person.id),
    ...COMMUNITY_QUERY,
  });
  if (!data || data.length === 0) return null;
  return (
    <section className="space-y-2">
      <h3 className="text-base font-medium"><Trans>Có thể là cùng một người</Trans></h3>
      <ul className="divide-y overflow-hidden rounded-xl border bg-card">
        {data.map((c) => (
          <li key={c.id} className="space-y-1.5 p-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium">{c.full_name}</span>
              <Chip
                tone={c.score >= 80 ? "danger" : "warning"}
                icon={<IconAlertTriangle className="h-3 w-3" />}
              >
                {t`Giống ${Math.min(c.score, 100)}%`}
              </Chip>
            </div>
            <p className="text-muted-foreground">
              {c.birth_year ?? "?"} – {c.death_year ?? "?"}
              {c.birth_place ? ` · ${c.birth_place}` : ""}
              {c.locked ? t` · đã khoá` : ""}
            </p>
            <div className="flex justify-end"><RowMenu label={t`Thao tác với ${c.full_name}`} actions={[
              { label: t`Xem người này`, icon: <IconUser />, onSelect: () => onOpen(c.id) },
              ...(canMerge ? [{ label: t`Gộp`, icon: <IconUsers />, onSelect: () => onMerge(c) }] : []),
            ]} /></div>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">
        <Trans>Chỉ là gợi ý theo tên và năm sinh. Hãy so nguồn và nhánh gia đình trước
        khi gộp; gộp có thể hoàn tác.</Trans>
      </p>
    </section>
  );
}
