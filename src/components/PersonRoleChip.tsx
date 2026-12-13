import { Chip } from "@/components/Chip";
import { IconStar } from "@/components/icons";
import { isPersonRole, PERSON_ROLES } from "@/lib/personRoles";
import { rootRoleText, roleText } from "@/lib/personRoleText";

export function PersonRoleChip({
  role,
  iconOnly,
}: {
  role: unknown;
  iconOnly?: boolean;
}) {
  if (!isPersonRole(role)) return null;
  const { tone } = PERSON_ROLES[role];
  const label = roleText(role);
  return (
    <Chip tone={tone} icon={<IconStar />} iconOnly={iconOnly}>
      {label}
    </Chip>
  );
}

export function PersonRoleChips({
  role,
  isRoot,
}: {
  role: unknown;
  isRoot: boolean;
}) {
  if (!isRoot && !isPersonRole(role)) return null;
  return (
    <div className="mt-1 flex flex-wrap items-center gap-1">
      {isRoot && (
        <Chip tone="violet" icon={<IconStar />}>
          {rootRoleText()}
        </Chip>
      )}
      <PersonRoleChip role={role} />
    </div>
  );
}
