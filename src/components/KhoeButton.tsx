import type { ReactNode } from "react";

import { IconSparkles, IconUpload } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { useOpenKhoeDesigner } from "@/lib/cards/khoeSeed";

import { t } from "@lingui/core/macro";
export interface KhoePerson {
  id: string;
  full_name: string;
  generation: number | null;
  photo_path?: string | null;
}

/**
 * Nút "Khoe" tái dùng — tạo thẻ cá nhân ("Tôi là đời thứ N, dòng họ X") để chia sẻ lên Zalo/Facebook. Đặt ở trang Người, Đường
 * trực hệ, Tổng quan… để mỗi thành viên dễ khoe gốc gác → tăng lan toả. Bấm là mở TRANG thiết kế thiệp
 * (`/thiep/khoe/new`) kèm ngữ cảnh người này (xem lib/cards/khoeSeed.ts).
 *
 * Khi chia sẻ, ảnh thiệp được LƯU lại và tạo link công khai /khoe/:token (hạn ≤ 3 tháng) — QR trên thiệp trỏ về trang khoe hiển thị
 * đúng tấm thiệp đó. `canCreateQr` = là thành viên dòng họ (RLS publish yêu cầu thành viên).
 */
export function KhoeButton({
  clanId,
  clanName,
  genOffset,
  canCreateQr,
  person,
  variant = "default",
  size = "sm",
  className,
  iconOnly = false,
  shareIcon = false,
  children,
}: {
  clanId: string;
  clanName: string;
  genOffset: number;
  canCreateQr: boolean;
  person: KhoePerson;
  variant?: "default" | "outline" | "ghost";
  size?: "sm" | "default";
  className?: string;
  /** Chỉ hiện icon (dùng trong dòng danh bạ cạnh nút copy). */
  iconOnly?: boolean;
  shareIcon?: boolean;
  children?: ReactNode;
}) {
  const Icon = shareIcon ? IconUpload : IconSparkles;
  const openDesigner = useOpenKhoeDesigner();
  const genLabel =
    person.generation !== null
      ? t`Đời thứ ${person.generation - genOffset}`
      : null;

  return (
    <Button
      variant={variant}
      size={size}
      className={className}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        openDesigner(clanId, {
          initialTitle: person.full_name,
          initialExcerpt: "",
          photoPaths: person.photo_path ? [person.photo_path] : [],
          dateText: genLabel,
          defaultGenre: "personal",
          publish: canCreateQr
            ? {
                personId: person.id,
                subtitle: genLabel ? `${genLabel} · ${clanName}` : clanName,
              }
            : undefined,
        });
      }}
      aria-label={t`Khoe — tạo thẻ cá nhân chia sẻ`}
      title={t`Tạo thẻ cá nhân để khoe lên Zalo/Facebook`}
    >
      <Icon className={iconOnly ? "h-4 w-4" : "h-4 w-4 mr-1.5"} />
      {iconOnly ? null : (children ?? "Khoe")}
    </Button>
  );
}
