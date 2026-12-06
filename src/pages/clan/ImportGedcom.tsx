import { Navigate, useParams } from "react-router-dom";

import { Breadcrumb } from "@/components/Breadcrumb";
import { useGedcomImport } from "@/components/GedcomImport";
import { PageHeader } from "@/components/PageHeader";
import { IconFileTree } from "@/components/icons";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { canEditClan, useClanContext } from "@/hooks/useClanContext";

import { t } from "@lingui/core/macro";

/**
 * Nhập từ GEDCOM: chuyển gia phả từ phần mềm khác (hoặc từ app này) vào dòng họ mà không phải gõ lại.
 * Lối vào: nút "Thêm" ở Danh bạ, tab "Nhập GEDCOM" ở mục Dữ liệu. Phần xử lý dùng chung với trang Cài đặt (`useGedcomImport`).
 */
export default function ImportGedcom() {
  const { clanId } = useParams<{ clanId: string }>();
  const { clan } = useClanContext();
  const imp = useGedcomImport(clan);

  if (!canEditClan(clan)) return <Navigate to={`/clans/${clanId}`} replace />;

  return (
    <div className="space-y-3">
      <Breadcrumb
        items={[
          { label: clan.name, to: `/clans/${clanId}` },
          { label: t`Nhập từ GEDCOM` },
        ]}
      />
      <PageHeader
        icon={<IconFileTree className="h-7 w-7" />}
        title={t`Nhập từ GEDCOM`}
        description={t`Chuyển gia phả từ phần mềm khác vào đây mà không phải gõ lại.`}
      />

      <Card>
        <CardHeader>
          <CardTitle>{t`Chọn tệp`}</CardTitle>
          <CardDescription>
            {t`Tệp .ged hoặc .gedcom (GEDCOM 5.5.1 và 7.0), hoặc gói .gpvn (kèm mộ phần, sự kiện, di sản).`}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>{t`Bạn được xem trước số người, số gia đình và các cảnh báo trước khi nhập.`}</p>
          <p>{t`Người đã có trong dòng họ (cùng mã định danh) mặc định được bỏ qua, không bị ghi đè. Bạn có thể chọn bổ sung ô còn trống hoặc cập nhật theo tệp.`}</p>
        </CardContent>
        <CardFooter className="justify-end gap-2 border-t pt-4">
          {imp.pickButton}
        </CardFooter>
      </Card>

      {imp.panel}
    </div>
  );
}
