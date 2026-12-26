import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { IconArrowLeft, IconX } from "@/components/icons";

import { t } from "@lingui/core/macro";
interface Props {
  open: boolean;
  onClose: () => void;
  /**
   * Called with the decoded payload as soon as a QR is recognised.
   * Caller decides what to do (navigate, fetch, etc.).
   */
  onDecode: (text: string) => void;
}

/**
 * Camera-based QR scanner. Lazy-imports `qr-scanner` so the lib
 * only loads when the user actually opens the scanner. Decodes
 * to a string then hands off to onDecode — keeps URL routing
 * concerns out of the lens code.
 *
 * Stops the camera + frees resources when the modal closes
 * (or the component unmounts mid-scan).
 */
export function QrScannerModal({
  open,
  onClose,
  onDecode,
}: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const scannerRef = useRef<{ stop: () => void; destroy: () => void } | null>(
    null,
  );
  const [err, setErr] = useState<string | null>(null);
  // Trang gọi tạo lại hàm sau mỗi lần vẽ: giữ qua ref để camera không bị tắt mở lại.
  const decode = useRef(onDecode);
  decode.current = onDecode;
  const dialogRef = useRef<HTMLDivElement>(null);

  // Đưa focus vào hộp khi mở, trả về nút đã mở khi đóng.
  useEffect(() => {
    if (!open) return;
    const truoc = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    return () => truoc?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setErr(null);

    (async () => {
      try {
        const { default: QrScanner } = await import("qr-scanner");
        if (cancelled) return;
        const video = videoRef.current;
        if (!video) return;

        const scanner = new QrScanner(
          video,
          (result) => {
            decode.current(result.data);
            scanner.stop();
          },
          {
            highlightCodeOutline: true,
            preferredCamera: "environment",
          },
        );
        scannerRef.current = scanner;
        await scanner.start();
      } catch (e) {
        if (!cancelled) {
          setErr(
            t`Không mở được camera. Cho phép quyền camera trong trình duyệt rồi thử lại.`,
          );
          // Surface the underlying error to console for debug.
          // eslint-disable-next-line no-console
          console.warn("[qr-scanner]", e);
        }
      }
    })();

    return () => {
      cancelled = true;
      scannerRef.current?.stop();
      scannerRef.current?.destroy();
      scannerRef.current = null;
    };
  }, [open]);

  // ESC closes
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key !== "Tab") return;
      // Giữ Tab trong hộp: chỉ có nút quay lại / đóng, nút nào đang hiện thì focus nút đó.
      e.preventDefault();
      const nut = [...(dialogRef.current?.querySelectorAll("button") ?? [])].find((b) => b.offsetParent !== null);
      nut?.focus();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);

  if (!open) return null;
  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="auth-qr-overlay" onClick={onClose}>
      <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t`Quét mã QR`}
        className="auth-qr-dialog" onClick={(event) => event.stopPropagation()}>
        <header className="auth-qr-header">
          <button type="button" className="auth-qr-back" onClick={onClose} aria-label={t`Quay lại`}>
            <IconArrowLeft />
          </button>
          <h2>{t`Quét mã QR`}</h2>
          <button type="button" className="auth-qr-close" onClick={onClose} aria-label={t`Đóng`}>
            <IconX />
          </button>
        </header>
        <div className="auth-qr-content">
          <ol>
            <li>{t`Trên máy đã đăng nhập, mở Tài khoản → Đăng nhập trên điện thoại.`}</li>
            <li>{t`Hướng camera vào mã QR.`}</li>
          </ol>
          <div className="auth-qr-camera">
            <video ref={videoRef} className="auth-qr-video" hidden={Boolean(err)} playsInline muted />
            {err ? <p role="alert">{err}</p> : <span className="auth-qr-guide" aria-hidden="true" />}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
