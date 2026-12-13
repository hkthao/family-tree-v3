import { OptionSelect } from "@/components/ui/select";
import {
  PERSON_ROLE_CODES,
  isPersonRole,
  roleLabel,
  type PersonRole,
} from "@/lib/personRoles";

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
    <OptionSelect<PersonRole | "none">
      id={id}
      label="Vai trò"
      ariaLabel="Vai trò"
      value={role ?? "none"}
      onChange={(value) => onChange(isPersonRole(value) ? value : null)}
      options={[
        { value: "none", label: "Không có" },
        ...PERSON_ROLE_CODES.map((value) => ({
          value,
          label: roleLabel(value)!,
        })),
      ]}
    />
  );
}
