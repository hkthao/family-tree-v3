import { useState } from "react";

import { IconCheck, IconLock } from "@/components/icons";
import { SidePanel } from "@/components/SidePanel";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { FormActions } from "@/components/ui/form-actions";
import { Input } from "@/components/ui/input";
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
      toast.success("Đã nhận hồ sơ. Từ giờ bạn tự quản lý thông tin của mình.");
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
    <SidePanel open={open} onClose={onClose} title="Nhận hồ sơ của bạn">
      <form onSubmit={submit} className="flex flex-1 flex-col space-y-4">
        <Callout tone="info">
          Nếu người thân đã thêm bạn vào cây, họ sẽ gửi cho bạn một mã. Nhập mã
          để xác nhận đó là bạn: bạn sẽ tự sửa, ẩn hoặc hiện hồ sơ của mình.
        </Callout>
        <div className="space-y-1.5">
          <Label htmlFor="ct-claim-code">Mã nhận hồ sơ</Label>
          <Input
            id="ct-claim-code"
            icon={<IconLock className="h-4 w-4" />}
            autoFocus
            autoCapitalize="characters"
            maxLength={12}
            placeholder="Vd: 3F9A2-C71BD"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
        </div>
        <FormActions>
          <Button type="button" variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={busy || code.trim().length < 6}>
            <IconCheck className="mr-1.5 h-4 w-4" />
            {busy ? "Đang kiểm tra…" : "Nhận hồ sơ"}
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
      title="Mã nhận hồ sơ"
      subtitle={name}
    >
      <div className="flex flex-1 flex-col space-y-4">
        <p className="rounded-xl border bg-card p-4 text-center font-mono text-3xl font-bold tracking-widest">
          {code}
        </p>
        <Callout tone="warning">
          Mã chỉ hiện một lần, dùng được một lần và hết hạn sau 7 ngày. Chỉ gửi
          cho đúng người này; ai có mã sẽ nhận được hồ sơ.
        </Callout>
        <FormActions>
          <Button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(code ?? "");
                toast.success("Đã chép mã.");
              } catch {
                toast.error("Không chép được, hãy chép tay.");
              }
            }}
          >
            <IconCheck className="mr-1.5 h-4 w-4" />
            Chép mã
          </Button>
        </FormActions>
      </div>
    </SidePanel>
  );
}
