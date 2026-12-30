import { IconBuildings } from "@/components/icons";
import { AdminShell } from "@/pages/admin/AdminShell";
import { ClansTab } from "@/pages/admin/Clans";

import { t } from "@lingui/core/macro";
export default function DongHoPage() {
  return (
    <AdminShell
      guide="admin-dong-ho"
      icon={<IconBuildings className="h-7 w-7" />}
      title={t`Dòng họ`}
      description={t`Giới hạn người và tài khoản theo dòng họ.`}
    >
      <ClansTab />
    </AdminShell>
  );
}
