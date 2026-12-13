import { Chip } from "@/components/Chip";
import { IconStar } from "@/components/icons";
import { isPersonRole, PERSON_ROLES } from "@/lib/personRoles";

export function PersonRoleChip({
  role,
  iconOnly,
}: {
  role: unknown;
  iconOnly?: boolean;
}) {
  if (!isPersonRole(role)) return null;
  const { label, tone } = PERSON_ROLES[role];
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
          Thuỷ tổ
        </Chip>
      )}
      <PersonRoleChip role={role} />
    </div>
  );
}
