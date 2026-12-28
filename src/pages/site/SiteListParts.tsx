import { ClearButton } from "@/components/ui/clear-button";
import { t } from "@lingui/core/macro";
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";

import { IconArrowLeft, IconArrowRight, IconSearch } from "@/components/icons";
import { Reveal, RevealHeading } from "@/components/site/Reveal";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { useSite } from "./siteContext";

/** Tiêu đề + mô tả đầu trang danh sách. */
export function SitePageHead({ title, intro }: { title: string; intro?: string }) {
  return (
    <>
      <RevealHeading as="h1" className="clan-name site-heading text-3xl font-bold md:text-4xl">
        {title}
      </RevealHeading>
      {intro && (
        <Reveal className="mb-6 mt-2 max-w-2xl text-muted-foreground">
          <p>{intro}</p>
        </Reveal>
      )}
    </>
  );
}

/** Hàng chip lọc (giá trị "" = Tất cả). */
export function FilterChips({ value, options, onChange, label }: { value: string; options: { value: string; label: string }[]; onChange: (v: string) => void; label: string }) {
  return (
    <div className="mb-7 flex flex-wrap gap-2" role="tablist" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value || "all"}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn("min-h-11 rounded-full border px-4 text-sm font-medium", value === o.value ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function SitePager({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  if (pages <= 1) return null;
  return (
    <nav aria-label={t`Phân trang`} className="mt-8 flex items-center justify-center gap-2">
      <Button size="icon-sm" variant="outline" aria-label={t`Trang trước`} disabled={page <= 1} onClick={() => onPage(page - 1)}>
        <IconArrowLeft className="h-4 w-4" />
      </Button>
      <span className="min-w-16 text-center tabular-nums text-muted-foreground">
        {page} / {pages}
      </span>
      <Button size="icon-sm" variant="outline" aria-label={t`Trang sau`} disabled={page >= pages} onClick={() => onPage(page + 1)}>
        <IconArrowRight className="h-4 w-4" />
      </Button>
    </nav>
  );
}

/** Trạng thái tải / lỗi / rỗng của một danh sách; trả children khi có dữ liệu. */
export function ListState({ loading, error, empty, emptyText, children }: { loading: boolean; error: Error | null; empty: boolean; emptyText: string; children: ReactNode }) {
  if (loading) return <p className="py-12 text-center text-muted-foreground">{t`Đang tải…`}</p>;
  if (error) return <p className="py-12 text-center text-destructive">{error.message}</p>;
  if (empty) return <p className="rounded-2xl border bg-card py-12 text-center text-muted-foreground">{emptyText}</p>;
  return <>{children}</>;
}

/**
 * Đường dẫn của trang dòng họ công khai: "Trang chủ › … › trang hiện tại". Hiện ở MỌI trang con (trừ Trang chủ và Cây,
 * vốn là khung toàn màn) với cùng vị trí/cỡ chữ. Độc lập với `Breadcrumb` của app (đang tạm ẩn).
 */
export function SiteCrumbs({ items }: { items: { label: string; to?: string }[] }) {
  const { base } = useSite();
  const all = [{ label: t`Trang chủ`, to: base }, ...items];
  return (
    <nav aria-label={t`Đường dẫn`} className="mb-4 flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground print-hide">
      {all.map((it, i) => (
        <span key={`${it.label}-${i}`} className="inline-flex min-w-0 items-center gap-1.5">
          {i > 0 && <span aria-hidden="true">›</span>}
          {it.to && i < all.length - 1 ? (
            <Link to={it.to} className="hover:text-foreground">
              {it.label}
            </Link>
          ) : (
            <span className="max-w-[16rem] truncate text-foreground" aria-current={i === all.length - 1 ? "page" : undefined}>
              {it.label}
            </span>
          )}
        </span>
      ))}
    </nav>
  );
}

/** Ô tìm kiếm của danh sách: gõ xong ~0,35 giây mới cập nhật (không gọi máy chủ từng phím); giá trị nằm trên URL qua `onSearch`. */
export function SiteSearchInput({ value, onSearch, label, placeholder }: { value: string; onSearch: (v: string) => void; label: string; placeholder?: string }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  useEffect(() => {
    if (text.trim() === value) return;
    const id = window.setTimeout(() => onSearch(text), 350);
    return () => window.clearTimeout(id);
  }, [text, value, onSearch]);
  return (
    <form
      role="search"
      className="relative mb-4 w-full sm:max-w-md"
      onSubmit={(e) => {
        e.preventDefault();
        onSearch(text);
      }}
    >
      <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label={label}
        placeholder={placeholder}
        maxLength={80}
        enterKeyHint="search"
        autoComplete="off"
        className="h-11 w-full rounded-full border bg-card pl-9 pr-12 text-base [&::-webkit-search-cancel-button]:appearance-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      />
      {text && (
        <ClearButton aria-label={t`Xoá nội dung tìm`} className="right-0.5" onClick={() => { setText(""); onSearch(""); }} />
      )}
    </form>
  );
}
