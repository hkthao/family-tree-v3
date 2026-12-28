import { useEffect, useRef, type ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";

import { cn } from "@/lib/utils";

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
}

interface Props {
  /** Routes scoped to this clan. */
  tabs: Tab[];
}

/**
 * Thanh tab dưới dạng viên thuốc nổi (bản vẽ OThanhDuoi): vùng chạm 56px, tab đang chọn hiện chữ, các tab khác
 * chỉ icon nhưng vẫn có tên cho trình đọc màn hình.
 */
export function BottomTabBar({ tabs }: Props) {
  const { pathname } = useLocation();
  // Khai báo chiều cao thanh (không gồm vùng an toàn) cho nút nổi đặt ngay phía trên: `--tabbar-h` trên <html>.
  // Ẩn ở lg+ (display:none → cao 0) nên đo bằng ResizeObserver; gỡ thanh thì trả về 0.
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement;
    const apply = () => {
      const pad = parseFloat(getComputedStyle(el).paddingBottom) || 0;
      root.style.setProperty(
        "--tabbar-h",
        `${Math.max(0, el.offsetHeight - pad)}px`,
      );
    };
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
      className="bottom-tab-navigation pointer-events-none fixed bottom-0 left-0 right-0 z-20 pb-[env(safe-area-inset-bottom)] [transform:translateZ(0)] [backface-visibility:hidden] lg:hidden"
      aria-label={t`Điều hướng chính`}
    >
      <div className="px-2 pb-2.5 pt-1.5">
        <ul className="pointer-events-auto mx-auto flex max-w-xl rounded-full border bg-card p-1 shadow-[0_4px_16px_rgba(0,0,0,.14)]">
          {tabs.map((tab) => {
            const extra = tab.activePaths?.some((path) => pathname === path || pathname.startsWith(`${path}/`)) === true;
            return (
            <li key={tab.to} className={cn("flex min-w-[44px] flex-1 has-[a[aria-current=page]]:min-w-0 has-[a[aria-current=page]]:flex-[0_1_auto]", extra && "!min-w-0 !flex-[0_1_auto]")}>
              <NavLink
                to={tab.to}
                end={tab.end ?? tab.to.endsWith("/")}
                title={tab.label}
                className={({ isActive }) => {
                  const active = isActive || extra;
                  return cn(
                    "flex h-14 w-full min-w-0 items-center justify-center gap-[7px] whitespace-nowrap rounded-[24px] text-[16px]",
                    active
                      ? "bg-soft pl-[14px] pr-4 font-semibold text-primary"
                      : "text-muted-foreground hover:text-foreground",
                  );
                }}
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
        </ul>
      </div>
    </nav>
  );
}
