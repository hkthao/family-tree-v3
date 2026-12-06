import { useMutation } from "@tanstack/react-query";
import { useState } from "react";

import { useToast } from "@/components/Toast";
import { IconDownload } from "@/components/icons";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useGedcomImport } from "@/components/GedcomImport";
import { track } from "@/lib/analytics";
import type { ClanDetail } from "@/lib/queries/clan-detail";

import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
interface Props {
  clan: ClanDetail;
}

/**
 * Export + Import GEDCOM controls. Both branches dynamic-import the
 * gedcom module so the bundle isn't carried for users who never use
 * either.
 */
export function GedcomButtons({ clan }: Props) {
  const toast = useToast();
  const [hideLiving, setHideLiving] = useState(false);
  const imp = useGedcomImport(clan);
  const exportM = useMutation({
    mutationFn: async () => {
      const { downloadClanGedcom } = await import("@/lib/gedcom/exportClan");
      return downloadClanGedcom(clan);
    },
    onSuccess: (res) => {
      track("export", { kind: "gedcom" });
      toast.success(t`Đã xuất GEDCOM`, {
        description: `${res.filename} (${Math.round(res.bytes / 1024)} KB)`,
      });
    },
    onError: (e) =>
      toast.error(t`Không xuất được`, { description: (e as Error).message }),
  });

  const exportVnM = useMutation({
    mutationFn: async () => {
      const { downloadClanGedcomVn } =
        await import("@/lib/gedcomVn/exportClan");
      return downloadClanGedcomVn(clan, { hideLiving });
    },
    onSuccess: (res) => {
      track("export", { kind: "gedcom-vn" });
      toast.success(t`Đã xuất GEDCOM-VN`, {
        description:
          `${res.filename} (${Math.round(res.bytes / 1024)} KB)` +
          (res.warnings.length
            ? t`. Có ${res.warnings.length} cảnh báo về ngày tháng.`
            : ""),
      });
      if (res.warnings.length) console.warn(res.warnings);
    },
    onError: (e) =>
      toast.error(t`Không xuất được`, { description: (e as Error).message }),
  });

  const exportGpvnM = useMutation({
    mutationFn: async () => {
      const { downloadClanGpvn } = await import("@/lib/gedcomVn/exportGpvn");
      return downloadClanGpvn(clan, { hideLiving });
    },
    onSuccess: (res) => {
      track("export", { kind: "gpvn" });
      toast.success(t`Đã xuất gói .gpvn`, {
        description:
          `${res.filename} (${Math.round(res.bytes / 1024)} KB)` +
          (res.warnings.length
            ? t`. Có ${res.warnings.length} lưu ý (xem console).`
            : ""),
      });
      if (res.warnings.length) console.warn(res.warnings);
    },
    onError: (e) =>
      toast.error(t`Không xuất được`, { description: (e as Error).message }),
  });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={() => exportM.mutate()}
          disabled={exportM.isPending}
        >
          <IconDownload className="h-4 w-4 mr-1.5" />
          {exportM.isPending ? t`Đang xuất…` : t`Xuất GEDCOM`}
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => exportVnM.mutate()}
          disabled={exportVnM.isPending}
        >
          <IconDownload className="h-4 w-4 mr-1.5" />
          {exportVnM.isPending ? t`Đang xuất…` : t`Xuất GEDCOM-VN`}
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => exportGpvnM.mutate()}
          disabled={exportGpvnM.isPending}
          title={t`Gói .gpvn gồm cây gia phả, mộ phần, sự kiện, di sản`}
        >
          <IconDownload className="h-4 w-4 mr-1.5" />
          {exportGpvnM.isPending ? t`Đang xuất…` : t`Xuất gói .gpvn`}
        </Button>
        {imp.pickButton}
      </div>
      {imp.panel}
      <label className="flex items-center justify-end gap-2 text-xs text-muted-foreground">
        <input
          type="checkbox"
          checked={hideLiving}
          onChange={(e) => setHideLiving(e.target.checked)}
        />
        <Trans>
          Ẩn người còn sống khi xuất GEDCOM-VN / .gpvn (nên bật khi gửi cho
          người ngoài dòng họ)
        </Trans>
      </label>
      {(exportM.error || exportVnM.error || exportGpvnM.error) && (
        <Alert variant="destructive">
          <AlertDescription>
            {
              ((exportM.error ?? exportVnM.error ?? exportGpvnM.error) as Error)
                .message
            }
          </AlertDescription>
        </Alert>
      )}
      <p className="text-xs text-muted-foreground">
        <Trans>
          <Trans>
            <Trans>
              GEDCOM là chuẩn trao đổi dữ liệu phả hệ (đọc được cả 5.5.1 và
              7.0). Người đã có trong dòng họ (cùng mã định danh) được bỏ qua,
              không ghi đè.
            </Trans>
          </Trans>
        </Trans>
      </p>
    </div>
  );
}
