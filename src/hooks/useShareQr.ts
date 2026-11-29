import { useMutation } from "@tanstack/react-query";
import { useState } from "react";

import { useToast } from "@/components/Toast";
import { getOrCreateShareLink, type ShareTarget } from "@/lib/queries/share-links";
import { shareLinkUrl } from "@/lib/shareUrls";

import { t } from "@lingui/core/macro";

/**
 * Trạng thái dùng chung của mọi nút "QR" (người, mộ, di sản…): bấm → lấy/tạo link của đối tượng → có địa chỉ để hiện QR.
 * Chỉ khác nhau ở `target`; phần còn lại (hộp QR, thông báo lỗi, địa chỉ) giống nhau nên không viết lại ở từng trang.
 */
export function useShareQr(clanId: string | undefined, target: ShareTarget | null) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const m = useMutation({
    mutationFn: () => getOrCreateShareLink(clanId!, target!),
    onError: (e) => toast.error(t`Không tạo được QR`, { description: (e as Error).message }),
  });
  const url = m.data ? shareLinkUrl(window.location.origin, m.data) : "";
  return {
    open,
    url,
    loading: m.isPending,
    /** Mở hộp QR (tạo link nếu chưa có). */
    show: () => {
      setOpen(true);
      if (!m.data) m.mutate();
    },
    /** Chỉ tạo link (không mở hộp) — vd. khi cần địa chỉ để làm thiệp. */
    prepare: () => {
      if (!m.data && !m.isPending) m.mutate();
    },
    close: () => setOpen(false),
  };
}
