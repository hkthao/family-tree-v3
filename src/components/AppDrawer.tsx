import { accountDialog } from "@/lib/accountDialog";
import { SearchInput } from "@/components/SearchInput";
import { useSwipeClose } from "@/hooks/useSwipeClose";
import { lockBodyScroll } from "@/lib/scrollLock";
import { NewBadge } from "@/components/NewBadge";
import { useSidebarHidden } from "@/lib/sidebarHidden";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";

import { AppLogo } from "@/components/AppLogo";
import { AppVersion } from "@/components/AppVersion";
import {
  IconChevronDown,
  IconFacebook,
  IconGlobe,
  IconLogOut,
  IconUser,
} from "@/components/icons";
import {
  isItemActive,
  sectionBadge,
  useCollapsedSections,
} from "@/lib/navModel";
import { Button } from "@/components/ui/button";
import { DESKTOP_QUERY, useMediaQuery } from "@/hooks/useMediaQuery";
import { useAuth } from "@/hooks/useAuth";
import { useNavSections } from "@/hooks/useNavSections";
import { signOutAndClearCache } from "@/lib/auth-actions";
import { UserCardMenu } from "@/components/UserCardMenu";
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

  const desktop = useMediaQuery(DESKTOP_QUERY);
  const modal = !desktop && open;
  const drawerRef = useRef<HTMLElement>(null);
  const hidden = desktop ? sidebarHidden : !open;

  useLayoutEffect(() => {
    drawerRef.current?.toggleAttribute("inert", hidden);
  }, [hidden]);

  useSwipeClose(drawerRef, onClose, modal, "left");

  useEffect(() => {
    if (!modal) return;
    const opener = document.activeElement;
    const drawer = drawerRef.current;
    const release = lockBodyScroll();
    drawer?.focus({ preventScroll: true });
    return () => {
      release();
      if (opener instanceof HTMLElement && opener.isConnected) {
        opener.focus({ preventScroll: true });
      }
    };
  }, [modal]);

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
        ref={drawerRef}
        // Cùng lớp nổi với cột phụ bên phải: giao diện tối sáng hơn nền trang một bậc.
        data-side-card
        role={modal ? "dialog" : undefined}
        aria-modal={modal || undefined}
        aria-hidden={hidden || undefined}
        tabIndex={modal ? -1 : undefined}
        onKeyDown={(event) => {
          if (!modal || event.defaultPrevented) return;
          if (event.key === "Escape") {
            event.stopPropagation();
            onClose();
          }
          if (event.key !== "Tab") return;
          const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(
            'a[href], button, input, [tabindex]',
          )).filter((item) => item.tabIndex >= 0 && !item.matches(":disabled") && item.getClientRects().length);
          const index = items.indexOf(document.activeElement as HTMLElement);
          if (index < 0 || (event.shiftKey ? index === 0 : index === items.length - 1)) {
            event.preventDefault();
            (items[event.shiftKey ? items.length - 1 : 0] ?? event.currentTarget).focus();
          }
        }}
        aria-label={t`Điều hướng`}
        className={cn(
          // Điện thoại: cao theo khung nhìn thực (100dvh) + chừa vùng an toàn đáy, để mục cuối menu không bị thanh công
          // cụ Safari / thanh home che. Desktop giữ top-0 bottom-0.
          "fixed bottom-[max(8px,env(safe-area-inset-bottom))] left-[max(var(--gutter),env(safe-area-inset-left))] top-[max(8px,env(safe-area-inset-top))] z-40 w-72 max-w-[85vw] overflow-hidden rounded-[28px] outline-none",
          // Máy tính: thẻ nổi bo tròn, cách mép 8px (bản vẽ). 8px + 280px = 288px, khớp `lg:pl-72` của trang.
          "lg:bottom-2 lg:left-2 lg:top-2 lg:w-[280px] lg:overflow-hidden lg:rounded-[28px] lg:border-0 lg:shadow-[0_4px_20px_rgba(0,0,0,.14)]",
          "bg-background border-r text-base shadow-lg lg:text-sm",
          "flex flex-col",
          "transition-transform duration-200",
          open ? "translate-x-0" : "-translate-x-[calc(100%+max(var(--gutter),env(safe-area-inset-left)))]",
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

        <div className="px-[8px] pb-[8px]">
          <SearchInput
            label={t`Tìm trong menu`}
            value={menuQuery}
            onChange={(e) => setMenuQuery(e.target.value)}
            placeholder={t`Tìm trong menu…`}
          />
        </div>

        <nav className="mx-[8px] min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-[14px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {needle && visibleSections.length === 0 && (
            <p className="px-1 py-3 text-sm text-muted-foreground">
              <Trans>Không có mục nào khớp "{menuQuery}".</Trans>
            </p>
          )}
          {visibleSections.map((section) => {
            const open = needle ? true : isOpen(section);
            return (
              // font-sans ở nhãn nhóm: <h2> mặc định ăn font serif của tiêu đề, phải cùng font với nhãn nhóm gập được.
              <div key={section.id} className="mb-[8px] overflow-hidden rounded-[14px] bg-card last:mb-0">
                {section.collapsible === false ? (
                  <h2 className="flex min-h-11 items-center border-b px-3.5 font-sans text-[15px] font-bold lg:text-sm">
                    {section.label}
                  </h2>
                ) : (
                  <button
                    type="button"
                    onClick={() => (needle ? undefined : toggle(section))}
                    aria-expanded={open}
                    // 44px: nhóm gập được là thứ người dùng bấm thật,
                    // không phải nhãn trang trí như tiêu đề nhóm cố định.
                    className={cn(
                      "flex min-h-11 w-full flex-row-reverse items-center gap-2.5 px-3.5 font-sans text-[15px] font-bold hover:text-primary focus-visible:bg-primary/20 focus-visible:outline-none forced-colors:focus-visible:outline forced-colors:focus-visible:-outline-offset-2 lg:text-sm",
                      open && "border-b",
                    )}
                  >
                    <IconChevronDown
                      className={cn(
                        "size-5 shrink-0 transition-transform",
                        open ? "rotate-180" : "",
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
                  <ul className="apple-lines">
                    {section.items.map((item) => (
                      <li
                        key={item.to}
                        // Đường kẻ bắt đầu từ cột chữ, bỏ qua icon (kiểu Cài đặt của iPhone).
                        className="relative [&+li]:before:absolute [&+li]:before:left-[43px] [&+li]:before:right-3.5 [&+li]:before:top-0 [&+li]:before:border-t-[0.5px] [&+li]:before:border-[color:var(--ke)] [&+li]:before:content-['']"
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
                                : "text-foreground hover:text-primary active:bg-hover focus-visible:bg-primary/20 focus-visible:outline-none forced-colors:focus-visible:outline",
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

        {/* Chân menu: ai đang đăng nhập + nút ⋮ cho các việc của tài khoản. */}
        <footer className="space-y-[8px] px-[8px] py-[8px]">
          {profile ? (
            <div className="flex items-center gap-2 rounded-[14px] bg-card py-0.5 pl-2.5 pr-1 has-[button[title]:hover]:bg-hover">
              <button
                type="button"
                onClick={() => { onClose(); accountDialog.set("account"); }}
                className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-[12px] text-left"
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
                        aria-label="Platform admin"
                      >
                        ★
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {user?.email}
                  </p>
                </div>
              </button>
              <UserCardMenu onPick={onClose} />
            </div>
          ) : !user ? (
            <Button asChild variant="outline" className="w-full">
              <Link to="/login" onClick={onClose} data-testid="drawer-login-link">
                <IconUser className="h-4 w-4 mr-1.5" />
                {t`Đăng nhập`}
              </Link>
            </Button>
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

