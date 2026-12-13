import { t } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";

import { IconDownload, IconUpload } from "@/components/icons";
import { SidePanel } from "@/components/SidePanel";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { checkImportFile, communityErrorText, importFile } from "./api";
import {
  MAX_FILE_PEOPLE,
  readTreeFile,
  withoutLiving,
  type FileTree,
} from "./fileImport";

/**
 * Ngăn kéo "Thêm từ file": chọn file Excel / CSV / GEDCOM → xem trước (bao nhiêu người, bỏ ai, có thể trùng) → ghi nguồn
 * → thêm. Server kiểm quyền, hạn mức ngày và dữ liệu (community_import_file).
 */
export function ImportFilePanel({
  open,
  onClose,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  const toast = useToast();
  const qc = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [raw, setRaw] = useState<FileTree | null>(null);
  const [fileName, setFileName] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [allDeceased, setAllDeceased] = useState(false);
  const [source, setSource] = useState("");
  const [busy, setBusy] = useState(false);
  const [check, setCheck] = useState<{
    possible_duplicates: number;
    quota_left: number;
  } | null>(null);

  const view = useMemo(
    () => (raw ? withoutLiving(raw, allDeceased) : null),
    [raw, allDeceased],
  );
  const count = view?.tree.persons.length ?? 0;
  const tooMany = count > MAX_FILE_PEOPLE;
  const overQuota = !!check && count > check.quota_left;

  useEffect(() => {
    setCheck(null);
    if (!view || count === 0 || tooMany) return;
    let stale = false;
    checkImportFile(view.tree).then(
      (r) => !stale && setCheck(r),
      (e) => !stale && setErrors([communityErrorText((e as Error).message)]),
    );
    return () => {
      stale = true;
    };
  }, [view, count, tooMany]);

  function reset() {
    setRaw(null);
    setFileName("");
    setErrors([]);
    setAllDeceased(false);
    setSource("");
  }

  async function pick(file: File | undefined) {
    if (!file) return;
    reset();
    setFileName(file.name);
    setBusy(true);
    try {
      const r = await readTreeFile(file);
      if (r.ok) setRaw(r.tree);
      else setErrors(r.errors);
    } catch {
      setErrors([t`Không đọc được file. Kiểm tra lại định dạng .xlsx, .csv hoặc .ged.`]);
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    if (!view) return;
    setBusy(true);
    try {
      const r = await importFile(view.tree, source.trim());
      toast.success(t`Đã thêm ${r.imported} người vào Đại gia phả.`);
      qc.invalidateQueries({ queryKey: ["community"] });
      reset();
      onClose();
      onDone();
    } catch (err) {
      toast.error(communityErrorText((err as Error).message));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SidePanel
      open={open}
      onClose={() => {
        reset();
        onClose();
      }}
      title={t`Thêm từ file Excel / GEDCOM`}
    >
      <div className="flex flex-1 flex-col space-y-4">
        <Callout tone="info">
          <Trans>
            Nhận file .xlsx, .csv theo mẫu và file GEDCOM (.ged). Người còn sống
            không được đưa vào cây chung. Người thêm vào thành nhánh riêng, sau
            đó bạn nối vào nhánh đã có.
          </Trans>
        </Callout>
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            void import("@/lib/excel").then((m) => m.downloadTemplate())
          }
        >
          <IconDownload className="mr-1.5 h-4 w-4" />
          <Trans>Tải file Excel mẫu</Trans>
        </Button>
        <div className="space-y-1.5">
          {/* Ô chọn file của trình duyệt hiện chữ tiếng Anh và khó bấm: ẩn đi, dùng nút của app. */}
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls,.csv,.ged,.gedcom"
            className="hidden"
            id="ct-import-file"
            onChange={(e) => {
              void pick(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <Button
            type="button"
            variant="outline"
            className="w-full"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
          >
            <IconUpload className="mr-1.5 h-4 w-4" />
            <Trans>Chọn file Excel, CSV hoặc GEDCOM</Trans>
          </Button>
          {fileName && (
            <p className="break-all text-sm text-muted-foreground">{fileName}</p>
          )}
        </div>

        {errors.length > 0 && (
          <Callout tone="warning">
            <ul className="list-disc space-y-1 pl-4">
              {errors.slice(0, 8).map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
            {errors.length > 8 && <p>+{errors.length - 8}</p>}
          </Callout>
        )}

        {view && (
          <>
            <div className="rounded-lg border bg-card p-3 text-sm">
              <p className="font-medium">
                <Trans>
                  Sẽ thêm {count} người · {view.tree.parents.length} quan hệ cha
                  mẹ · {view.tree.spouses.length} cặp vợ chồng
                </Trans>
              </p>
              {view.skipped > 0 && (
                <p className="text-muted-foreground">
                  <Trans>
                    Bỏ qua {view.skipped} người còn sống hoặc chưa ghi năm mất.
                  </Trans>
                </p>
              )}
              {!!check?.possible_duplicates && (
                <p className="text-amber-600 dark:text-amber-400">
                  <Trans>
                    {check.possible_duplicates} người trùng tên và năm sinh với
                    người đã có trong cây. Nên bỏ họ khỏi file trước khi thêm.
                  </Trans>
                </p>
              )}
              {tooMany && (
                <p className="text-destructive">
                  <Trans>Mỗi file tối đa {MAX_FILE_PEOPLE} người, hãy chia nhỏ.</Trans>
                </p>
              )}
              {overQuota && (
                <p className="text-destructive">
                  <Trans>
                    Hôm nay bạn còn thêm được {check.quota_left} người. Chia nhỏ
                    file hoặc quay lại ngày mai.
                  </Trans>
                </p>
              )}
            </div>
            <label className="flex cursor-pointer items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 accent-primary"
                checked={allDeceased}
                onChange={(e) => setAllDeceased(e.target.checked)}
              />
              <span>
                <Trans>
                  Mọi người trong file đều đã mất (kể cả người chưa ghi năm mất)
                </Trans>
              </span>
            </label>
            <div className="space-y-1.5">
              <Label htmlFor="ct-import-source">
                <Trans>Nguồn của dữ liệu</Trans>
              </Label>
              <Input
                id="ct-import-source"
                value={source}
                maxLength={500}
                onChange={(e) => setSource(e.target.value)}
                placeholder={t`Gia phả họ Nguyễn chi 2, bản chép tay năm 1998…`}
              />
            </div>
            <Button
              disabled={
                busy ||
                !check ||
                count === 0 ||
                overQuota ||
                !source.trim()
              }
              onClick={() => void submit()}
            >
              <IconUpload className="mr-1.5 h-4 w-4" />
              {busy ? t`Đang thêm vào…` : t`Thêm ${count} người`}
            </Button>
          </>
        )}
      </div>
    </SidePanel>
  );
}
