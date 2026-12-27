import { t } from "@lingui/core/macro";
import { IconSliders } from "@/components/icons";
import { RichSelect } from "@/components/ui/rich-select";
import {
  PERSON_ROLE_CODES,
  isPersonRole,
  type PersonRole,
} from "@/lib/personRoles";
import { roleText } from "@/lib/personRoleText";

export function PersonRoleSelect({
  id,
  role,
  onChange,
}: {
  id: string;
  role: PersonRole | null;
  onChange: (role: PersonRole | null) => void;
}) {
  return (
    <RichSelect<PersonRole | "none">
      variant="row"
      searchable
      icon={<IconSliders />}
      id={id}
      label={t`Vai trò`}
      ariaLabel={t`Vai trò`}
      value={role ?? "none"}
      onChange={(value) => onChange(isPersonRole(value) ? value : null)}
      options={[
        { value: "none", label: t`Không có` },
        ...PERSON_ROLE_CODES.map((value) => ({
          value,
          label: roleText(value)!,
        })),
      ]}
    />
  );
}
