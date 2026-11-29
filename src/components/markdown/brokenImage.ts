/**
 * Placeholder cho ảnh lỗi trong nội dung Markdown. Làm trực tiếp trên DOM (không dựa vào `components` của thư viện render):
 * bắt sự kiện `error` ở pha capture (sự kiện này không nổi bọt), và quét cả ảnh đã hỏng trước khi gắn bộ nghe.
 * Thuần DOM nên test được bằng jsdom.
 */

const PLACEHOLDER_CLASS =
  "md-img-fallback my-3 flex min-h-32 w-full flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-border bg-muted/40 px-4 py-6 text-center text-sm text-muted-foreground";

const ICON =
  '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="1.6"/><path d="m21 15-4.5-4.5L6 21"/></svg>';

export function replaceWithPlaceholder(img: HTMLImageElement): void {
  if (!img.parentNode) return;
  const alt = (img.getAttribute("alt") ?? "").trim();
  const box = document.createElement("span");
  box.className = PLACEHOLDER_CLASS;
  box.setAttribute("role", "img");
  box.setAttribute("aria-label", alt || "Ảnh");
  box.innerHTML = ICON;
  const label = document.createElement("span");
  label.textContent = alt ? `${alt} — không tải được ảnh` : "Không tải được ảnh";
  box.appendChild(label);
  img.replaceWith(box);
}

const isBroken = (img: HTMLImageElement) => img.complete && img.naturalWidth === 0 && !!img.getAttribute("src");

/** Gắn xử lý cho một vùng nội dung; trả về hàm gỡ. */
export function installBrokenImageFallback(root: HTMLElement): () => void {
  const prep = (img: HTMLImageElement) => {
    img.setAttribute("loading", "lazy");
    img.setAttribute("referrerpolicy", "no-referrer");
    if (isBroken(img)) replaceWithPlaceholder(img);
  };
  const scan = () => root.querySelectorAll("img").forEach(prep);
  const onError = (e: Event) => {
    if (e.target instanceof HTMLImageElement) replaceWithPlaceholder(e.target);
  };
  root.addEventListener("error", onError, true);
  scan();
  const mo = new MutationObserver(scan);
  mo.observe(root, { childList: true, subtree: true });
  return () => {
    root.removeEventListener("error", onError, true);
    mo.disconnect();
  };
}
