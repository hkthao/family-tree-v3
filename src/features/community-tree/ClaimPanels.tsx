import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
import { useState } from "react";

import { IconCheck, IconLock } from "@/components/icons";
import { SidePanel } from "@/components/SidePanel";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { FormActions } from "@/components/ui/form-actions";
import { TextField } from "@/components/form/TextField";
import { Label } from "@/components/ui/label";

import { communityErrorText, redeemClaimCode } from "./api";

/** Ngăn kéo nhập MÃ để nhận hồ sơ của chính mình (người đã thêm bạn vào cây gửi mã cho bạn). */
export function RedeemClaimPanel({
  open,
  onClose,
  onClaimed,
}: {
  open: boolean;
  onClose: () => void;
  onClaimed: (personId: string) => void;
}) {
  const toast = useToast();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const id = await redeemClaimCode(code);
      toast.success(t`Đã nhận hồ sơ. Từ giờ bạn tự quản lý thông tin của mình.`);
      setCode("");
      onClaimed(id);
      onClose();
    } catch (err) {
      toast.error(communityErrorText((err as Error).message));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SidePanel open={open} onClose={onClose} title={t`Nhận hồ sơ của bạn`}>
      <form onSubmit={submit} className="flex flex-1 flex-col space-y-4">
        <Callout tone="info">
          <Trans>Nếu người thân đã thêm bạn vào cây, họ sẽ gửi cho bạn một mã. Nhập mã
          để xác nhận đó là bạn: bạn sẽ tự sửa, ẩn hoặc hiện hồ sơ của mình.</Trans>
        </Callout>
        <div className="space-y-1.5">
          <Label htmlFor="ct-claim-code"><Trans>Mã nhận hồ sơ</Trans></Label>
          <TextField
            id="ct-claim-code"
            label={t`Mã nhận hồ sơ`}
            icon={<IconLock className="h-4 w-4" />}
            autoFocus
            autoCapitalize="characters"
            maxLength={12}
            placeholder={t`Vd: 3F9A2-C71BD`}
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
        </div>
        <FormActions>
          <Button type="button" variant="outline" onClick={onClose}>
            <Trans>Huỷ</Trans>
          </Button>
          <Button type="submit" disabled={busy || code.trim().length < 6}>
            <IconCheck className="mr-1.5 h-4 w-4" />
            {busy ? t`Đang kiểm tra…` : t`Nhận hồ sơ`}
          </Button>
        </FormActions>
      </form>
    </SidePanel>
  );
}

/** Hiện MÃ vừa tạo (chỉ hiện một lần): người tạo chép gửi cho đúng người đó. */
export function ClaimCodePanel({
  code,
  name,
  onClose,
}: {
  code: string | null;
  name: string;
  onClose: () => void;
}) {
  const toast = useToast();
  return (
    <SidePanel
      open={!!code}
      onClose={onClose}
      guard={false}
      title={t`Mã nhận hồ sơ`}
      subtitle={name}
    >
      <div className="flex flex-1 flex-col space-y-4">
        <p className="rounded-xl border bg-card p-4 text-center font-mono text-3xl font-bold tracking-widest">
          {code}
        </p>
        <Callout tone="warning">
          <Trans>Mã chỉ hiện một lần, dùng được một lần và hết hạn sau 7 ngày. Chỉ gửi
          cho đúng người này; ai có mã sẽ nhận được hồ sơ.</Trans>
        </Callout>
        <FormActions>
          <Button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(code ?? "");
                toast.success(t`Đã chép mã.`);
              } catch {
                toast.error(t`Không chép được, hãy chép tay.`);
              }
            }}
          >
            <IconCheck className="mr-1.5 h-4 w-4" />
            <Trans>Chép mã</Trans>
          </Button>
        </FormActions>
      </div>
    </SidePanel>
  );
}
