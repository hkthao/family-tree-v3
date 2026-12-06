import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

import { useToast } from "@/components/Toast";
import { IconUpload } from "@/components/icons";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { invalidateClanData } from "@/lib/cache";
import type { ClanDetail } from "@/lib/queries/clan-detail";

import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";

/**
 * Nhập GEDCOM / GEDCOM-VN / .gpvn: chọn tệp → xem trước (số người, người đã có, cảnh báo) → chọn cách xử lý người đã có →
 * nhập. Dùng chung cho trang Cài đặt (cạnh các nút xuất) và tab "Nhập GEDCOM" ở mục Dữ liệu (lối vào từ nút "Thêm" của Danh bạ),
 * để hai nơi không lệch nhau. Trả về hai mảnh giao diện để người gọi tự đặt: nút chọn tệp và khối xem trước / kết quả.
 */
export function useGedcomImport(
  clan: ClanDetail,
  opts: { buttonSize?: "sm" | "default" } = {},
): {
  pickButton: ReactNode;
  panel: ReactNode;
  busy: boolean;
} {
  const qc = useQueryClient();
  const toast = useToast();
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [importMode, setImportMode] = useState<"skip" | "fill" | "update">(
    "skip",
  );
  const [vnPreview, setVnPreview] = useState<
    | import("@/lib/gedcomVn/importGpvn").GpvnPreview
    | import("@/lib/gedcomVn/importClan").ImportPreview
    | null
  >(null);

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
        (r.persons_updated
          ? t`; cập nhật ${r.persons_updated} người đã có`
          : "") +
        (r.mode === "skip" && r.persons_skipped
          ? t`; bỏ qua ${r.persons_skipped} người đã có`
          : "") +
        (r.titles_created || r.citations_created
          ? t`; ${r.titles_created} chức tước, ${r.citations_created} trích dẫn nguồn`
          : "") +
        (r.facts_created
          ? t`; ${r.facts_created} mục nghề nghiệp, nơi ở, tôn giáo…`
          : "") +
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

  const pickButton = (
    <Button
      asChild
      size={opts.buttonSize ?? "sm"}
      variant="outline"
      className={
        previewVnM.isPending
          ? "pointer-events-none opacity-50"
          : "cursor-pointer"
      }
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
        <IconUpload className="h-4 w-4" />
        {previewVnM.isPending ? t`Đang đọc…` : t`Nhập GEDCOM`}
      </label>
    </Button>
  );

  const panel = (
    <>
      {vnPreview && (
        <Alert>
          <AlertDescription className="space-y-2">
            <p>
              <Trans>Tệp có</Trans> {vnPreview.counts.persons}{" "}
              <Trans>người</Trans>, {vnPreview.counts.families}{" "}
              <Trans>gia đình</Trans>, {vnPreview.counts.branches}{" "}
              <Trans>chi</Trans>.{" "}
              {vnPreview.existing.persons > 0 && (
                <>
                  {vnPreview.existing.persons}{" "}
                  <Trans>người đã có trong dòng họ.</Trans>
                </>
              )}
            </p>
            {vnPreview.existing.persons > 0 && (
              <fieldset
                className="space-y-1.5 text-sm"
                aria-label={t`Cách xử lý người đã có`}
              >
                {(
                  [
                    ["skip", t`Bỏ qua người đã có (an toàn nhất)`],
                    ["fill", t`Bổ sung ô còn trống của người đã có`],
                    [
                      "update",
                      t`Cập nhật theo tệp: tệp thắng khi có giá trị, không xoá gì`,
                    ],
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
            {(vnPreview.provenance.titles > 0 ||
              vnPreview.provenance.citations > 0) && (
              <p>
                <Trans>Có</Trans> {vnPreview.provenance.titles}{" "}
                <Trans>chức tước</Trans>, {vnPreview.provenance.citations}{" "}
                <Trans>
                  trích dẫn nguồn (chỉ thêm khi nguồn đã có trong app).
                </Trans>
              </p>
            )}
            {vnPreview.provenance.facts > 0 && (
              <p>
                <Trans>Có</Trans> {vnPreview.provenance.facts}{" "}
                <Trans>
                  mục nghề nghiệp, nơi ở, tôn giáo… (chỉ thành viên dòng họ xem
                  được).
                </Trans>
              </p>
            )}
            {vnPreview.provenance.unsupportedFacts > 0 && (
              <p className="text-xs text-muted-foreground">
                {vnPreview.provenance.unsupportedFacts}{" "}
                <Trans>
                  mục chưa được lưu trong app (sự kiện của gia đình như ly hôn,
                  đính hôn; số định danh) nên không được nhập.
                </Trans>
              </p>
            )}
            {"extCounts" in vnPreview && (
              <p>
                <Trans>Kèm</Trans> {vnPreview.extCounts.restingPlaces}{" "}
                <Trans>mộ phần</Trans>, {vnPreview.extCounts.events}{" "}
                <Trans>sự kiện</Trans>, {vnPreview.extCounts.heritage}{" "}
                <Trans>di sản</Trans>.{" "}
                <Trans>
                  Ảnh lưu trong gói (nếu có) chưa được nhập, chỉ nhập liên kết
                  ngoài.
                </Trans>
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
                <Trans>
                  Tệp chưa có mã định danh (UID) nên mỗi lần nhập lại sẽ tạo bản
                  mới. Tệp xuất từ app này hoặc theo chuẩn GEDCOM-VN thì nhập
                  lại không bị trùng.
                </Trans>
              </p>
            )}
            {vnPreview.warnings.length > 0 && (
              <p className="text-xs text-muted-foreground">
                {vnPreview.warnings.length}{" "}
                <Trans>
                  lưu ý khi đọc (UID mới được tạo, tag chưa hỗ trợ…).
                </Trans>
              </p>
            )}
            <div className="flex gap-2">
              <Button
                size="sm"
                onClick={() => importVnM.mutate()}
                disabled={
                  importVnM.isPending ||
                  vnPreview.errors.length > 0 ||
                  vnPreview.counts.persons === 0
                }
              >
                {importVnM.isPending ? t`Đang nhập…` : t`Nhập vào dòng họ`}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setVnPreview(null)}
              >
                <Trans>Huỷ</Trans>
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      )}
      {importMsg && (
        <Alert>
          <AlertDescription>{importMsg}</AlertDescription>
        </Alert>
      )}
    </>
  );

  return {
    pickButton,
    panel,
    busy: previewVnM.isPending || importVnM.isPending,
  };
}
