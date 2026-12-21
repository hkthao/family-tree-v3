import { IconUsers } from "@/components/icons";
import { useAuth } from "@/hooks/useAuth";
import { AdminShell } from "@/pages/admin/AdminShell";
import { UsersTab } from "@/pages/admin/Users";

import { t } from "@lingui/core/macro";
export default function NguoiDungPage() {
  const { user } = useAuth();
  return (
    <AdminShell
      guide="admin-nguoi-dung"
      icon={<IconUsers className="h-7 w-7" />}
      title={t`Người dùng`}
      description={t`Tìm người, xem dòng họ của họ, chỉnh giới hạn.`}
    >
      {/* callerId để màn tự chặn thao tác lên CHÍNH MÌNH (tự khoá tài
          khoản, tự gỡ quyền admin) — AdminShell đã lo phần kiểm quyền. */}
      {user && <UsersTab callerId={user.id} />}
    </AdminShell>
  );
}
