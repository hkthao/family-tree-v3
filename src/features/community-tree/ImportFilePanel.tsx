import { ActionRow } from "@/components/form/ActionRow";
import { TextField } from "@/components/form/TextField";
import { CheckRow } from "@/components/form/CheckRow";
import { FormSection } from "@/components/form/FormSection";
import { SelectRow } from "@/components/form/SelectRow";
import { RichSelect } from "@/components/ui/rich-select";
import { t } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";

import { FileDropzone } from "@/components/FileDropzone";
import {
  IconBuildings,
  IconCheck,
  IconDownload,
  IconX,
  IconGrave,
} from "@/components/icons";
import { SidePanel } from "@/components/SidePanel";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { FormActions } from "@/components/ui/form-actions";
import { Callout } from "@/components/ui/callout";
import { useAuth } from "@/hooks/useAuth";

import { DescentClaimFields, DescentClaimToggle } from "./DescentClaimFields";
import { descentInput, EMPTY_DESCENT_DRAFT, type DescentDraft } from "./descentClaims";
import { claimableClansQuery } from "./queryOptions";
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
  const { user } = useAuth();
  const [descent, setDescent] = useState<DescentDraft>();
  const [clanId, setClanId] = useState("");
  const clans = useQuery({
    ...claimableClansQuery(user?.id),
    enabled: open && !!descent && !!user,
  });
  const selectedClan = clans.data?.find((clan) => clan.id === clanId);
  const claimInput = descent && descentInput(descent);
  const [raw, setRaw] = useState<FileTree | null>(null);
  const [file, setFile] = useState<File | null>(null);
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
    setFile(null);
    setErrors([]);
    setAllDeceased(false);
    setSource("");
    setDescent(undefined);
    setClanId("");
  }

  async function pick(file: File) {
    reset();
    setFile(file);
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
    if (!view || (descent && (!selectedClan || !claimInput))) return;
    setBusy(true);
    try {
      const r = await importFile(view.tree, source.trim(),
        selectedClan && claimInput ? { clanId: selectedClan.id, claim: claimInput } : undefined);
      toast.success(t`Đã thêm ${r.imported} người vào Đại gia phả.`);
      if (claimInput) toast.success(t`Đã công khai lời khai hậu duệ.`);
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
      title={t`Thêm từ file Excel / GEDCOM`} subtitle={t`Nhập nhiều người một lượt.`}
    >
      <div className="flex flex-1 flex-col space-y-4">
        <Callout tone="info">
          <Trans>
            Nhận file .xlsx, .csv theo mẫu và file GEDCOM (.ged). Người còn sống
            không được đưa vào cây chung. Người thêm vào thành nhánh riêng, sau
            đó bạn nối vào nhánh đã có.
          </Trans>
        </Callout>
        <FileDropzone
          extensions={[".xlsx", ".xls", ".csv", ".ged", ".gedcom"]}
          file={file}
          onFileSelect={pick}
          disabled={busy}
        />

        <FormSection footer={t`Chưa có file? Tải mẫu, điền rồi chọn lại ở trên.`}>
          <ActionRow icon={<IconDownload />} label={t`Tải file Excel mẫu`} onClick={() => void import("@/lib/excel").then((m) => m.downloadTemplate())} />
        </FormSection>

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
            <FormSection>
            <CheckRow icon={<IconGrave />}
                label={t`Mọi người trong file đều đã mất (kể cả người chưa ghi năm mất)`}
                checked={allDeceased}
                onChange={(e) => setAllDeceased(e.target.checked)}
              />
              
              <TextField
                id="ct-import-source"
                label={t`Nguồn của dữ liệu`}
                value={source}
                maxLength={500}
                onChange={(e) => setSource(e.target.value)}
                placeholder={t`Gia phả họ Nguyễn chi 2, bản chép tay năm 1998…`}
              />
            </FormSection>
            <DescentClaimToggle checked={!!descent} disabled={busy}
              onChange={(checked) => setDescent(checked ? EMPTY_DESCENT_DRAFT : undefined)} />
            {descent && (
              <div className="space-y-3">
                {(clans.data?.length ?? 0) < 5 ? (
                  <SelectRow id="ct-file-clan" label={t`Dòng họ công khai nhận lời khai`} icon={<IconBuildings className="h-4 w-4" />}
                    value={clanId} onChange={(e) => { setClanId(e.target.value); setDescent(EMPTY_DESCENT_DRAFT); }} disabled={busy || !clans.data?.length}>
                    <option value="">{t`Chọn dòng họ…`}</option>
                    {(clans.data ?? []).map((clan) => <option key={clan.id} value={clan.id}>{clan.name}</option>)}
                  </SelectRow>
                ) : <RichSelect<string> variant="row" searchable id="ct-file-clan" label={t`Dòng họ công khai nhận lời khai`}
                  ariaLabel={t`Dòng họ công khai nhận lời khai`} icon={<IconBuildings className="h-4 w-4" />}
                  value={clanId} onChange={(id) => { setClanId(id); setDescent(EMPTY_DESCENT_DRAFT); }} disabled={busy}
                  placeholder={t`Chọn dòng họ…`} options={(clans.data ?? []).map((clan) => ({ value: clan.id, label: clan.name }))} />}
                {clans.isError && <Callout tone="warning">{communityErrorText(clans.error.message)}</Callout>}
                {clans.isSuccess && clans.data.length === 0 && (
                  <p className="text-sm text-muted-foreground">{t`Bạn chưa có dòng họ công khai đang hiện cây.`}</p>
                )}
                {selectedClan && (
                  <>
                    <p className="text-sm text-muted-foreground">{t`Lưu vị tổ sẽ thay thế lời khai hiện tại.`}</p>
                    <DescentClaimFields key={selectedClan.id} draft={descent} onChange={setDescent} disabled={busy} />
                  </>
                )}
              </div>
            )}
          </>
        )}
        <FormActions>
          <Button type="button" variant="outline" onClick={() => { reset(); onClose(); }}>
            <IconX />
            <Trans>Huỷ</Trans>
          </Button>
          {view && (
            <Button
              type="button"
              size="sm"
              disabled={
                busy || !check || count === 0 || overQuota || !source.trim() ||
                (!!descent && (!selectedClan || !claimInput))
              }
              onClick={() => void submit()}
            >
              <IconCheck className="mr-1.5 h-4 w-4" />
              {busy ? t`Đang thêm vào…` : t`Thêm ${count} người`}
            </Button>
          )}
        </FormActions>
      </div>
    </SidePanel>
  );
}
