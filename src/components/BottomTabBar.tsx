import { useEffect, useRef, type ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";

import { cn, formatBadge } from "@/lib/utils";

import { t } from "@lingui/core/macro";
interface Tab {
  to: string;
  label: string;
  /**
   * Outline icon (lucide-style). Uses `currentColor`, so it tints
   * with the surrounding text colour automatically — selected tab
   * gets `text-primary`, others `text-muted-foreground`.
   */
  icon: ReactNode;
  /** Match only the exact path (e.g. for the dashboard index route). */
  end?: boolean;
  /** Additional routes that should highlight this destination. */
  activePaths?: string[];
  /** Sáng khi trang đang mở không thuộc tab nào khác (tab "Tính năng"). */
  fallback?: boolean;
}

interface Props {
  /** Routes scoped to this clan. */
  tabs: Tab[];
}

function Bar({ label, role, children }: { label: string; role?: string; children: ReactNode }) {
  // Khai báo chiều cao cả thanh (đã gồm phần đệm đáy) qua `--tabbar-h` trên <html>; nơi nào neo sát đáy dùng
  // `max(--tabbar-h, vùng an toàn)`. Ẩn ở lg+ (display:none → cao 0) nên đo bằng ResizeObserver; gỡ thanh thì bỏ biến.
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement;
    const apply = () => root.style.setProperty("--tabbar-h", `${el.offsetHeight}px`);
    apply();
    const ro =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(apply) : null;
    ro?.observe(el);
    window.addEventListener("resize", apply);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", apply);
      root.style.removeProperty("--tabbar-h");
    };
  }, []);
  return (
    <nav
      ref={ref}
      // Ẩn ở lg+ (menu trái đã ghim). Nền trong suốt, chỉ viên thuốc nhận chạm. translateZ: iOS Safari vẽ phần `fixed`
      // đồng bộ với cuộn.
      className="bottom-tab-navigation pointer-events-none fixed bottom-0 left-0 right-0 z-20 pb-[max(8px,calc(env(safe-area-inset-bottom)_-_14px))] [transform:translateZ(0)] [backface-visibility:hidden] lg:hidden"
      aria-label={role ? undefined : label}
    >
      <div className="px-2 pt-1.5">
        <ul role={role} aria-label={role ? label : undefined} className="pointer-events-auto mx-auto flex max-w-xl rounded-full border bg-card p-1 shadow-[0_4px_16px_rgba(0,0,0,.14)]">
          {children}
        </ul>
      </div>
    </nav>
  );
}

const ITEM = "outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring flex h-12 w-full min-w-0 items-center justify-center gap-[7px] whitespace-nowrap !rounded-full text-[16px]";
const itemTone = (active: boolean) =>
  active ? "bg-soft pl-[14px] pr-4 font-semibold text-primary" : "text-muted-foreground hover:text-foreground";

/**
 * Thanh tab dưới dạng viên thuốc nổi (bản vẽ OThanhDuoi): vùng chạm 48px, nằm sát đáy (lấn một phần vùng vạch Home cho đỡ cao), tab đang chọn hiện chữ, các tab khác
 * chỉ icon nhưng vẫn có tên cho trình đọc màn hình.
 */
export function BottomTabBar({ tabs }: Props) {
  const { pathname } = useLocation();
  const under = (path: string) => pathname === path || pathname.startsWith(`${path}/`);
  const claimed = tabs.some((tab) => !tab.fallback && (tab.end ? pathname === tab.to : under(tab.to)));
  return (
    <Bar label={t`Điều hướng chính`}>
          {tabs.map((tab) => {
            const extra = (tab.fallback === true && !claimed) || tab.activePaths?.some(under) === true;
            return (
            <li key={tab.to} className={cn("flex min-w-[44px] flex-1 has-[a[aria-current=page]]:min-w-0 has-[a[aria-current=page]]:flex-[0_1_auto]", extra && "!min-w-0 !flex-[0_1_auto]")}>
              <NavLink
                to={tab.to}
                end={tab.end ?? tab.to.endsWith("/")}
                title={tab.label}
                className={({ isActive }) => cn(ITEM, itemTone(isActive || extra))}
              >
                {({ isActive }) => {
                  const active = isActive || extra;
                  return (
                  <>
                    <span className="inline-flex size-[24px] shrink-0 items-center justify-center" aria-hidden="true">
                      {tab.icon}
                    </span>
                    <span className={active ? "min-w-0 truncate" : "sr-only"}>{tab.label}</span>
                  </>
                  );
                }}
              </NavLink>
            </li>
            );
          })}
    </Bar>
  );
}

export interface BottomSelectItem<T extends string> {
  id: T;
  label: string;
  icon: ReactNode;
  count?: number;
}

function CountBadge({ count, className }: { count: number; className: string }) {
  return (
    <span className={cn("pointer-events-none absolute min-w-[18px] rounded-full px-1 text-center text-[11px] font-semibold leading-[18px] tabular-nums", className)}>
      {formatBadge(count)}
    </span>
  );
}

/** Cùng thanh nổi nhưng để chuyển tab TRONG một trang (không đổi đường dẫn). */
export function BottomSelectBar<T extends string>({ items, value, onChange, ariaLabel, idPrefix, panelId }: {
  items: readonly BottomSelectItem<T>[];
  value: T;
  onChange: (id: T) => void;
  ariaLabel: string;
  idPrefix: string;
  panelId: string;
}) {
  // Chừa chỗ ở đáy trang cho thanh nổi (xem index.css).
  useEffect(() => {
    document.documentElement.classList.add("has-global-tabbar");
    return () => document.documentElement.classList.remove("has-global-tabbar");
  }, []);
  const move = (to: number) => {
    const next = items[(to + items.length) % items.length];
    onChange(next.id);
    document.getElementById(`${idPrefix}-${next.id}`)?.focus();
  };
  return (
    <Bar label={ariaLabel} role="tablist">
      {items.map((item, index) => {
        const active = item.id === value;
        return (
          <li key={item.id} role="presentation" className={cn("flex min-w-[64px] flex-1", active && "min-w-0 flex-[0_1_auto]")}>
            <button
              type="button"
              role="tab"
              id={`${idPrefix}-${item.id}`}
              aria-selected={active}
              aria-controls={panelId}
              tabIndex={active ? 0 : -1}
              title={item.label}
              className={cn(ITEM, itemTone(active), "relative")}
              onClick={() => onChange(item.id)}
              onKeyDown={(e) => {
                const to = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: items.length - 1 }[e.key];
                if (to === undefined) return;
                e.preventDefault();
                move(to);
              }}
            >
              <span className="relative inline-flex size-[24px] shrink-0 items-center justify-center [&>svg]:size-[24px]" aria-hidden="true">
                {item.icon}
                {!active && item.count !== undefined && <CountBadge count={item.count} className="left-[14px] -top-2.5 bg-muted text-muted-foreground" />}
              </span>
              <span className={active ? "min-w-0 truncate" : "sr-only"}>{item.label}</span>
              {/* Tab đang chọn có chữ cạnh icon: số nằm ở góc trên phải của viên, khỏi đè chữ. */}
              {item.count !== undefined && (
                <>
                  {active && <span aria-hidden="true"><CountBadge count={item.count} className="right-0 -top-1 bg-primary text-primary-foreground" /></span>}
                  <span className="sr-only">{formatBadge(item.count)}</span>
                </>
              )}
            </button>
          </li>
        );
      })}
    </Bar>
  );
}
