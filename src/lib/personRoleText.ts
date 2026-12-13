import { msg, t } from "@lingui/core/macro";

import { lazyMessages } from "@/lib/i18n/lazy";
import { isPersonRole, type PersonRole } from "@/lib/personRoles";

/**
 * Nhãn vai trò theo ngôn ngữ đang dùng, cho GIAO DIỆN. Tách khỏi `personRoles.ts` vì file đó còn nằm trong đồ thị
 * import của worker dựng sổ PDF, nơi không có plugin Lingui (import catalog .po làm vỡ bản build).
 */
const ROLE_TEXT: Record<PersonRole, string> = lazyMessages({
  vua_khai_quoc: msg`Vua khai quốc`,
  vua: msg`Vua`,
  hoang_hau: msg`Hoàng hậu`,
  thua_tuong: msg`Thừa tướng`,
  danh_tuong: msg`Danh tướng`,
  danh_nhan: msg`Danh nhân`,
});

export function roleText(value: unknown): string | undefined {
  return isPersonRole(value) ? ROLE_TEXT[value] : undefined;
}

export function rootRoleText(): string {
  return t`Thuỷ tổ`;
}
