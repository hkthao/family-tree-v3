import { t } from "@lingui/core/macro";

import { AppLogo } from "@/components/AppLogo";
import { AppFooter } from "@/components/AppFooter";
import { IconArrowLeft, IconChevronRight, IconHome, IconRefresh } from "@/components/icons";

type Variant = "notFound" | "forbidden" | "server" | "maintenance" | "offline";
type Action = { label: string; href?: string };

const home = "/clans";
const marketing = "https://donghoviet.thaohk.com";
const email = "mailto:support@thaohk.com";

/** Biểu tượng nét của từng loại lỗi (bản vẽ OTrangLoi). */
const SYMBOL: Record<Variant, string> = {
  notFound: "M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM21 21l-4.35-4.35M8.5 8.5l5 5M13.5 8.5l-5 5",
  forbidden: "M7 10.5h10a2.5 2.5 0 0 1 2.500 2.500v5.500A2.500 2.500 0 0 1 17 21H7a2.500 2.500 0 0 1-2.500-2.500V13A2.500 2.500 0 0 1 7 10.500ZM8 10.5V7a4 4 0 0 1 8 0v3.5",
  server: "M10.3 3.9 2.2 18a2 2 0 0 0 1.7 3h16.2a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0ZM12 9v4.5M12 17.2h.01",
  maintenance: "M14.7 6.3a4 4 0 0 0-5.4 5.2L3 17.8 6.2 21l6.3-6.3a4 4 0 0 0 5.2-5.4l-2.5 2.5-2.9-.7-.7-2.9z",
  offline: "M2 2l20 20M8.5 16.4a5 5 0 0 1 7 0M5 12.9a10 10 0 0 1 5-2.7M19 12.9a10 10 0 0 0-3-2M2 9a15 15 0 0 1 4.2-2.7M22 9a15 15 0 0 0-11.3-3.8M12 20h.01",
};

function pageContent(variant: Variant, missingClan?: boolean) {
  switch (variant) {
    case "notFound":
      return {
        heading: t`Không tìm thấy trang này`,
        description: t`Đường dẫn có thể đã đổi hoặc gõ thiếu chữ.`,
        actions: [
          { label: t`Về trang chủ`, href: home },
          { label: t`Đọc bài viết`, href: `${marketing}/blog.html` },
        ],
        links: [
          { label: t`Xem gia phả mẫu`, href: "/xem/demo" },
          { label: t`Lịch Họ Việt`, href: `${marketing}/lich.html` },
          { label: t`Hướng dẫn sử dụng`, href: `${marketing}/huong-dan.html` },
          { label: t`Cách tính ngày giỗ`, href: `${marketing}/huong-dan/cach-tinh-ngay-gio-am-lich.html` },
        ],
      };
    case "forbidden":
      return {
        heading: missingClan ? t`Không thể mở dòng họ này` : t`Bạn chưa được phép xem trang này`,
        description: missingClan
          ? t`Không tìm thấy dòng họ này hoặc bạn không có quyền xem.`
          : t`Bạn cần được cấp quyền để xem trang này.`,
        actions: [{ label: t`Danh sách dòng họ`, href: home }],
      };
    case "server":
      return {
        heading: t`Có lỗi xảy ra`,
        description: t`Tải lại trang để tiếp tục. Nếu lỗi lặp lại, báo cho quản trị.`,
        actions: [{ label: t`Tải lại trang` }, { label: t`Báo lỗi qua email`, href: email }],
      };
    case "maintenance":
      return {
        heading: t`Trang tạm nghỉ để nâng cấp`,
        description: t`Chúng tôi đang cập nhật hệ thống. Bạn quay lại sau ít phút nhé.`,
        actions: [
          { label: t`Thử lại` },
          { label: t`Xem nhóm Facebook`, href: "https://www.facebook.com/groups/congdonglamgiaphavn" },
        ],
      };
    case "offline":
      return {
        heading: t`Bạn đang không có mạng`,
        description: t`Kiểm tra Wi-Fi hoặc dữ liệu di động rồi thử lại.`,
        actions: [{ label: t`Thử lại` }],
      };
  }
}

const column = "w-full max-w-[400px]";
const textLink = "inline-flex min-h-11 items-center text-[17px] font-semibold text-primary";
const focusRing = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export function ErrorPage({ variant, missingClan }: { variant: Variant; missingClan?: boolean }) {
  const { heading, description, actions, links } = pageContent(variant, missingClan);
  const [primary, secondary]: Action[] = actions;
  const Icon = variant === "forbidden" ? IconArrowLeft : variant === "notFound" ? IconHome : IconRefresh;
  const button = `inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-primary px-5 text-base font-semibold text-primary-foreground hover:opacity-90 ${focusRing}`;
  const content = <><Icon className="size-5" />{primary.label}</>;

  return (
    <div className="bg-solid flex min-h-dvh flex-col bg-background text-foreground">
      <header className="flex min-h-16 items-center px-4 lg:min-h-[76px] lg:px-[18px]">
        <a href={home} className={`clan-name inline-flex items-center gap-3 text-lg font-bold text-primary lg:text-[21px] ${focusRing}`}>
          <AppLogo size={32} className="rounded-lg" />
          {t`Dòng Họ Việt`}
        </a>
      </header>
      <main className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-3 text-center">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"
          strokeLinejoin="round" className="size-16 shrink-0 text-muted-foreground opacity-75 lg:size-20">
          <path d={SYMBOL[variant]} />
        </svg>
        <h1 className={`${column} mt-1 font-serif text-[22px] font-bold leading-[1.35] [text-wrap:balance] lg:text-[28px]`}>{heading}</h1>
        <p className={`${column} text-[17px] leading-normal text-muted-foreground [text-wrap:balance]`}>{description}</p>
        <div className={`${column} mt-2`}>
          {primary.href
            ? <a href={primary.href} className={button}>{content}</a>
            : <button type="button" className={button} onClick={() => window.location.reload()}>{content}</button>}
        </div>
        {secondary && <a href={secondary.href} className={`${textLink} ${focusRing}`}>{secondary.label}</a>}
        {links && (
          <nav aria-label={t`Liên kết nhanh`} className={`${column} overflow-hidden rounded-[14px] bg-card text-left`}>
            {links.map(({ label, href }) => (
              <a key={href} href={href}
                className="ml-4 flex min-h-12 items-center justify-between gap-3 border-[color:var(--ke)] pr-3 text-[17px] [&+a]:border-t-[0.5px] [&+a]:border-solid focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
                {label}
                <IconChevronRight className="size-[18px] shrink-0 text-muted-foreground" />
              </a>
            ))}
          </nav>
        )}
      </main>
      <AppFooter className="flex flex-wrap items-center justify-center gap-x-1.5 pb-3 text-[13px] text-muted-foreground">
        <a href={email} className={`inline-flex min-h-10 w-full items-center justify-center text-[15px] font-medium text-primary ${focusRing}`}>{t`Liên hệ hỗ trợ`}</a>
      </AppFooter>
    </div>
  );
}
