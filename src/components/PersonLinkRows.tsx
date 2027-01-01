import { useQuery } from "@tanstack/react-query";

import { FilterableSelect } from "@/components/FilterableSelect";
import { PersonAvatar } from "@/components/PersonAvatar";
import { IconUserPlus, IconX } from "@/components/icons";
import { queryKeys } from "@/lib/queries/keys";
import { getKinshipIndex } from "@/lib/queries/kinship";

import { t } from "@lingui/core/macro";

export interface LinkedPerson {
  personId: string;
  name: string;
  gender: "M" | "F";
}

/** Các hàng "gắn người" trong một nhóm form: người đã gắn (bấm × để bỏ) và ô chọn người có lọc để thêm. */
export function PersonLinkRows({ id, label, clanId, userId, people, onAdd, onRemove }: {
  id: string;
  label: string;
  clanId: string;
  userId: string;
  people: LinkedPerson[];
  onAdd: (person: LinkedPerson) => void;
  onRemove: (personId: string) => void;
}) {
  const { data: index } = useQuery({
    queryKey: queryKeys.kinshipIndex(clanId, userId),
    queryFn: () => getKinshipIndex(clanId),
    enabled: !!userId,
    staleTime: 5 * 60_000,
  });
  const taken = new Set(people.map((p) => p.personId));
  return (
    <>
      {people.map((p) => (
        <div key={p.personId} className="flex min-h-[52px] items-center gap-3 px-4 py-2">
          <PersonAvatar gender={p.gender} size={28} />
          <span className="min-w-0 flex-1 truncate">{p.name}</span>
          <button type="button" data-edit-only aria-label={t`Bỏ`} onClick={() => onRemove(p.personId)}
            className="grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-hover hover:text-foreground">
            <IconX className="size-4" />
          </button>
        </div>
      ))}
      <div data-edit-only>
        <FilterableSelect
          id={id}
          variant="row"
          icon={<IconUserPlus />}
          label={label}
          filterLabel={t`Tìm người`}
          emptyLabel={t`Chọn người để gắn`}
          value=""
          onChange={(personId) => {
            const person = index?.ordered.find((p) => p.id === personId);
            if (person) onAdd({ personId: person.id, name: person.full_name, gender: person.gender });
          }}
          options={(index?.ordered ?? [])
            .filter((p) => !taken.has(p.id))
            .map((p) => ({ value: p.id, label: p.full_name, description: p.birth_year ? String(p.birth_year) : undefined }))}
        />
      </div>
    </>
  );
}
