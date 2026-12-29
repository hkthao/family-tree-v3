import { contributorDisplayName } from "./displayText";
import { Trans } from "@lingui/react/macro";
import { t, plural } from "@lingui/core/macro";
import { useState } from "react";

import { Chip } from "@/components/Chip";
import { IconCheck, IconLock, IconUser } from "@/components/icons";
import { SidePanel } from "@/components/SidePanel";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { FormActions } from "@/components/ui/form-actions";
import { TextField } from "@/components/form/TextField";
import { Label } from "@/components/ui/label";

import { communityErrorText, setDisplayName } from "./api";
import { TIER_LABEL, type CommunityStatus } from "./types";

/**
 * Ngăn kéo "Tài khoản của bạn" trong cây cộng đồng: bậc, hạn mức hôm nay, tên hiển thị, nhận hồ sơ.
 * Mở từ nút "Tài khoản" ở đầu trang (không nằm trong Tuỳ chọn — đó là chỗ chọn cách xem / lọc).
 */
export function AccountPanel({
  open,
  status,
  onClose,
  onClaim,
  onSaved,
}: {
  open: boolean;
  status: CommunityStatus;
  onClose: () => void;
  onClaim: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [name, setName] = useState(status.display_name ?? "");
  const [saving, setSaving] = useState(false);
  const unchanged = name.trim() === (status.display_name ?? "");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await setDisplayName(name);
      toast.success(t`Đã lưu tên hiển thị.`);
      onSaved();
      onClose();
    } catch (err) {
      toast.error(communityErrorText((err as Error).message));
    } finally {
      setSaving(false);
    }
  }
  const next = nextTierHint(status);
  const displayName = status.label
    ? status.display_name ? status.label : contributorDisplayName(status.label)
    : t`Thành viên #…`;

  return (
    <SidePanel open={open} onClose={onClose} title={t`Tài khoản của bạn`}>
      <form onSubmit={save} className="flex flex-1 flex-col space-y-4">
        <div className="flex flex-wrap gap-1.5">
          <Chip
            tone={status.tier === "new" ? "neutral" : "primary"}
            icon={<IconUser className="h-3 w-3" />}
          >
            {TIER_LABEL[status.tier]}
          </Chip>
          <Chip tone="info">
            {t`Hôm nay ${status.used_today}/${status.daily_cap}`}
          </Chip>
          <Chip tone="neutral">{plural(status.contributions, { other: "{0} đóng góp" })}</Chip>
        </div>
        {next && <p className="text-sm text-muted-foreground">{next}</p>}

        <div className="space-y-1.5">
          <Label htmlFor="ct-display-name"><Trans>Tên hiển thị</Trans></Label>
          <p className="text-xs text-muted-foreground">
            {t`Người khác thấy tên này thay cho tên thật. Để trống thì hiện “${displayName}”.`}
          </p>
          <TextField
            id="ct-display-name"
            label={t`Tên hiển thị`}
            icon={<IconUser className="h-4 w-4" />}
            maxLength={40}
            placeholder={t`Vd: Bác Hai`}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        {!status.has_claim && (
          <div className="space-y-1.5">
            <Button
              type="button"
              variant="outline"
              className="w-full justify-start text-left"
              onClick={onClaim}
            >
              <IconLock className="mr-1.5 h-4 w-4" />
              <Trans>Nhập mã nhận hồ sơ của tôi</Trans>
            </Button>
            <p className="text-xs text-muted-foreground">
              <Trans>Dùng khi người thân đã thêm bạn vào cây và gửi mã cho bạn. Nhập mã
              để nhận hồ sơ đó làm của mình: bạn tự sửa, tự ẩn hoặc hiện hồ sơ.</Trans>
            </p>
          </div>
        )}

        <FormActions>
          <Button type="button" variant="outline" onClick={onClose}>
            <Trans>Huỷ</Trans>
          </Button>
          <Button type="submit" disabled={saving || unchanged}>
            <IconCheck className="mr-1.5 h-4 w-4" />
            {saving ? t`Đang lưu…` : t`Lưu`}
          </Button>
        </FormActions>
      </form>
    </SidePanel>
  );
}

/** Còn thiếu gì để lên bậc kế tiếp (chỉ để gợi ý; server tự tính bậc). */
function nextTierHint(s: CommunityStatus): string | null {
  if (s.tier === "moderator" || s.tier === "trusted") return null;
  const total = s.contributions + s.hidden_contributions;
  const ratioOk = (max: number) => s.hidden_contributions * max <= total;
  const need = (label: string, n: number, days: number, maxHidden: number) => {
    const parts: string[] = [];
    if (s.contributions < n) parts.push(plural(n - s.contributions, { other: "{0} đóng góp nữa" }));
    if (s.days_member < days) parts.push(plural(days - s.days_member, { other: "{0} ngày nữa" }));
    if (!ratioOk(maxHidden)) parts.push(t`giảm số nội dung bị ẩn`);
    return parts.length ? t`Để lên ${label}: cần ${parts.join(", ")}.` : null;
  };
  return s.tier === "new"
    ? need(TIER_LABEL.member, 10, 7, 5)
    : need(TIER_LABEL.trusted, 100, 30, 20);
}
