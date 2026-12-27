import { lockBodyScroll } from "@/lib/scrollLock";
import { NewBadge } from "@/components/NewBadge";
import { useSidebarHidden } from "@/lib/sidebarHidden";
import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";

import { AppLogo } from "@/components/AppLogo";
import { AppVersion } from "@/components/AppVersion";
import {
  IconChevronDown,
  IconFacebook,
  IconGlobe,
  IconLogOut,
  IconSearch,
  IconX,
} from "@/components/icons";
import {
  isItemActive,
  sectionBadge,
  useCollapsedSections,
} from "@/lib/navModel";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useNavSections } from "@/hooks/useNavSections";
import { signOutAndClearCache } from "@/lib/auth-actions";
import { unaccent } from "@/lib/unaccent";
import { cn } from "@/lib/utils";

import { t } from "@lingui/core/macro";
import { Trans } from "@lingui/react/macro";
interface Props {
  open: boolean;
  onClose: () => void;
}

/**
 * Mobile-first slide-in drawer (think Android nav drawer) that surfaces
 * every page the current user has access to. Items are filtered by:
 *   - whether we're inside a specific clan (clan-scoped items only render
 *     when the URL is /clans/:clanId/*),
 *   - the caller's role in that clan (admin / editor / viewer),
 *   - profiles.is_platform_admin for the global /admin entry.
 *
 * The drawer is self-contained: it reads route + user state itself, so
 * any layout can just render it with open/onClose and a hamburger button.
 */
export function AppDrawer({ open, onClose }: Props) {
  const [sidebarHidden] = useSidebarHidden();
  const { user } = useAuth();
  const { profile, sections, drawerSections } = useNavSections();

  // On mobile, lock body scroll while the drawer is open so the page
  // doesn't scroll out from under the user on iOS. On desktop (≥lg) the
  // drawer is part of the layout and never modal, so skip the lock.
  useEffect(() => {
    if (!open) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(min-width: 1024px)").matches
    ) {
      return;
    }
    const releaseScroll = lockBodyScroll();
    return () => {
      releaseScroll();
    };
  }, [open]);

  // ESC đóng drawer (modal trên mobile) — bàn phím ngang tầm với chạm nền.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  // Close when the user navigates somewhere via a drawer link. We can't
  // attach this in items themselves cleanly because NavLink also re-renders
  // on its own location change — easier to just close from a parent click
  // handler.
  function pick(): void {
    setMenuQuery("");
    onClose();
  }

  const location = useLocation();
  const { isOpen, toggle } = useCollapsedSections(location.pathname);

  // Ô tìm mục menu: menu quá dài nên gõ để lọc (không dấu cũng được). Đang lọc
  // thì mở hết các nhóm có mục khớp, ẩn nhóm không khớp.
  const [menuQuery, setMenuQuery] = useState("");
  const needle = unaccent(menuQuery.trim());
  // Menu trái chỉ có sáu mục lõi, nên khi tìm phải quét TẤT CẢ mục (kể cả những mục nằm trong trang hub).
  const visibleSections = needle
    ? sections
        .map((sec) => ({
          ...sec,
          items: sec.items.filter((it) => unaccent(it.label).includes(needle)),
        }))
        .filter((sec) => sec.items.length > 0)
    : drawerSections;

  return (
    <>
      {/* Backdrop — mobile only */}
      <div
        className={cn(
          "fixed inset-0 z-30 bg-black/40 transition-opacity lg:hidden",
          open ? "opacity-100" : "opacity-0 pointer-events-none",
        )}
        aria-hidden="true"
        onClick={onClose}
      />

      {/* Drawer — modal slide-in on mobile, persistent sidebar on lg+. */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={t`Điều hướng`}
        className={cn(
          // Điện thoại: cao theo khung nhìn thực (100dvh) + chừa vùng an toàn đáy, để mục cuối menu không bị thanh công
          // cụ Safari / thanh home che. Desktop giữ top-0 bottom-0.
          "fixed top-0 left-0 z-40 h-[100dvh] w-72 max-w-[85vw] pb-[env(safe-area-inset-bottom)] lg:h-auto lg:pb-0",
          // Máy tính: thẻ nổi bo tròn, cách mép 8px (bản vẽ). 8px + 280px = 288px, khớp `lg:pl-72` của trang.
          "lg:bottom-2 lg:left-2 lg:top-2 lg:w-[280px] lg:overflow-hidden lg:rounded-[28px] lg:border-0 lg:shadow-[0_4px_20px_rgba(0,0,0,.14)]",
          "bg-background border-r text-base shadow-lg lg:text-sm",
          "flex flex-col",
          "transition-transform duration-200",
          open ? "translate-x-0" : "-translate-x-full",
          // ≥lg: luôn hiện (không phụ thuộc `open`), trừ khi người dùng ẩn bằng nút ☰ (sidebarHidden).
          sidebarHidden ? "lg:-translate-x-[calc(100%_+_0.5rem)] lg:!shadow-none" : "lg:translate-x-0",
        )}
      >
        {/* Header — cao bằng appbar: appbar là ruột 64px + viền 1px, ở đây viền nằm trong chiều cao nên ghi 65px. */}
        <header className="flex h-[65px] items-center justify-between border-b pl-6 pr-3 lg:border-b-0">
          <Link
            to="/clans"
            onClick={pick}
            className="clan-name inline-flex min-h-11 items-center gap-2 whitespace-nowrap text-lg font-bold text-primary lg:text-[21px]"
          >
            <AppLogo size={28} className="rounded" />
            {t`Dòng Họ Việt`}
          </Link>
          <button
            type="button"
            onClick={onClose}
            // Điện thoại: chạm nền để đóng; nút vẫn còn cho trình đọc màn hình và bàn phím.
            className="sr-only focus:not-sr-only focus:inline-flex focus:size-11 focus:items-center focus:justify-center focus:rounded-full lg:hidden"
            aria-label={t`Đóng menu`}
          >
            <span className="text-lg" aria-hidden="true">
              ✕
            </span>
          </button>
        </header>

        <div className="px-3 py-2">
          <label className="relative block">
            <span className="sr-only">{t`Tìm trong menu`}</span>
            <IconSearch className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={menuQuery}
              onChange={(e) => setMenuQuery(e.target.value)}
              placeholder={t`Tìm trong menu…`}
              className="h-11 w-full rounded-[14px] border-0 bg-card pl-9 pr-9 text-base outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            />
            {menuQuery && (
              <button
                type="button"
                onClick={() => setMenuQuery("")}
                aria-label={t`Xoá từ khoá`}
                className="absolute right-1.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:bg-muted"
              >
                <IconX className="h-4 w-4" />
              </button>
            )}
          </label>
        </div>

        <nav className="flex-1 overflow-y-auto py-2">
          {needle && visibleSections.length === 0 && (
            <p className="px-4 py-3 text-sm text-muted-foreground">
              <Trans>Không có mục nào khớp "{menuQuery}".</Trans>
            </p>
          )}
          {visibleSections.map((section) => {
            const open = needle ? true : isOpen(section);
            return (
              // font-sans ở nhãn nhóm: <h2> mặc định ăn font serif của tiêu đề, phải cùng font với nhãn nhóm gập được.
              <div key={section.id} className="py-1">
                {section.collapsible === false ? (
                  <h2 className="px-6 pb-1 pt-2 font-sans text-[15px] font-medium uppercase tracking-wider text-muted-foreground lg:text-[13px]">
                    {section.label}
                  </h2>
                ) : (
                  <button
                    type="button"
                    onClick={() => (needle ? undefined : toggle(section))}
                    aria-expanded={open}
                    // 44px: nhóm gập được là thứ người dùng bấm thật,
                    // không phải nhãn trang trí như tiêu đề nhóm cố định.
                    className="flex min-h-[44px] w-full items-center gap-2 px-6 font-sans text-[15px] font-medium uppercase tracking-wider text-muted-foreground hover:text-foreground lg:text-[13px]"
                  >
                    <IconChevronDown
                      className={cn(
                        "h-4 w-4 shrink-0 transition-transform",
                        open ? "" : "-rotate-90",
                      )}
                    />
                    <span className="flex-1 text-left">{section.label}</span>
                    {!open && sectionBadge(section) !== undefined && (
                      // Nhóm đang gập mà bên trong có việc chờ thì phải
                      // hiện ra ngoài — badge giấu trong nhóm gập là badge
                      // vô dụng.
                      <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground">
                        {sectionBadge(section)}
                      </span>
                    )}
                  </button>
                )}
                {open && (
                  <ul className="mx-3 overflow-hidden rounded-[14px] bg-card">
                    {section.items.map((item) => (
                      <li
                        key={item.to}
                        // Đường kẻ bắt đầu từ cột chữ, bỏ qua icon (kiểu Cài đặt của iPhone).
                        className="relative [&+li]:before:absolute [&+li]:before:left-[43px] [&+li]:before:right-0 [&+li]:before:top-0 [&+li]:before:border-t-[0.5px] [&+li]:before:border-[color:var(--ke)] [&+li]:before:content-['']"
                      >
                        <NavLink
                          to={item.to}
                          end={item.end ?? false}
                          onClick={() => pick()}
                          className={({ isActive }) =>
                            cn(
                              "flex min-h-12 items-center gap-2.5 pl-3 pr-3.5 lg:min-h-11",
                              isItemActive(
                                item.to,
                                location,
                                isActive,
                                item.alsoActive,
                              )
                                ? "bg-soft font-semibold text-primary"
                                : "text-foreground hover:bg-soft",
                            )
                          }
                        >
                          <span className="inline-flex items-center justify-center shrink-0">
                            {item.icon}
                          </span>
                          <span className="flex-1">{item.label}</span>
                          {item.isNew && <NewBadge />}
                          {item.badge !== undefined && (
                            <span className="ml-auto inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground">
                              {item.badge}
                            </span>
                          )}
                        </NavLink>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </nav>

        {/* Footer — user identity + logout in a single row to keep the
            nav body roomy. Logout is icon-only with a tooltip; the row
            itself is the visible "I'm signed in as X" cue. */}
        <footer className="space-y-2 px-3 pb-2 pt-2.5">
          {profile ? (
            <div className="flex items-center gap-2 rounded-[14px] bg-card py-0.5 pl-2.5 pr-1">
              <Link
                to="/account"
                onClick={onClose}
                className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-[12px] hover:bg-soft"
                title={t`Xem tài khoản`}
              >
                <div
                  className="h-9 w-9 rounded-full bg-primary/10 text-primary flex items-center justify-center font-medium shrink-0"
                  aria-hidden="true"
                >
                  {initialOf(profile.display_name ?? user?.email ?? "?")}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">
                    {profile.display_name ?? user?.email ?? "—"}
                    {profile.is_platform_admin && (
                      <span
                        className="ml-1.5 text-accent text-xs uppercase tracking-wide font-semibold"
                        title="Platform admin"
                      >
                        ★
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {user?.email}
                  </p>
                </div>
              </Link>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  void signOutAndClearCache();
                }}
                className="h-11 w-11 inline-flex items-center justify-center rounded-md hover:bg-muted text-muted-foreground hover:text-foreground shrink-0"
                data-testid="drawer-logout-button"
                aria-label={t`Đăng xuất`}
                title={t`Đăng xuất`}
              >
                <LogoutIcon />
              </button>
            </div>
          ) : (
            <Button
              variant="outline"
              className="w-full"
              data-testid="drawer-logout-button"
              onClick={() => {
                onClose();
                void signOutAndClearCache();
              }}
            >
              <IconLogOut className="h-4 w-4 mr-1.5" />
              {t`Đăng xuất`}
            </Button>
          )}
          {/* Website + liên hệ hỗ trợ — meta links cuối sidebar */}
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <a
              href="https://donghoviet.thaohk.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-primary"
            >
              <IconGlobe className="h-3.5 w-3.5" />
              Website
            </a>
            <span aria-hidden="true">·</span>
            <a
              href="https://www.facebook.com/groups/congdonglamgiaphavn"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-primary"
            >
              <IconFacebook className="h-3.5 w-3.5" />
              <Trans>Nhóm Facebook</Trans>
            </a>
          </div>
          <AppVersion className="text-center" />
        </footer>
      </aside>
    </>
  );
}

function initialOf(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "?";
  // For an email, take the first letter of the local part.
  const head = trimmed.includes("@") ? trimmed.split("@")[0] : trimmed;
  // Last word's first letter is conventional for Vietnamese full names.
  const parts = head.split(/\s+/).filter(Boolean);
  const tail = parts[parts.length - 1] ?? head;
  return tail.charAt(0).toUpperCase();
}

function LogoutIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}
