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
  const [importMode, setImportMode] = useState<"skip" | "fill" | "update">("skip");
  const [vnPreview, setVnPreview] = useState<
    import("@/lib/gedcomVn/importGpvn").GpvnPreview | import("@/lib/gedcomVn/importClan").ImportPreview | null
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
          (res.warnings.length ? t`. Có ${res.warnings.length} lưu ý (xem console).` : ""),
      });
      if (res.warnings.length) console.warn(res.warnings);
    },
    onError: (e) =>
      toast.error(t`Không xuất được`, { description: (e as Error).message }),
  });

  const previewVnM = useMutation({
    mutationFn: async (file: File) => {
      if (file.name.toLowerCase().endsWith(".gpvn")) {
        const { previewGpvn } = await import("@/lib/gedcomVn/importGpvn");
        return previewGpvn(clan.id, new Uint8Array(await file.arrayBuffer()));
      }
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
      const { importGpvn } = await import("@/lib/gedcomVn/importGpvn");
      return importGpvn(
        clan.id,
        {
          tree: vnPreview.tree,
          extension: "extension" in vnPreview ? vnPreview.extension : null,
        },
        importMode,
      );
    },
    onSuccess: ({ tree: r, layer2: l }) => {
      const summary =
        t`Đã nhập ${r.persons_created} người, ${r.families_created} gia đình` +
        (r.persons_updated ? t`; cập nhật ${r.persons_updated} người đã có` : "") +
        (r.mode === "skip" && r.persons_skipped ? t`; bỏ qua ${r.persons_skipped} người đã có` : "") +
        (r.titles_created || r.citations_created
          ? t`; ${r.titles_created} chức tước, ${r.citations_created} trích dẫn nguồn`
          : "") +
        (r.facts_created ? t`; ${r.facts_created} mục nghề nghiệp, nơi ở, tôn giáo…` : "") +
        (r.citations_unmatched_source
          ? t`; bỏ ${r.citations_unmatched_source} trích dẫn vì nguồn chưa có trong app`
          : "") +
        (l
          ? t`; ${l.resting_places_created} mộ phần, ${l.events_created} sự kiện, ${l.heritage_created} di sản`
          : "");
      setVnPreview(null);
      setImportMsg(summary);
      invalidateClanData(qc, clan.id);
      toast.success(t`Đã nhập GEDCOM-VN`, { description: summary });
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
        <Button
          asChild
          size="sm"
          variant="outline"
          className={previewVnM.isPending ? "pointer-events-none opacity-50" : "cursor-pointer"}
        >
          <label aria-disabled={previewVnM.isPending}>
            <input
              type="file"
              accept=".ged,.gedcom,.gpvn,text/plain"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  setImportMsg(null);
                  setVnPreview(null);
                  setImportMode("skip");
                  previewVnM.mutate(file);
                }
                e.target.value = "";
              }}
            />
            <IconUpload className="h-4 w-4 mr-1.5" />
            {previewVnM.isPending ? t`Đang đọc…` : t`Nhập GEDCOM`}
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
                  {vnPreview.existing.persons} <Trans>người đã có trong dòng họ.</Trans>
                </>
              )}
            </p>
            {vnPreview.existing.persons > 0 && (
              <fieldset className="space-y-1.5 text-sm" aria-label={t`Cách xử lý người đã có`}>
                {(
                  [
                    ["skip", t`Bỏ qua người đã có (an toàn nhất)`],
                    ["fill", t`Bổ sung ô còn trống của người đã có`],
                    ["update", t`Cập nhật theo tệp: tệp thắng khi có giá trị, không xoá gì`],
                  ] as const
                ).map(([value, label]) => (
                  <label key={value} className="flex items-start gap-2">
                    <input
                      type="radio"
                      name="gedcom-import-mode"
                      className="mt-1"
                      checked={importMode === value}
                      onChange={() => setImportMode(value)}
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </fieldset>
            )}
            {(vnPreview.provenance.titles > 0 || vnPreview.provenance.citations > 0) && (
              <p>
                <Trans>Có</Trans> {vnPreview.provenance.titles} <Trans>chức tước</Trans>, {vnPreview.provenance.citations}{" "}
                <Trans>trích dẫn nguồn (chỉ thêm khi nguồn đã có trong app).</Trans>
              </p>
            )}
            {vnPreview.provenance.facts > 0 && (
              <p>
                <Trans>Có</Trans> {vnPreview.provenance.facts}{" "}
                <Trans>mục nghề nghiệp, nơi ở, tôn giáo… (chỉ thành viên dòng họ xem được).</Trans>
              </p>
            )}
            {vnPreview.provenance.unsupportedFacts > 0 && (
              <p className="text-xs text-muted-foreground">
                {vnPreview.provenance.unsupportedFacts}{" "}
                <Trans>mục chưa được lưu trong app (sự kiện của gia đình như ly hôn, đính hôn; số định danh) nên không được nhập.</Trans>
              </p>
            )}
            {"extCounts" in vnPreview && (
              <p>
                <Trans>Kèm</Trans> {vnPreview.extCounts.restingPlaces} <Trans>mộ phần</Trans>,{" "}
                {vnPreview.extCounts.events} <Trans>sự kiện</Trans>, {vnPreview.extCounts.heritage} <Trans>di sản</Trans>.{" "}
                <Trans>Ảnh lưu trong gói (nếu có) chưa được nhập, chỉ nhập liên kết ngoài.</Trans>
              </p>
            )}
            {vnPreview.errors.length > 0 && (
              <ul className="list-disc pl-5 text-destructive">
                {vnPreview.errors.slice(0, 5).map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            )}
            {vnPreview.warnings.some((w) => w.code === "uid-generated") && (
              <p className="text-xs text-muted-foreground">
                <Trans>Tệp chưa có mã định danh (UID) nên mỗi lần nhập lại sẽ tạo bản mới. Tệp xuất từ app này hoặc theo chuẩn GEDCOM-VN thì nhập lại không bị trùng.</Trans>
              </p>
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
        <Trans>Ẩn người còn sống khi xuất GEDCOM-VN / .gpvn (nên bật khi gửi cho người ngoài dòng họ)</Trans>
      </label>
      {(exportM.error || exportVnM.error || exportGpvnM.error) && (
        <Alert variant="destructive">
          <AlertDescription>
            {((exportM.error ?? exportVnM.error ?? exportGpvnM.error) as Error).message}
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
              GEDCOM là chuẩn trao đổi dữ liệu phả hệ (đọc được cả 5.5.1 và 7.0). Người đã
              có trong dòng họ (cùng mã định danh) được bỏ qua, không ghi đè.
            </Trans>
          </Trans>
        </Trans>
      </p>
    </div>
  );
}
