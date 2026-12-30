import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { QrCodeModal } from "@/components/QrCodeModal";
import { useToast } from "@/components/Toast";
import { phoneLogin } from "@/lib/phoneLogin";
import { supabase } from "@/lib/supabase";

import { t } from "@lingui/core/macro";
/**
 * Ngăn kéo "Đăng nhập trên điện thoại" (mở bằng `phoneLogin.set(true)`): calls the auth-qr
 * edge function (which mints a magic-link URL for the current
 * session's user without sending email), then displays the URL
 * as a QR that the user's phone camera can scan.
 *
 * Auto-rotates every 4 minutes (link TTL is 5) so a stale QR
 * left on screen can't be photographed and used hours later.
 * Closing the modal cancels rotation.
 */
export function PhoneLoginHost() {
  const open = useSyncExternalStore(phoneLogin.subscribe, phoneLogin.get, () => false);
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const toast = useToast();
  const rotateRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function fetchLink() {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke<{
        url: string;
        ttl_seconds: number;
      }>("auth-qr", { method: "POST" });
      if (error) throw new Error(error.message);
      if (!data?.url) throw new Error(t`Không nhận được link`);
      setUrl(data.url);
      // Refresh ~1 min before TTL to keep the QR live.
      const ms = Math.max(60_000, (data.ttl_seconds - 60) * 1000);
      if (rotateRef.current) clearTimeout(rotateRef.current);
      rotateRef.current = setTimeout(() => void fetchLink(), ms);
    } catch (e) {
      toast.error(t`Không tạo được mã QR`, {
        description: (e as Error).message,
      });
      phoneLogin.set(false);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (open) void fetchLink();
    // Chỉ xin mã mới mỗi lần ngăn kéo mở.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function closeModal() {
    phoneLogin.set(false);
    setUrl(null);
    if (rotateRef.current) {
      clearTimeout(rotateRef.current);
      rotateRef.current = null;
    }
  }

  useEffect(
    () => () => {
      if (rotateRef.current) clearTimeout(rotateRef.current);
    },
    [],
  );

  return (
    <QrCodeModal
      center
      open={open}
      loading={loading}
      onClose={closeModal}
      url={url ?? ""}
      title={t`Quét để đăng nhập trên điện thoại`}
      description={t`Mở camera điện thoại, quét mã QR. Mã hiệu lực ~5 phút và chỉ dùng được một lần. KHÔNG chia sẻ ảnh chụp màn hình.`}
    />
  );
}
