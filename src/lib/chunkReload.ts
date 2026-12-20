/**
 * Sau mỗi lần deploy, tab đang mở bản cũ đi tải một file JS/CSS không còn nữa (service worker mới đã xoá cache cũ,
 * máy chủ cũng chỉ giữ bản mới). Vite báo việc này qua sự kiện `vite:preloadError`: tải lại trang là lấy được bản mới,
 * người dùng không phải thấy màn báo lỗi rồi tự bấm.
 */
const KEY = "chunk-reload-at";
/** Vừa tải lại mà vẫn lỗi thì thôi, để màn báo lỗi hiện ra chứ không tải lại mãi. */
const COOLDOWN_MS = 60_000;

let reloading = false;

export const isReloadingForUpdate = () => reloading;

export function reloadOnStaleChunk(reload: () => void = () => window.location.reload()): () => void {
  const onError = () => {
    if (reloading || navigator.onLine === false) return;
    try {
      if (Date.now() - Number(sessionStorage.getItem(KEY) ?? 0) < COOLDOWN_MS) return;
      sessionStorage.setItem(KEY, String(Date.now()));
    } catch {
      return; // Không ghi nhớ được thì không tự tải lại, tránh lặp vô hạn.
    }
    reloading = true;
    reload();
  };
  window.addEventListener("vite:preloadError", onError);
  return () => window.removeEventListener("vite:preloadError", onError);
}
