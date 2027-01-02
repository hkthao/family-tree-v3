import { useEffect, useRef, useState } from "react";

import { IconCopy, IconDownload } from "@/components/icons";
import { useToast } from "@/components/Toast";
import { PopupActions } from "@/components/PopupFrame";
import { SidePanel } from "@/components/SidePanel";
import { Button } from "@/components/ui/button";
import { PanelActionBar } from "@/components/ui/form-actions";
import { cn } from "@/lib/utils";

import { t } from "@lingui/core/macro";
interface Props {
  url: string;
  personal?: boolean;
  title?: string;
  description?: string;
  open: boolean;
  onClose: () => void;
  /**
   * When true, render a centered spinner in place of the QR
   * canvas. Use this while the caller is still resolving the
   * URL (eg waiting for an edge function to mint a magic link).
   */
  loading?: boolean;
  /** Hiện hộp giữa màn hình thay cho ngăn kéo. */
  center?: boolean;
  /**
   * Optional secondary download action — surfaces a "Tải PDF
   * danh thiếp" button below the PNG. Caller owns the side
   * effect (mints the share link, renders the PDF, triggers the
   * browser download). The modal just shows a pending spinner
   * while the returned promise is in flight.
   */
  onDownloadPdf?: () => Promise<void>;
}

function CopyLinkButton({ url }: { url: string }) {
  const toast = useToast();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t`Đã sao chép link`, { description: t`Link vào thẳng tài khoản của bạn, chỉ gửi cho chính mình.` });
    } catch {
      toast.error(t`Không sao chép được`);
    }
  };
  return (
    <Button type="button" variant="outline" onClick={copy}>
      <IconCopy className="mr-1.5 h-4 w-4" />{t`Sao chép link`}
    </Button>
  );
}

/**
 * Ngăn kéo hiển thị mã QR cho một URL. Used by share
 * links + the drawer "share this app" affordance so a phone next
 * to the screen can scan and jump straight to the URL without
 * typing.
 *
 * QR rendering is dynamic-imported so the qrcode dependency
 * (~30 KB) only loads when someone actually opens the modal.
 * Output is a PNG data URL drawn onto the canvas and also
 * stamped onto an <a download> link for "Lưu ảnh QR".
 */
export function QrCodeModal({
  url,
  personal = false,
  title,
  description,
  open,
  onClose,
  loading,
  onDownloadPdf,
  center = false,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);

  const qrSize = personal ? 264 : 320;

  useEffect(() => {
    if (!open || loading || !url) return;
    setErr(null);
    setDataUrl(null);
    let cancelled = false;
    (async () => {
      try {
        const QR = (await import("qrcode")).default;
        const cv = canvasRef.current;
        if (!cv || cancelled) return;
        // QR cá nhân có vùng trắng bốn mô-đun để giữ khả năng quét khi in.
        await QR.toCanvas(cv, url, {
          width: qrSize,
          margin: personal ? 4 : 1,
          color: { dark: "#1F1A17", light: "#FFFFFF" },
          errorCorrectionLevel: "M",
        });
        if (cancelled) return;
        setDataUrl(cv.toDataURL("image/png"));
      } catch (e) {
        if (!cancelled) setErr((e as Error).message);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, url, loading, personal, qrSize]);

  if (!open) return null;

  const Actions = personal ? PopupActions : PanelActionBar;

  // Ngăn kéo bên phải (SidePanel, portal ra <body>) thay cho hộp thoại giữa màn
  // hình; Esc / nền mờ / X do SidePanel lo. Giữ tên QrCodeModal để các nơi gọi
  // (chi tiết người, mộ phần, di sản, link chia sẻ, QR ứng dụng) không phải đổi.
  return (
    <SidePanel
      open
      title={title ?? t`Mã QR`}
      subtitle={(description) ?? t`Quét bằng camera điện thoại.`}
      onClose={onClose}
      guard={false}
      layout={center ? "center" : personal ? "compact" : undefined}
      className={center ? "lg:w-[26rem]" : undefined}
    >
      <div className={cn("flex flex-1 flex-col", personal ? "pb-4" : "space-y-3")}>
        <div className={cn(
          "flex items-center justify-center bg-white",
          personal ? "min-h-[min(292px,calc(100vw-48px))] rounded-2xl p-3.5" : "min-h-[344px] rounded-md p-3",
          // Hộp giữa màn hình: khung trắng ôm sát mã, không trải hết bề ngang.
          center && "mx-auto w-fit min-w-[min(344px,100%)] rounded-2xl",
        )}>
          {loading || !url ? (
            <div className="flex flex-col items-center gap-3 text-muted-foreground">
              <div
                className="h-10 w-10 animate-spin rounded-full border-4 border-muted border-t-primary"
                aria-hidden="true"
              />
              <p className="text-sm">{t`Đang tạo mã QR…`}</p>
            </div>
          ) : (
            <canvas
              ref={canvasRef}
              width={qrSize}
              height={qrSize}
              className={personal || center ? "!h-auto max-w-full" : undefined}
              aria-label={t`Mã QR`}
            />
          )}
        </div>

        {/* Đăng nhập bằng QR: đường link chính là chìa khoá vào tài khoản nên không hiện thành chữ. */}
        {url && !loading && !center && (
          <p
            className={cn(
              "break-all text-center font-mono text-muted-foreground",
              personal ? "mt-2.5 text-[13px]" : "text-xs",
            )}
            aria-hidden="true"
          >
            {url}
          </p>
        )}

        {err && <p className="text-center text-sm text-destructive">{err}</p>}

        {dataUrl && (!personal || (url && !loading && !err)) && (
          <Actions {...(personal ? { stacked: true, className: "mt-auto pt-3" } : {})}>
            {onDownloadPdf && (
              <Button
                type="button"
                variant="outline"
                disabled={pdfBusy}
                onClick={async () => {
                  setPdfBusy(true);
                  try {
                    await onDownloadPdf();
                  } finally {
                    setPdfBusy(false);
                  }
                }}
              >
                <IconDownload className={personal ? "size-5" : "mr-1.5 h-4 w-4"} />
                {pdfBusy ? t`Đang tạo PDF…` : t`Tải PDF danh thiếp`}
              </Button>
            )}
            {center && url && !loading && <CopyLinkButton url={url} />}
            <Button asChild>
              <a href={dataUrl} download="qr-gia-pha.png">
                <IconDownload className={personal ? "size-5" : "mr-1.5 h-4 w-4"} />
                {t`Lưu ảnh QR`}
              </a>
            </Button>
          </Actions>
        )}
      </div>
    </SidePanel>
  );
}
