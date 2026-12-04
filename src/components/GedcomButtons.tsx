import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { useToast } from "@/components/Toast";
import { IconDownload, IconUpload } from "@/components/icons";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { track } from "@/lib/analytics";
import { invalidateClanData } from "@/lib/cache";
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
  const qc = useQueryClient();
  const toast = useToast();
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [hideLiving, setHideLiving] = useState(false);
  const [vnPreview, setVnPreview] = useState<
    import("@/lib/gedcomVn/importClan").ImportPreview | null
  >(null);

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
      const { downloadClanGedcomVn } = await import("@/lib/gedcomVn/exportClan");
      return downloadClanGedcomVn(clan, { hideLiving });
    },
    onSuccess: (res) => {
      track("export", { kind: "gedcom-vn" });
      toast.success(t`Đã xuất GEDCOM-VN`, {
        description:
          `${res.filename} (${Math.round(res.bytes / 1024)} KB)` +
          (res.warnings.length ? t`. Có ${res.warnings.length} cảnh báo về ngày tháng.` : ""),
      });
      if (res.warnings.length) console.warn(res.warnings);
    },
    onError: (e) =>
      toast.error(t`Không xuất được`, { description: (e as Error).message }),
  });

  const previewVnM = useMutation({
    mutationFn: async (file: File) => {
      const { previewImport } = await import("@/lib/gedcomVn/importClan");
      return previewImport(clan.id, await file.text());
    },
    onSuccess: setVnPreview,
    onError: (e) =>
      toast.error(t`Không đọc được tệp`, { description: (e as Error).message }),
  });

  const importVnM = useMutation({
    mutationFn: async () => {
      if (!vnPreview) throw new Error("no preview");
      const { importGedcomVn } = await import("@/lib/gedcomVn/importClan");
      return importGedcomVn(clan.id, vnPreview.tree);
    },
    onSuccess: (r) => {
      const summary =
        t`Đã nhập ${r.persons_created} người, ${r.families_created} gia đình` +
        (r.persons_skipped ? t`; bỏ qua ${r.persons_skipped} người đã có` : "");
      setVnPreview(null);
      setImportMsg(summary);
      invalidateClanData(qc, clan.id);
      toast.success(t`Đã nhập GEDCOM-VN`, { description: summary });
    },
    onError: (e) =>
      toast.error(t`Không nhập được`, { description: (e as Error).message }),
  });

  const importM = useMutation({
    mutationFn: async (file: File) => {
      const text = await file.text();
      const { parseGedcom } = await import("@/lib/gedcom/parse");
      const { importGedcomIntoClan } = await import("@/lib/gedcom/import");
      const parsed = parseGedcom(text);
      return importGedcomIntoClan(clan.id, parsed);
    },
    onSuccess: (res) => {
      const summary =
        t`Đã nhập ${res.personsCreated} người, ${res.familiesCreated} gia đình` +
        (res.branchesCreated ? `, ${res.branchesCreated} chi` : "") +
        (res.warnings.length
          ? t`. Có ${res.warnings.length} cảnh báo (xem console).`
          : ".");
      setImportMsg(summary);
      if (res.warnings.length) console.warn(res.warnings);
      invalidateClanData(qc, clan.id);
      toast.success(t`Đã nhập GEDCOM`, { description: summary });
    },
    onError: (e) =>
      toast.error(t`Không nhập được`, { description: (e as Error).message }),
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
        {/* Cùng `Button` size sm với nút Xuất: label là phần tử gốc (asChild) để bấm vào mở hộp chọn file. */}
        <Button
          asChild
          size="sm"
          variant="outline"
          className={
            importM.isPending
              ? "pointer-events-none opacity-50"
              : "cursor-pointer"
          }
        >
          <label aria-disabled={importM.isPending}>
            <input
              type="file"
              accept=".ged,.gedcom,text/plain"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  setImportMsg(null);
                  importM.mutate(file);
                }
                e.target.value = "";
              }}
            />
            <IconUpload className="h-4 w-4 mr-1.5" />
            {importM.isPending ? t`Đang nhập…` : t`Nhập GEDCOM`}
          </label>
        </Button>
        <Button
          asChild
          size="sm"
          variant="outline"
          className={previewVnM.isPending ? "pointer-events-none opacity-50" : "cursor-pointer"}
        >
          <label aria-disabled={previewVnM.isPending}>
            <input
              type="file"
              accept=".ged,.gedcom,text/plain"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  setImportMsg(null);
                  setVnPreview(null);
                  previewVnM.mutate(file);
                }
                e.target.value = "";
              }}
            />
            <IconUpload className="h-4 w-4 mr-1.5" />
            {previewVnM.isPending ? t`Đang đọc…` : t`Nhập GEDCOM-VN`}
          </label>
        </Button>
      </div>
      {vnPreview && (
        <Alert>
          <AlertDescription className="space-y-2">
            <p>
              <Trans>Tệp có</Trans> {vnPreview.counts.persons} <Trans>người</Trans>,{" "}
              {vnPreview.counts.families} <Trans>gia đình</Trans>, {vnPreview.counts.branches} <Trans>chi</Trans>.{" "}
              {vnPreview.existing.persons > 0 && (
                <>
                  {vnPreview.existing.persons} <Trans>người đã có trong dòng họ sẽ được bỏ qua (không ghi đè).</Trans>
                </>
              )}
            </p>
            {vnPreview.errors.length > 0 && (
              <ul className="list-disc pl-5 text-destructive">
                {vnPreview.errors.slice(0, 5).map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            )}
            {vnPreview.warnings.length > 0 && (
              <p className="text-xs text-muted-foreground">
                {vnPreview.warnings.length} <Trans>lưu ý khi đọc (UID mới được tạo, tag chưa hỗ trợ…).</Trans>
              </p>
            )}
            <div className="flex gap-2">
              <Button
                size="sm"
                onClick={() => importVnM.mutate()}
                disabled={importVnM.isPending || vnPreview.errors.length > 0 || vnPreview.counts.persons === 0}
              >
                {importVnM.isPending ? t`Đang nhập…` : t`Nhập vào dòng họ`}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setVnPreview(null)}>
                <Trans>Huỷ</Trans>
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      )}
      <label className="flex items-center justify-end gap-2 text-xs text-muted-foreground">
        <input
          type="checkbox"
          checked={hideLiving}
          onChange={(e) => setHideLiving(e.target.checked)}
        />
        <Trans>Ẩn người còn sống khi xuất GEDCOM-VN (nên bật khi gửi cho người ngoài dòng họ)</Trans>
      </label>
      {(exportM.error || exportVnM.error) && (
        <Alert variant="destructive">
          <AlertDescription>
            {((exportM.error ?? exportVnM.error) as Error).message}
          </AlertDescription>
        </Alert>
      )}
      {importM.error && (
        <Alert variant="destructive">
          <AlertDescription>
            {(importM.error as Error).message}
          </AlertDescription>
        </Alert>
      )}
      {importMsg && (
        <Alert>
          <AlertDescription>{importMsg}</AlertDescription>
        </Alert>
      )}
      <p className="text-xs text-muted-foreground">
        <Trans>
          <Trans>
            <Trans>
              GEDCOM 5.5.1 là chuẩn trao đổi dữ liệu phả hệ. Nhập sẽ tạo người
              mới — không hợp nhất với dữ liệu hiện có.
            </Trans>
          </Trans>
        </Trans>
      </p>
    </div>
  );
}
