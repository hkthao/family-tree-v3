import { useState } from "react";

import { Chip } from "@/components/Chip";
import { IconCheck, IconLock, IconUser } from "@/components/icons";
import { SidePanel } from "@/components/SidePanel";
import { useToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { FormActions } from "@/components/ui/form-actions";
import { Input } from "@/components/ui/input";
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
      toast.success("Đã lưu tên hiển thị.");
      onSaved();
      onClose();
    } catch (err) {
      toast.error(communityErrorText((err as Error).message));
    } finally {
      setSaving(false);
    }
  }
  const next = nextTierHint(status);

  return (
    <SidePanel open={open} onClose={onClose} title="Tài khoản của bạn">
      <form onSubmit={save} className="flex flex-1 flex-col space-y-4">
        <div className="flex flex-wrap gap-1.5">
          <Chip
            tone={status.tier === "new" ? "neutral" : "primary"}
            icon={<IconUser className="h-3 w-3" />}
          >
            {TIER_LABEL[status.tier]}
          </Chip>
          <Chip tone="info">
            Hôm nay {status.used_today}/{status.daily_cap}
          </Chip>
          <Chip tone="neutral">{status.contributions} đóng góp</Chip>
        </div>
        {next && <p className="text-sm text-muted-foreground">{next}</p>}

        <div className="space-y-1.5">
          <Label htmlFor="ct-display-name">Tên hiển thị</Label>
          <p className="text-xs text-muted-foreground">
            Người khác thấy tên này thay cho tên thật. Để trống thì hiện “
            {status.label ?? "Thành viên #…"}”.
          </p>
          <Input
            id="ct-display-name"
            icon={<IconUser className="h-4 w-4" />}
            maxLength={40}
            placeholder="Vd: Bác Hai"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        {!status.has_claim && (
          <div className="space-y-1.5">
            <Button
              type="button"
              variant="outline"
              className="h-11 w-full justify-start"
              onClick={onClaim}
            >
              <IconLock className="mr-1.5 h-4 w-4" />
              Nhập mã nhận hồ sơ của tôi
            </Button>
            <p className="text-xs text-muted-foreground">
              Dùng khi người thân đã thêm bạn vào cây và gửi mã cho bạn. Nhập mã
              để nhận hồ sơ đó làm của mình: bạn tự sửa, tự ẩn hoặc hiện hồ sơ.
            </p>
          </div>
        )}

        <FormActions>
          <Button type="button" variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={saving || unchanged}>
            <IconCheck className="mr-1.5 h-4 w-4" />
            {saving ? "Đang lưu…" : "Lưu"}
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
    if (s.contributions < n) parts.push(`${n - s.contributions} đóng góp nữa`);
    if (s.days_member < days) parts.push(`${days - s.days_member} ngày nữa`);
    if (!ratioOk(maxHidden)) parts.push("giảm số nội dung bị ẩn");
    return parts.length ? `Để lên ${label}: cần ${parts.join(", ")}.` : null;
  };
  return s.tier === "new"
    ? need("Thành viên", 10, 7, 5)
    : need("Tin cậy", 100, 30, 20);
}
