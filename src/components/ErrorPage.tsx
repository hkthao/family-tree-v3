import { t } from "@lingui/core/macro";

import { AppLogo } from "@/components/AppLogo";
import { IconArrowLeft } from "@/components/icons";

type Variant = "notFound" | "forbidden" | "server" | "maintenance" | "offline";
type Action = { label: string; href?: string };

const home = "/clans";
const marketing = "https://donghoviet.thaohk.com";
const support = "support@thaohk.com";
const email = `mailto:${support}`;

const branch = {
  notFound: "M256 82v19",
  forbidden: "M256 82v19",
  server: "M256 82v8l-9 5",
  maintenance: "M256 82v19",
  offline: "M256 82v6M256 96v5",
};

function TreeIllustration({ variant }: { variant: Variant }) {
  const symbols = {
    notFound: <path d="M247 126c0-13 19-13 19-1 0 8-10 8-10 16M256 151v.5" />,
    forbidden: <><rect x="241" y="133" width="30" height="21" rx="4" /><path d="M247 133v-7a9 9 0 0118 0v7" /></>,
    server: <path d="M256 120v19M256 150v.5" />,
    maintenance: <><circle cx="256" cy="135" r="17" /><path d="M256 126v10l7 5" /></>,
    offline: <path d="M238 128c11-10 25-10 36 0M245 138c7-6 15-6 22 0M256 149v.5M240 117l32 36" />,
  };

  return (
    <svg aria-hidden="true" viewBox="0 0 320 180" className="h-auto w-full max-w-[360px]">
      <path d={`M160 54v28M64 82h192M64 82v30M160 82v30 ${branch[variant]}`}
        fill="none" stroke="hsl(var(--border))" strokeWidth="3" strokeLinecap="round" />
      {[[128, 8], [32, 112], [128, 112]].map(([x, y], index) => (
        <g key={`${x},${y}`} transform={`translate(${x} ${y})`} className={index === 0 ? "text-accent" : "text-muted-foreground"}>
          <rect width="64" height="46" rx="10" fill="hsl(var(--card))" stroke="currentColor" strokeWidth="2" />
          <circle cx="32" cy="17" r="7" fill="currentColor" />
          <path d="M19 36c3-9 23-9 26 0" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      ))}
      <g className="text-primary" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="256" cy="135" r="34" fill="hsl(var(--background))" strokeWidth="2.5"
          strokeDasharray={variant === "notFound" ? "7 7" : undefined} />
        {symbols[variant]}
      </g>
    </svg>
  );
}

function pageContent(variant: Variant, missingClan?: boolean) {
  switch (variant) {
    case "notFound":
      return {
        label: t`Lỗi 404`,
        heading: t`Không tìm thấy trang này`,
        description: t`Đường dẫn có thể đã đổi hoặc gõ thiếu chữ. Bạn kiểm tra lại, hoặc đi tiếp từ một trong các chỗ dưới đây.`,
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
        label: t`Lỗi 403`,
        heading: missingClan ? t`Không thể mở dòng họ này` : t`Bạn chưa được phép xem trang này`,
        description: missingClan
          ? t`Không tìm thấy dòng họ này hoặc bạn không có quyền xem.`
          : t`Bạn cần được cấp quyền để xem trang này.`,
        actions: [{ label: t`Danh sách dòng họ`, href: home }],
      };
    case "server":
      return {
        label: t`Lỗi`,
        heading: t`Có lỗi xảy ra`,
        description: t`Tải lại trang để tiếp tục. Nếu lỗi lặp lại, báo cho quản trị.`,
        actions: [{ label: t`Tải lại trang` }, { label: t`Báo lỗi qua email`, href: email }],
      };
    case "maintenance":
      return {
        label: t`Đang bảo trì`,
        heading: t`Trang tạm nghỉ để nâng cấp`,
        description: t`Chúng tôi đang cập nhật hệ thống. Bạn quay lại sau ít phút nhé.`,
        actions: [
          { label: t`Thử lại` },
          { label: t`Xem nhóm Facebook`, href: "https://www.facebook.com/groups/congdonglamgiaphavn" },
        ],
      };
    case "offline":
      return {
        label: t`Mất kết nối`,
        heading: t`Bạn đang không có mạng`,
        description: t`Kiểm tra Wi-Fi hoặc dữ liệu di động rồi thử lại.`,
        actions: [{ label: t`Thử lại` }],
      };
  }
}

const frame = "mx-auto w-full max-w-[1160px] px-[clamp(20px,4vw,40px)]";

export function ErrorPage({ variant, missingClan }: { variant: Variant; missingClan?: boolean }) {
  const { label, heading, description, actions, links } = pageContent(variant, missingClan);

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <header className="border-b border-border">
        <div className={`${frame} flex min-h-[76px] items-center`}>
          <a href={home} className="inline-flex items-center gap-3 font-serif text-[21px] font-bold">
            <AppLogo size={40} className="rounded-[10px]" />
            {t`Dòng Họ Việt`}
          </a>
        </div>
      </header>
      <main className={`${frame} flex flex-1 flex-col items-center justify-center gap-5 pb-14 pt-10 text-center`}>
        <TreeIllustration variant={variant} />
        <span className="text-sm font-bold uppercase tracking-[.14em] text-accent">{label}</span>
        <h1 className="max-w-[680px] font-serif text-[clamp(30px,4vw,46px)] font-bold leading-[1.25] [text-wrap:balance]">{heading}</h1>
        <p className="max-w-[520px] text-lg leading-[1.65] text-muted-foreground">{description}</p>
        <div className="flex flex-wrap justify-center gap-3">
          {actions.map(({ label, href }: Action, index) => {
            const style = "inline-flex min-h-[50px] items-center justify-center gap-2 rounded-lg border px-[22px] text-base font-semibold hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
            const className = `${style} ${index === 0 ? "border-transparent bg-primary text-primary-foreground" : "border-muted-foreground"}`;
            return href
              ? (
                <a key={label} href={href} className={className}>
                  {variant === "forbidden" && <IconArrowLeft />}
                  {label}
                </a>
              )
              : <button key={label} type="button" className={className} onClick={() => window.location.reload()}>{label}</button>;
          })}
        </div>
        {links && (
          <nav aria-label={t`Liên kết nhanh`} className="flex w-full max-w-[640px] flex-wrap justify-center gap-x-7 border-t border-border pt-3">
            {links.map(({ label, href }) => <a key={href} href={href} className="py-3 text-base text-primary underline">{label}</a>)}
          </nav>
        )}
      </main>
      <footer className="border-t border-border">
        <div className={`${frame} py-5 text-center text-[15px] text-muted-foreground`}>
          {t`Cần giúp? Gửi thư cho`} <a href={email} className="underline">{support}</a>
        </div>
      </footer>
    </div>
  );
}
