import { Navigate } from "react-router-dom";

import { CsvExportButton } from "@/components/CsvExportButton";
import { GedcomButtons } from "@/components/GedcomButtons";
import { WipeDirectoryCard } from "@/components/WipeDirectoryCard";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  canEditClan,
  isClanAdmin,
  useClanContext,
} from "@/hooks/useClanContext";
import Import from "@/pages/clan/Import";
import ImportGedcom from "@/pages/clan/ImportGedcom";

import { t } from "@lingui/core/macro";

/**
 * Tab "Nhập / xuất" của mục Dữ liệu: nhập Excel/CSV, nhập GEDCOM (người sửa được dữ liệu) rồi xuất GEDCOM, GEDCOM-VN,
 * gói .gpvn, CSV (quản trị dòng họ).
 */
export default function DataTransfer() {
  const { clan } = useClanContext();
  const canImport = canEditClan(clan);
  const canExport = isClanAdmin(clan);
  if (!canImport && !canExport)
    return <Navigate to={`/clans/${clan.id}/du-lieu`} replace />;

  return (
    <div className="space-y-3">
      {canImport && (
        <>
          <Import />
          <ImportGedcom />
        </>
      )}

      {canExport && (
        <Card>
          <CardHeader>
            <CardTitle>{t`Xuất dữ liệu`}</CardTitle>
            <CardDescription>{t`Đem dữ liệu đi nơi khác.`}</CardDescription>
          </CardHeader>
          <CardContent className="divide-y">
            <div className="flex flex-col gap-2 pb-3">
              <div className="min-w-0">
                <p className="font-medium">{t`Xuất GEDCOM`}</p>
                <p className="text-sm text-muted-foreground">
                  {t`Chuẩn trao đổi dữ liệu phả hệ. Giữ được cả các trường tiếng Việt (tên tự / húy / thụy, ngày âm, ngày giỗ, chi).`}
                </p>
              </div>
              <GedcomButtons clan={clan} />
            </div>
            <div className="flex flex-col gap-2 pt-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="font-medium">{t`Xuất CSV`}</p>
                <p className="text-sm text-muted-foreground">
                  {t`Cùng 9 cột với mẫu Nhập từ Excel — xuất ra để chỉnh hàng loạt rồi nhập lại. Các trường ngoài 9 cột (ngày âm, tên tự, ảnh, nơi sinh…) không được mang theo.`}
                </p>
              </div>
              <div className="shrink-0">
                <CsvExportButton clan={clan} />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {clan.isPlatformAdmin && <WipeDirectoryCard clan={clan} />}
    </div>
  );
}
