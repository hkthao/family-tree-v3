import { IconSparkles } from "@/components/icons";
import { AdminShell } from "@/pages/admin/AdminShell";
import { ThemesAdminTab } from "@/pages/admin/ThemesAdmin";

import { t } from "@lingui/core/macro";
export default function ChuDePage() {
  return (
    <AdminShell
      guide="admin-chu-de"
      icon={<IconSparkles className="h-7 w-7" />}
      title={t`Chủ đề`}
      description={t`Bảng màu, lịch hiển thị và ưu tiên của các chủ đề giao diện (Tết, Noel…).`}
    >
      <ThemesAdminTab />
    </AdminShell>
  );
}
