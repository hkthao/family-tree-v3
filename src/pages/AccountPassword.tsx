import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { AccountSubPage } from "@/components/AccountSubPage";
import { FormSection } from "@/components/form/FormSection";
import { TextField } from "@/components/form/TextField";
import { IconCheck, IconKey, IconLock, IconX } from "@/components/icons";
import { useToast } from "@/components/Toast";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FormActions } from "@/components/ui/form-actions";
import { supabase } from "@/lib/supabase";

import { t } from "@lingui/core/macro";

export default function AccountPassword() {
  const navigate = useNavigate();
  return (
    <AccountSubPage icon={<IconKey className="h-7 w-7" />} title={t`Đổi mật khẩu`} description={t`Mật khẩu mới có ít nhất 8 ký tự.`}>
      <PasswordForm onCancel={() => navigate("/account")} />
    </AccountSubPage>
  );
}

export function PasswordForm({ onCancel }: { onCancel: () => void }) {
  const toast = useToast();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  const tooShort = password.length > 0 && password.length < 8;
  const mismatch = confirm.length > 0 && password !== confirm;
  const canSubmit = password.length >= 8 && password === confirm;

  const m = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      setPassword("");
      setConfirm("");
      toast.success(t`Đã đổi mật khẩu`);
    },
    onError: (e) =>
      toast.error(t`Không đổi được`, { description: (e as Error).message }),
  });

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (canSubmit) m.mutate();
        }}
      >
        <div className="space-y-3 pb-3">
          <FormSection>
            <TextField label={t`Mật khẩu mới`} id="pw" icon={<IconLock />} type="password" placeholder={t`Chạm để nhập`} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
            <TextField label={t`Nhập lại mật khẩu mới`} id="pw2" icon={<IconLock />} type="password" placeholder={t`Chạm để nhập`} value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
          </FormSection>
          {tooShort && <p className="px-4 text-sm text-destructive">{t`Tối thiểu 8 ký tự.`}</p>}
          {mismatch && <p className="px-4 text-sm text-destructive">{t`Không khớp.`}</p>}
          {m.error && (
            <Alert variant="destructive">
              <AlertDescription>{(m.error as Error).message}</AlertDescription>
            </Alert>
          )}
          {m.isSuccess && (
            <Alert variant="success">
              <AlertDescription>{t`Đã đổi mật khẩu.`}</AlertDescription>
            </Alert>
          )}
        </div>
        <FormActions>
          <Button type="button" variant="outline" onClick={onCancel}><IconX className="h-4 w-4 mr-1.5" />{t`Huỷ`}</Button>
          <Button type="submit" disabled={!canSubmit || m.isPending}>
            {m.isPending ? t`Đang đổi…` : <><IconCheck className="h-4 w-4 mr-1.5" />{t`Đổi mật khẩu`}</>}
          </Button>
        </FormActions>
      </form>
    </div>
  );
}
