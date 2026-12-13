import { Trans } from "@lingui/react/macro";
import { t } from "@lingui/core/macro";
import { useState } from "react";
import { Link } from "react-router-dom";

import { IconTree, IconX } from "@/components/icons";
import { Callout } from "@/components/ui/callout";
import { DAI_GIA_PHA_OPEN } from "@/lib/daiGiaPhaAccess";

const DISMISS_KEY = "family-tree:banner-dai-gia-pha-v1";

function readDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * Banner mời mọi người cùng xây Đại gia phả (cây gia phả chung của người Việt). Tắt được bằng nút X, nhớ lựa chọn trên máy;
 * đổi `DISMISS_KEY` (v2…) khi muốn hiện lại cho mọi người. Chỉ là liên kết tới trang — không import mã của tính năng.
 */
export function DaiGiaPhaBanner() {
  const [dismissed, setDismissed] = useState(readDismissed);
  // Chưa mở cho mọi người thì không mời (xem lib/daiGiaPhaAccess.ts).
  if (!DAI_GIA_PHA_OPEN || dismissed) return null;
  return (
    <Callout
      tone="info"
      icon={<IconTree className="h-5 w-5" />}
      title={t`Đại gia phả đã mở — cùng xây cây gia phả chung của người Việt`}
      action={
        <button
          type="button"
          onClick={() => {
            setDismissed(true);
            try {
              localStorage.setItem(DISMISS_KEY, "1");
            } catch {
              /* chế độ riêng tư — bỏ qua */
            }
          }}
          aria-label={t`Ẩn thông báo`}
          title={t`Ẩn thông báo`}
          className="inline-flex h-10 w-10 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
        >
          <IconX className="h-4 w-4" />
        </button>
      }
    >
      <p>
        <Trans>Cây bắt đầu từ Lạc Long Quân – Âu Cơ. Bạn có thể thêm nhánh của mình,
        thêm dòng họ công khai đã có vào cây, hoặc chỉ cần vào xem.</Trans>
      </p>
      {/* Liên kết chữ ngay sau đoạn mô tả cho gọn (không dùng nút to: màn hẹp sẽ chiếm cả hàng). */}
      <Link
        to="/dai-gia-pha"
        className="mt-1 inline-block font-medium text-primary underline underline-offset-4 hover:no-underline"
      >
        <Trans>Tham gia xây dựng →</Trans>
      </Link>
    </Callout>
  );
}
