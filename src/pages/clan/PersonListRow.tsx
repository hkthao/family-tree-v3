
import { Chip } from "@/components/Chip";
import { PersonAvatar } from "@/components/PersonAvatar";
import { PersonRoleChip } from "@/components/PersonRoleChip";
import { PersonRoleChips } from "@/components/PersonRoleChip";
import { PanelLink } from "@/components/panel/PanelLink";
import { CheckControl } from "@/components/ui/check-control";
import {
  IconClock,
  IconMale,
  IconFemale,
} from "@/components/icons";
import { PersonActionsMenu } from "@/pages/clan/PersonActionsMenu";
import { displayGen } from "@/lib/displayGeneration";
import { formatDate } from "@/lib/formatDate";
import { rootRoleText } from "@/lib/personRoleText";
import type { PersonCommunityInfo } from "@/lib/queries/community";
import type { PersonRow } from "@/lib/queries/persons";
import type { RelativesIndex } from "@/lib/queries/relatives-index";
import { t } from "@lingui/core/macro";

function lifespan(person: PersonRow): string {
  const by = person.birth_date?.slice(0, 4);
  const dy = person.death_date?.slice(0, 4);
  if (!person.is_living) {
    if (by && dy) return `${by}–${dy}`;
    if (dy) return `?–${dy}`;
    if (by) return `${by}–?`;
    return t`đã mất`;
  }
  return by ? t`sinh ${by}` : "";
}

function PersonDates({ person, className = "" }: { person: PersonRow; className?: string }) {
  return <div className={`text-xs leading-tight text-muted-foreground ${className}`}>
    <p>{t`Tạo`} {formatDate(person.created_at) ?? "—"}</p>
    <p>{t`Cập nhật`} {formatDate(person.updated_at) ?? "—"}</p>
  </div>;
}

export function PersonListRow({
  person, clanId, clanName, genOffset, canCreateQr, showKhoe, relatives, photoUrl,
  selectable, selected, onToggleSelect, canCopy, community, showPending, onInvite, onDelete, onBranch,
}: {
  person: PersonRow; clanId: string; clanName: string; genOffset: number; canCreateQr: boolean;
  showKhoe?: boolean; relatives?: RelativesIndex; photoUrl: string | null; selectable?: boolean;
  selected?: boolean; onToggleSelect?: () => void; canCopy?: boolean; community?: PersonCommunityInfo;
  showPending?: boolean; onInvite?: (person: PersonRow) => void; onDelete?: (person: PersonRow) => void; onBranch?: (person: PersonRow) => void;
}) {
  const fatherId = relatives?.fatherOf.get(person.id);
  const motherId = relatives?.motherOf.get(person.id);
  const spouseIds = relatives?.spousesOf.get(person.id) ?? [];
  const father = fatherId ? relatives?.byId.get(fatherId)?.full_name : null;
  const mother = motherId ? relatives?.byId.get(motherId)?.full_name : null;
  const spouses = spouseIds.map((id) => relatives?.byId.get(id)?.full_name).filter((name): name is string => !!name);
  const life = lifespan(person);
  const generation = displayGen(person.generation, genOffset);
  const hasActions = canCopy || showKhoe || onInvite || onDelete;
  const relations = [father && `${t`Cha:`} ${father}`, mother && `${t`Mẹ:`} ${mother}`, spouses.length > 0 && `${person.gender === "M" ? t`Vợ:` : t`Chồng:`} ${spouses.join(", ")}`].filter(Boolean).join(" · ");
  return <li className={`relative border-b border-border/70 first:rounded-t-[inherit] last:rounded-b-[inherit] last:border-b-0 ${selected ? "bg-primary/10" : "hover:bg-soft"}`}>
    <div className="flex min-w-0 items-start gap-2 lg:items-center">
      {selectable && <label className="flex min-h-11 shrink-0 items-center pl-3"><CheckControl type="checkbox" checked={!!selected} onChange={onToggleSelect} aria-label={t`Chọn ${person.full_name}`} /></label>}
      <PanelLink to={`/clans/${clanId}/people/${person.id}`} panel="person-view" panelParams={{ pid: person.id }} data-testid="person-row"
        className={`flex min-h-[76px] min-w-0 flex-1 items-start gap-3 py-2.5 pr-[52px] lg:min-h-[56px] lg:items-center lg:gap-3 lg:py-1.5 lg:pr-[56px] ${selectable ? "" : "pl-3"}`}>
        <span className="relative mt-0.5 shrink-0 lg:mt-0"><PersonAvatar gender={person.gender} name={person.full_name} initialsFallback photoUrl={photoUrl} size={36} /><span className="absolute -bottom-1 -right-1 grid size-4 place-items-center rounded-full border bg-card text-muted-foreground" aria-label={person.gender === "M" ? t`Nam` : t`Nữ`}>{person.gender === "M" ? <IconMale className="size-2.5" /> : <IconFemale className="size-2.5" />}</span></span>
        <div className="min-w-0 flex-1 lg:flex lg:items-center lg:gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 lg:flex-nowrap">
              <p className="min-w-0 truncate whitespace-nowrap font-semibold leading-tight">{person.full_name}</p>
              {generation !== null && <span className="whitespace-nowrap rounded bg-primary px-1.5 text-xs font-semibold text-primary-foreground">{t`Đời ${generation}`}</span>}
              <span className="whitespace-nowrap text-sm">{life}</span>
              {person.is_root && <Chip tone="rose">{rootRoleText()}</Chip>}
              {person.role && <PersonRoleChip role={person.role} />}
            </div>
            {relations && <p title={relations} className="mt-0.5 min-w-0 truncate text-sm text-muted-foreground lg:hidden">{relations}</p>}
            {relations && <p title={relations} className="hidden min-w-0 truncate text-xs leading-tight text-muted-foreground lg:block">{relations}</p>}
          </div>
          <div className="hidden shrink-0 items-center gap-3 lg:flex">
            {showPending && community?.pending ? <Chip tone="warning" icon={<IconClock />}>{t`${community.pending} chờ duyệt`}</Chip> : null}
            {hasActions && <PersonDates person={person} className="w-[156px] whitespace-nowrap text-right" />}
          </div>
          <div className="mt-1 flex flex-col items-start gap-0.5 lg:hidden">
            {showPending && community?.pending ? <Chip tone="warning" icon={<IconClock />}>{t`${community.pending} chờ duyệt`}</Chip> : null}
            {hasActions && <PersonDates person={person} />}
          </div>
        </div>
      </PanelLink>
    </div>
    {hasActions && <PersonActionsMenu person={person} clanId={clanId} clanName={clanName} genOffset={genOffset} canCreateQr={canCreateQr} canEdit={!!onDelete} showKhoe={!!showKhoe} canCopy={!!canCopy} community={community} onInvite={onInvite} onDelete={onDelete} onBranch={onBranch} />}
  </li>;
}

export function PersonGridCard({ person, clanId, clanName, genOffset, canCreateQr, relatives, photoUrl, selectable, selected, onToggleSelect, canCopy, canRelate, community, showPending, onDelete, onBranch, onInvite }: {
  person: PersonRow; clanId: string; clanName: string; genOffset: number; canCreateQr: boolean; relatives?: RelativesIndex; photoUrl: string | null;
  canRelate?: boolean; selectable?: boolean; selected?: boolean; onToggleSelect?: () => void; canCopy?: boolean; community?: PersonCommunityInfo; showPending?: boolean; onDelete?: (person: PersonRow) => void; onBranch?: (person: PersonRow) => void; onInvite?: (person: PersonRow) => void;
}) {
  const spouseId = relatives?.spousesOf.get(person.id)?.[0];
  const spouse = spouseId ? relatives?.byId.get(spouseId)?.full_name : null;
  const fatherId = relatives?.fatherOf.get(person.id);
  const motherId = relatives?.motherOf.get(person.id);
  const father = fatherId ? relatives?.byId.get(fatherId)?.full_name : null;
  const mother = motherId ? relatives?.byId.get(motherId)?.full_name : null;
  const generation = displayGen(person.generation, genOffset);
  return <li className="relative">
    {selectable && <label className="absolute left-2 top-2 z-10 grid size-11 place-items-center"><CheckControl type="checkbox" checked={!!selected} onChange={onToggleSelect} aria-label={t`Chọn ${person.full_name}`} /></label>}
    <PanelLink to={`/clans/${clanId}/people/${person.id}`} panel="person-view" panelParams={{ pid: person.id }} data-testid="person-row" className={`flex min-h-[258px] h-full flex-col items-center gap-2 rounded-[18px] border bg-card p-3 pt-8 text-center hover:border-primary ${selected ? "border-2 border-primary" : ""}`}>
      <span className="relative"><PersonAvatar gender={person.gender} name={person.full_name} initialsFallback photoUrl={photoUrl} size={64} /><span className="absolute -bottom-1 -right-1 grid size-5 place-items-center rounded-full border bg-card text-muted-foreground" aria-label={person.gender === "M" ? t`Nam` : t`Nữ`}>{person.gender === "M" ? <IconMale className="size-3" /> : <IconFemale className="size-3" />}</span></span>
      <strong className="break-words px-7">{person.full_name}</strong>
      <p className="text-sm">{generation !== null && <span className="mr-1 rounded bg-primary px-1.5 py-0.5 text-xs font-semibold text-primary-foreground">{t`Đời ${generation}`}</span>}{lifespan(person)} <PersonRoleChips role={person.role} isRoot={person.is_root} /></p>
      {spouse && <p className="text-sm text-muted-foreground">{person.gender === "M" ? t`Vợ:` : t`Chồng:`} {spouse}{(relatives?.spousesOf.get(person.id)?.length ?? 0) > 1 && ` +${(relatives?.spousesOf.get(person.id)?.length ?? 0) - 1}`}</p>}
      {(father || mother) && <p className="text-sm text-muted-foreground">{father && <span className="block">{t`Cha:`} {father}</span>}{mother && <span className="block">{t`Mẹ:`} {mother}</span>}</p>}
      {showPending && community?.pending ? <Chip tone="warning" icon={<IconClock />}>{t`${community.pending} chờ duyệt`}</Chip> : null}
      {(canCopy || canRelate || onInvite || onDelete) && <PersonDates person={person} className="mt-auto pt-2 text-center" />}
    </PanelLink>
    {(canCopy || canRelate || onInvite || onDelete) && <PersonActionsMenu person={person} clanId={clanId} clanName={clanName} genOffset={genOffset} canCreateQr={canCreateQr} canEdit={!!onDelete} showKhoe={!!canRelate} canCopy={!!canCopy} community={community} onDelete={onDelete} onBranch={onBranch} onInvite={onInvite} />}
  </li>;
}
