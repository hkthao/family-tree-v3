import DOMPurify from "dompurify";
import { useMemo, type ReactNode } from "react";

/**
 * Khuôn "bài báo" cho các trang/ngăn kéo XEM chi tiết có nội dung để đọc (Di sản, Mộ phần, Sổ tay): không bọc thẻ,
 * chữ serif to, giãn dòng thoáng, tiêu đề mục là chữ chứ không phải đầu thẻ. Thứ tự đọc như báo: chuyên mục → tít →
 * sapo → dòng thông tin → ảnh lớn → thân bài → khung "Thông tin" → ảnh/tư liệu. Xem docs/design-language.md.
 */
export function Article({ children }: { children: ReactNode }) {
  return (
    <article className="font-serif text-card-foreground">{children}</article>
  );
}

/** Đầu bài: chuyên mục (chữ hoa nhỏ), tít, sapo, dòng thông tin (các mục cách nhau bởi dấu chấm giữa). */
export function ArticleHeader({
  kicker,
  title,
  deck,
  helpLink,
  meta,
}: {
  kicker?: ReactNode;
  title: ReactNode;
  deck?: ReactNode;
  helpLink?: ReactNode;
  meta?: ReactNode[];
}) {
  const metaItems = (meta ?? []).filter(
    (m) => m !== null && m !== undefined && m !== false && m !== "",
  );
  return (
    <header className="border-b pb-4 [.side-panel-body_&]:pt-2.5">
      {kicker && (
        <p className="font-sans text-xs font-semibold uppercase tracking-[0.14em] text-primary">
          {kicker}
        </p>
      )}
      <h1 className="clan-name mt-1.5 text-[1.75rem] font-semibold leading-tight sm:text-4xl">
        {title}
      </h1>
      {helpLink ? (
        <div className="mt-3 text-left sm:text-justify text-lg leading-relaxed text-card-foreground/85 sm:text-xl">
          {deck} <div className="inline font-sans text-sm text-muted-foreground">{helpLink}</div>
        </div>
      ) : deck && (
        <p className="mt-3 text-left sm:text-justify text-lg leading-relaxed text-card-foreground/85 sm:text-xl">
          {deck}
        </p>
      )}
      {metaItems.length > 0 && (
        <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 font-sans text-sm text-muted-foreground">
          {metaItems.map((m, i) => (
            <span key={i} className="inline-flex items-center gap-2">
              {m}
              {/* Dấu chấm đi sau mẩu trước, để xuống dòng không bị chấm ở đầu dòng. */}
              {i < metaItems.length - 1 && <span aria-hidden>·</span>}
            </span>
          ))}
        </p>
      )}
    </header>
  );
}

/** Ảnh lớn đầu bài (hoặc ảnh minh hoạ trong bài) kèm chú thích; bấm để phóng to khi có `onOpen`. */
export function ArticleFigure({
  src,
  alt,
  caption,
  onOpen,
  openLabel,
}: {
  src: string;
  alt: string;
  caption?: ReactNode;
  onOpen?: () => void;
  openLabel?: string;
}) {
  const img = (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      className="max-h-96 w-full rounded-lg object-cover"
    />
  );
  return (
    <figure className="mt-5">
      {onOpen ? (
        <button
          type="button"
          onClick={onOpen}
          aria-label={openLabel}
          className="block w-full cursor-zoom-in"
        >
          {img}
        </button>
      ) : (
        img
      )}
      {caption && (
        <figcaption className="mt-1.5 font-sans text-sm italic text-muted-foreground">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}

/** Một mục của bài: tít mục serif + nội dung. `id` để mục lục cuộn tới. */
export function ArticleSection({
  id,
  title,
  aside,
  children,
}: {
  id?: string;
  title?: ReactNode;
  /** Số đếm cạnh tít mục — hiện trong ngoặc, cùng kiểu chữ với tít. */
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={id} className="mt-7 scroll-mt-4">
      {title && (
        <h2 className="clan-name text-2xl font-semibold leading-snug text-primary">
          {/* Số đếm cùng màu/cỡ với tít, trong ngoặc: "Người liên quan (1)". */}
          <span>
            {title}
            {aside !== undefined && aside !== null && aside !== "" && (
              <> ({aside})</>
            )}
          </span>
        </h2>
      )}
      <div className={title ? "mt-2" : undefined}>{children}</div>
    </section>
  );
}

/** Đoạn văn thân bài: chữ 17px, giãn dòng 2rem, căn đều hai bên, giữ xuống dòng của người nhập. */
export function ArticleProse({ children }: { children: ReactNode }) {
  return (
    <p className="whitespace-pre-wrap break-words text-left sm:text-justify text-base leading-8 [overflow-wrap:anywhere] sm:text-lg">
      {children}
    </p>
  );
}

/**
 * Thân bài dạng HTML (bài Sổ tay sinh từ Markdown ở content-site). Luôn làm sạch bằng DOMPurify (chỉ cho thẻ văn bản,
 * danh sách, bảng, ảnh); liên kết mở tab mới. Kiểu chữ theo ArticleProse, con (p/ul/ol/table/figure) tự dãn cách.
 */
export function ArticleHtml({ html }: { html: string }) {
  const clean = useMemo(() => {
    const out = DOMPurify.sanitize(html, {
      ALLOWED_TAGS: ["p", "br", "strong", "b", "em", "i", "u", "ul", "ol", "li", "a", "table", "thead", "tbody", "tr", "th", "td", "caption", "h3", "h4", "blockquote", "figure", "figcaption", "img", "span", "sup", "sub"],
      ALLOWED_ATTR: ["href", "src", "alt", "width", "height", "loading", "title", "colspan", "rowspan"],
      ALLOWED_URI_REGEXP: /^(?:https?:|mailto:|\/|#)/i,
    });
    // Liên kết ra ngoài: mở tab mới, không lộ opener.
    const doc = new DOMParser().parseFromString(out, "text/html");
    doc.querySelectorAll("a[href]").forEach((a) => {
      a.setAttribute("target", "_blank");
      a.setAttribute("rel", "noopener noreferrer nofollow");
    });
    doc.querySelectorAll("img").forEach((img) => {
      img.setAttribute("loading", "lazy");
      img.setAttribute("referrerpolicy", "no-referrer");
    });
    return doc.body.innerHTML;
  }, [html]);
  return (
    <div
      className="break-words text-left sm:text-justify text-base leading-8 [overflow-wrap:anywhere] sm:text-lg [&_a]:text-primary [&_a]:underline [&_blockquote]:border-l-4 [&_blockquote]:pl-3 [&_figcaption]:mt-1.5 [&_figcaption]:font-sans [&_figcaption]:text-sm [&_figcaption]:italic [&_figcaption]:text-muted-foreground [&_figure]:my-3 [&_h3]:mt-4 [&_h3]:font-semibold [&_img]:max-h-72 [&_img]:w-full [&_img]:rounded-lg [&_img]:object-cover [&_li]:mb-1 [&_ol]:mb-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:mb-3 [&_table]:mb-3 [&_table]:w-full [&_table]:border-collapse [&_table]:text-base [&_td]:border [&_td]:p-2 [&_td]:align-top [&_th]:border [&_th]:bg-muted/50 [&_th]:p-2 [&_th]:text-left [&_ul]:mb-3 [&_ul]:list-disc [&_ul]:pl-6"
      dangerouslySetInnerHTML={{ __html: clean }}
    />
  );
}

/** Khung "Thông tin" bên lề bài (như hộp dữ kiện của báo): vạch màu bên trái, nhãn nhỏ trên, giá trị dưới. */
export function ArticleFactBox({
  title,
  rows,
  footer,
}: {
  title: ReactNode;
  rows: { label: string; value: ReactNode }[];
  footer?: ReactNode;
}) {
  const shown = rows.filter(
    (r) => r.value !== null && r.value !== undefined && r.value !== "",
  );
  if (shown.length === 0 && !footer) return null;
  return (
    <aside className="mt-7 rounded-r-lg border-l-4 border-accent bg-muted/40 px-4 py-3 font-sans">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">
        {title}
      </p>
      {shown.length > 0 && (
        <dl className="mt-2 grid grid-cols-1 gap-x-4 gap-y-2.5 sm:grid-cols-2">
          {shown.map((r) => (
            <div key={r.label} className="min-w-0">
              <dt className="text-xs text-muted-foreground">{r.label}</dt>
              <dd className="break-words text-base">{r.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {footer && <div className="mt-3">{footer}</div>}
    </aside>
  );
}

/** Mục lục ngắn đầu bài ("Trong bài này") — chỉ dùng khi bài có từ 3 mục trở lên. */
export function ArticleToc({
  label,
  items,
}: {
  label: string;
  items: { id: string; title: string }[];
}) {
  return (
    <nav className="mt-5 border-y py-3 font-sans text-sm">
      <p className="font-semibold uppercase tracking-[0.14em] text-xs text-muted-foreground">
        {label}
      </p>
      <ol className="mt-1.5 list-decimal space-y-1 pl-5">
        {items.map((it) => (
          <li key={it.id}>
            <button
              type="button"
              className="text-left text-primary hover:underline"
              onClick={() =>
                document
                  .getElementById(it.id)
                  ?.scrollIntoView({ behavior: "smooth", block: "start" })
              }
            >
              {it.title}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Danh sách người (liên quan / an nghỉ) kiểu dòng chữ có gạch phân cách — không viền thẻ. */
export function ArticleList({ children }: { children: ReactNode }) {
  return <ul className="divide-y border-y font-sans">{children}</ul>;
}

/** Chân bài: nguồn, ghi chú, ngày cập nhật — chữ nhỏ, có gạch trên. */
export function ArticleFooter({ children }: { children: ReactNode }) {
  return (
    <footer className="mt-8 space-y-1.5 border-t pt-4 font-sans text-sm text-muted-foreground">
      {children}
    </footer>
  );
}

/**
 * Thanh nút thao tác của bài trên TRANG đầy đủ (không phải ngăn kéo — ngăn kéo dùng PanelActionBar): dính đáy
 * màn hình, ngay trên thanh tab (`--tabbar-h`), các nút xuống hàng khi thiếu chỗ. Thứ tự: phá huỷ → phụ → chính (ngoài cùng
 * phải). `safeArea` cho trang không có thanh tab (Sổ tay) để chừa thanh home của iPhone.
 */
export function ArticleActionBar({
  children,
  safeArea = false,
}: {
  children: ReactNode;
  safeArea?: boolean;
}) {
  return (
    <div
      className={`sticky bottom-[max(var(--tabbar-h,0px),env(safe-area-inset-bottom))] z-20 -mx-3.5 mt-6 flex flex-wrap justify-end gap-2 border-t bg-background/95 px-3.5 pt-3 backdrop-blur [&>*]:flex-[1_0_auto] sm:mx-0 sm:[&>*]:flex-none ${
        safeArea ? "pb-[calc(0.75rem_+_env(safe-area-inset-bottom))]" : "pb-3"
      }`}
    >
      {children}
    </div>
  );
}
