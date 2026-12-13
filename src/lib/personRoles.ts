import type { ChipTone } from "../components/Chip";

export const PERSON_ROLES = {
  vua_khai_quoc: { label: "Vua khai quốc", tone: "warning" },
  vua: { label: "Vua", tone: "orange" },
  hoang_hau: { label: "Hoàng hậu", tone: "rose" },
  thua_tuong: { label: "Thừa tướng", tone: "indigo" },
  danh_tuong: { label: "Danh tướng", tone: "danger" },
  danh_nhan: { label: "Danh nhân", tone: "teal" },
} as const satisfies Record<string, { label: string; tone: ChipTone }>;

export type PersonRole = keyof typeof PERSON_ROLES;
export const PERSON_ROLE_CODES = Object.keys(PERSON_ROLES) as PersonRole[];

export function isPersonRole(value: unknown): value is PersonRole {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(PERSON_ROLES, value)
  );
}

export function roleLabel(value: unknown): string | undefined {
  return isPersonRole(value) ? PERSON_ROLES[value].label : undefined;
}
